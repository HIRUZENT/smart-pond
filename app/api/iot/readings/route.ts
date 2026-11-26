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

/**
 * IoT telemetry ingestion endpoint.
 *
 * Auth: Authorization: Bearer <DEVICE_INGEST_API_KEY>
 * This endpoint accepts readings from a registered and active SensorDevice.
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
    },
  });

  if (!device) {
    return jsonError("Perangkat dengan deviceId tersebut tidak ditemukan.", 404);
  }

  if (!device.isActive) {
    return jsonError("Perangkat sedang nonaktif. Aktifkan perangkat sebelum mengirim data.", 409);
  }

  const accepted: Array<{ eventId: string | null; parameter: string; value: number; unit: string }> = [];
  const duplicates: string[] = [];

  for (const item of parsed.data.readings) {
    const eventId = item.eventId ?? null;
    try {
      await prisma.waterReading.create({
        data: {
          pondId: device.pondId,
          deviceId: device.id,
          parameter: item.parameter,
          value: item.value,
          unit: item.unit,
          observedAt: item.observedAt ? new Date(item.observedAt) : new Date(),
          externalEventId: eventId,
        },
      });
      accepted.push({
        eventId,
        parameter: item.parameter,
        value: item.value,
        unit: item.unit,
      });
    } catch (error) {
      if (
        eventId &&
        error &&
        typeof error === "object" &&
        "code" in error &&
        error.code === "P2002"
      ) {
        duplicates.push(eventId);
        continue;
      }
      console.error("IOT READING INGEST ERROR:", error);
      return jsonError("Gagal menyimpan pembacaan sensor.", 500);
    }
  }

  await prisma.sensorDevice.update({
    where: { id: device.id },
    data: { lastSeenAt: new Date() },
  });

  return Response.json(
    {
      success: true,
      message: "Data telemetri berhasil diterima.",
      deviceId: parsed.data.deviceId,
      accepted: accepted.length,
      duplicates: duplicates.length,
      readings: accepted,
      duplicateEventIds: duplicates,
    },
    { status: accepted.length > 0 ? 201 : 200, headers: { "Cache-Control": "no-store" } }
  );
}
