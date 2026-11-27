import { z } from "zod";

import { prisma } from "@/src/lib/prisma";

const readingSchema = z.object({
  parameter: z.enum(["PH", "TEMPERATURE", "TDS", "DO"]),
  value: z.number().finite(),
  unit: z.string().trim().min(1).max(16),
  observedAt: z.string().datetime({ offset: true }).optional(),
  eventId: z.string().trim().min(1).max(191).optional(),
});

const payloadSchema = z.object({
  deviceId: z.string().trim().min(1).max(100),
  readings: z.array(readingSchema).min(1).max(20),
}).superRefine((payload, context) => {
  const eventIds = payload.readings
    .map((reading) => reading.eventId)
    .filter((id): id is string => Boolean(id));
  if (new Set(eventIds).size !== eventIds.length) {
    context.addIssue({
      code: "custom",
      path: ["readings"],
      message: "eventId tidak boleh duplikat dalam satu batch.",
    });
  }
});

function jsonError(message: string, status: number) {
  return Response.json(
    { success: false, message },
    {
      status,
      headers: { "Cache-Control": "no-store" },
    }
  );
}

function outsideThreshold(
  value: number,
  minValue: number | null,
  maxValue: number | null,
) {
  return (
    (minValue !== null && value < minValue) ||
    (maxValue !== null && value > maxValue)
  );
}

const parameterLabels: Record<string, string> = {
  PH: "pH",
  TEMPERATURE: "Suhu",
  TDS: "TDS",
  DO: "DO",
};

/**
 * IoT telemetry ingestion endpoint.
 *
 * Auth: Authorization: Bearer <DEVICE_INGEST_API_KEY>
 * Hanya perangkat terdaftar dan aktif yang dapat mengirim pembacaan.
 *
 * Jika pembacaan terbaru melintasi ambang aktif dari kondisi normal ke
 * kondisi di luar batas, sistem membuat satu Alert untuk event pembacaan
 * tersebut dan mengirim notifikasi ke seluruh akun PENGELOLA aktif.
 * Pembacaan di luar batas yang berlanjut tidak membuat alert berulang;
 * alert baru dibuat lagi setelah ada pembacaan normal lalu terjadi
 * pelanggaran batas berikutnya.
 */
export async function POST(request: Request) {
  const apiKey = process.env.DEVICE_INGEST_API_KEY;

  if (!apiKey) {
    return jsonError("DEVICE_INGEST_API_KEY belum dikonfigurasi di server.", 500);
  }

  const authorization = request.headers.get("authorization");
  if (authorization !== `Bearer ${apiKey}`) {
    return jsonError("API key tidak valid.", 401);
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return jsonError("Body request harus berupa JSON yang valid.", 400);
  }

  const parsed = payloadSchema.safeParse(body);
  if (!parsed.success) {
    return Response.json(
      {
        success: false,
        message: "Format payload tidak valid.",
        errors: parsed.error.flatten(),
      },
      { status: 400, headers: { "Cache-Control": "no-store" } }
    );
  }

  const device = await prisma.sensorDevice.findUnique({
    where: { externalId: parsed.data.deviceId },
    select: {
      id: true,
      pondId: true,
      isActive: true,
      deviceType: true,
      pond: { select: { code: true, name: true, isActive: true } },
    },
  });

  if (!device) {
    return jsonError("Perangkat dengan deviceId tersebut tidak ditemukan.", 404);
  }

  if (!device.isActive) {
    return jsonError("Perangkat sedang nonaktif. Aktifkan perangkat sebelum mengirim data.", 409);
  }
  if (device.deviceType !== "SENSOR") {
    return jsonError("Endpoint ini hanya menerima pembacaan dari perangkat sensor.", 422);
  }

  const eventIds = parsed.data.readings
    .map((reading) => reading.eventId)
    .filter((id): id is string => Boolean(id));

  const existingEvents = eventIds.length
    ? await prisma.waterReading.findMany({
        where: { externalEventId: { in: eventIds } },
        select: { externalEventId: true },
      })
    : [];

  const existingEventSet = new Set(
    existingEvents.map((item) => item.externalEventId).filter(Boolean),
  );

  const duplicateEventIds = [...existingEventSet] as string[];
  const pendingReadings = parsed.data.readings
    .filter((reading) => !reading.eventId || !existingEventSet.has(reading.eventId))
    .map((reading, index) => ({
      ...reading,
      observedAt: reading.observedAt ? new Date(reading.observedAt) : new Date(),
      originalIndex: index,
    }))
    .sort((a, b) => a.observedAt.getTime() - b.observedAt.getTime());

  const accepted: Array<{
    eventId: string | null;
    parameter: string;
    value: number;
    unit: string;
  }> = [];
  let alertsCreated = 0;

  try {
    await prisma.$transaction(async (tx) => {
      for (const item of pendingReadings) {
        // Simpan hanya pembacaan yang valid dan berasal dari perangkat aktif.
        const previous = await tx.waterReading.findFirst({
          where: {
            pondId: device.pondId,
            parameter: item.parameter,
            observedAt: { lte: item.observedAt },
          },
          orderBy: [{ observedAt: "desc" }, { receivedAt: "desc" }],
          select: { value: true, observedAt: true },
        });

        const newerReading = await tx.waterReading.findFirst({
          where: {
            pondId: device.pondId,
            parameter: item.parameter,
            observedAt: { gt: item.observedAt },
          },
          select: { id: true },
        });

        const reading = await tx.waterReading.create({
          data: {
            pondId: device.pondId,
            deviceId: device.id,
            parameter: item.parameter,
            value: item.value,
            unit: item.unit,
            observedAt: item.observedAt,
            externalEventId: item.eventId ?? null,
          },
          select: { id: true },
        });

        accepted.push({
          eventId: item.eventId ?? null,
          parameter: item.parameter,
          value: item.value,
          unit: item.unit,
        });

        // Late-arriving historical readings tetap disimpan sebagai histori,
        // tetapi tidak boleh memicu alert seolah-olah kondisi terbaru.
        if (newerReading) continue;

        // Kolam nonaktif tetap boleh mengirim histori, tetapi bukan target
        // pembentukan pengingat otomatis baru.
        if (!device.pond.isActive) continue;

        const threshold = await tx.waterThreshold.findUnique({
          where: {
            pondId_parameter: {
              pondId: device.pondId,
              parameter: item.parameter,
            },
          },
          select: { minValue: true, maxValue: true, isEnabled: true, updatedAt: true },
        });

        if (!threshold?.isEnabled) continue;

        const minValue = threshold.minValue === null
          ? null
          : Number(threshold.minValue.toString());
        const maxValue = threshold.maxValue === null
          ? null
          : Number(threshold.maxValue.toString());

        if (minValue === null && maxValue === null) continue;

        const currentIsOutside = outsideThreshold(item.value, minValue, maxValue);
        const previousIsOutside = previous && previous.observedAt >= threshold.updatedAt
          ? outsideThreshold(Number(previous.value.toString()), minValue, maxValue)
          : false;

        // Hanya buat alert saat transisi normal -> di luar batas.
        if (!currentIsOutside || previousIsOutside) continue;

        const parameterLabel = parameterLabels[item.parameter] ?? item.parameter;
        const reason = minValue !== null && item.value < minValue
          ? `di bawah batas minimum ${minValue}`
          : `di atas batas maksimum ${maxValue}`;
        const message = `Peringatan ${parameterLabel} ${device.pond.code} · ${device.pond.name}: nilai ${item.value} ${item.unit} ${reason}.`;

        const alert = await tx.alert.create({
          data: {
            pondId: device.pondId,
            trigger: "WATER_QUALITY",
            parameter: item.parameter,
            measuredValue: String(item.value),
            minValueSnapshot: minValue === null ? null : String(minValue),
            maxValueSnapshot: maxValue === null ? null : String(maxValue),
            readingId: reading.id,
            message,
            occurredAt: item.observedAt,
            dedupKey: `water-reading:${reading.id}`,
          },
          select: { id: true },
        });

        const recipients = await tx.user.findMany({
          where: { role: "PENGELOLA", isActive: true },
          select: { id: true },
        });

        if (recipients.length > 0) {
          await tx.notification.createMany({
            data: recipients.map(({ id }) => ({ alertId: alert.id, userId: id })),
            skipDuplicates: true,
          });
        }

        alertsCreated += 1;
      }

      await tx.sensorDevice.update({
        where: { id: device.id },
        data: { lastSeenAt: new Date() },
      });
    });
  } catch (error) {
    if (
      error &&
      typeof error === "object" &&
      "code" in error &&
      error.code === "P2002"
    ) {
      return jsonError("Event telemetri duplikat atau telah diproses secara bersamaan. Kirim ulang dengan eventId unik.", 409);
    }
    console.error("IOT READING INGEST ERROR:", error);
    return jsonError("Gagal menyimpan pembacaan sensor dan mengevaluasi pengingat.", 500);
  }

  return Response.json(
    {
      success: true,
      message: "Data telemetri berhasil diterima.",
      deviceId: parsed.data.deviceId,
      accepted: accepted.length,
      duplicates: parsed.data.readings.length - accepted.length,
      duplicateEventIds,
      alertsCreated,
      readings: accepted,
    },
    {
      status: accepted.length > 0 ? 201 : 200,
      headers: { "Cache-Control": "no-store" },
    }
  );
}
