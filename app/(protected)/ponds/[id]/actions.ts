"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { requireRole } from "@/src/lib/auth";
import { prisma } from "@/src/lib/prisma";
import { encryptDeviceToken, revealDeviceToken, testMqttConnection } from "@/src/lib/mqtt-device";

const deviceInputSchema = z.object({
  id: z.string().optional().default(""),
  externalId: z.string().trim().min(2, "Identitas / Serial ID minimal 2 karakter.").max(100),
  deviceType: z.enum(["SENSOR", "FEEDER", "AERATOR", "OTHER"]),
  mqttTopic: z.string().trim().min(1, "Topic wajib diisi.").max(191),
  mqttEndpoint: z.string().trim().min(1, "Endpoint wajib diisi.").max(255),
  token: z.string().trim().max(1000).optional().default(""),
  isActive: z.boolean(),
});

const configSchema = z.object({
  pondId: z.string().min(1),
  name: z.string().trim().min(2, "Nama kolam minimal 2 karakter.").max(120),
  description: z.string().trim().max(2000).optional().default(""),
  isActive: z.boolean(),
  devices: z.array(deviceInputSchema).max(20, "Maksimal 20 perangkat dalam satu kolam."),
});

function text(formData: FormData, key: string) {
  const value = formData.get(key);
  return typeof value === "string" ? value.trim() : "";
}

function firebasePathFor(pondCode: string, externalId: string) {
  const slug = externalId.toLowerCase().replace(/[^a-z0-9_-]+/g, "-").replace(/^-+|-+$/g, "");
  return `smartpond/${pondCode.toLowerCase()}/${slug}`.slice(0, 191);
}

function redirectWithError(pondId: string, message: string): never {
  redirect(`/ponds/${encodeURIComponent(pondId)}?error=${encodeURIComponent(message)}`);
}

export async function savePondConfigurationAction(formData: FormData) {
  const admin = await requireRole("ADMIN");
  const pondId = text(formData, "pondId");
  const intent = text(formData, "intent") === "draft" ? "draft" : "publish";
  let devicesRaw: unknown;
  try {
    devicesRaw = JSON.parse(text(formData, "devicesJson") || "[]");
  } catch {
    redirectWithError(pondId, "Data konfigurasi perangkat tidak dapat dibaca.");
  }

  let devices: unknown = devicesRaw;
  if (!Array.isArray(devices)) devices = [];

  const parsed = configSchema.safeParse({
    pondId,
    name: text(formData, "name"),
    description: text(formData, "description"),
    isActive: text(formData, "isActive") === "true",
    devices,
  });
  if (!parsed.success) {
    redirectWithError(pondId, parsed.error.issues[0]?.message ?? "Data konfigurasi tidak valid.");
  }

  const data = parsed.data;
  const pond = await prisma.pond.findUnique({ where: { id: data.pondId }, select: { id: true, code: true } });
  if (!pond) redirect("/ponds");

  const ids = data.devices.map((device) => device.id).filter(Boolean);
  const existingDevices = await prisma.sensorDevice.findMany({
    where: { pondId: pond.id },
    select: { id: true, externalId: true, tokenCiphertext: true },
  });
  const existingById = new Map(existingDevices.map((device) => [device.id, device]));

  for (const device of data.devices) {
    if (device.id && !existingById.has(device.id)) {
      redirectWithError(pond.id, "Perangkat yang dikirim tidak terdaftar pada kolam ini.");
    }
    if (!device.id && !device.token) {
      redirectWithError(pond.id, `Token ID wajib diisi untuk perangkat baru (${device.externalId}).`);
    }
  }

  const duplicateIds = new Set<string>();
  const normalizedIds = data.devices.map((device) => device.externalId.toLowerCase());
  for (const id of normalizedIds) {
    if (duplicateIds.has(id)) redirectWithError(pond.id, "Identitas / Serial ID perangkat tidak boleh duplikat.");
    duplicateIds.add(id);
  }

  try {
    await prisma.$transaction(async (tx) => {
      await tx.pond.update({
        where: { id: pond.id },
        data: {
          name: data.name,
          description: data.description || null,
          isActive: data.isActive,
          isDraft: intent === "draft",
        },
      });

      for (const device of data.devices) {
        const old = device.id ? existingById.get(device.id) : null;
        const tokenCiphertext = device.token
          ? encryptDeviceToken(device.token)
          : old?.tokenCiphertext ?? null;
        const firebasePath = firebasePathFor(pond.code, device.externalId);
        const common = {
          externalId: device.externalId,
          deviceType: device.deviceType,
          mqttTopic: device.mqttTopic,
          mqttEndpoint: device.mqttEndpoint,
          firebasePath,
          tokenCiphertext,
          isActive: device.isActive,
          isDraft: intent === "draft",
        };

        if (device.id) {
          await tx.sensorDevice.update({ where: { id: device.id }, data: common });
        } else {
          await tx.sensorDevice.create({ data: { ...common, pondId: pond.id } });
        }
      }

      const retainedIds = new Set(ids);
      for (const old of existingDevices) {
        if (!retainedIds.has(old.id)) {
          await tx.sensorDevice.update({
            where: { id: old.id },
            data: { isActive: false, isDraft: intent === "draft" },
          });
        }
      }

      if (intent === "publish") {
        await tx.operationalActivity.create({
          data: {
            pondId: pond.id,
            type: "OTHER",
            activityAt: new Date(),
            description: `Konfigurasi kolam ${data.name} dan perangkat IoT diperbarui.`,
            instruction: "Catatan dibuat melalui fitur Manajemen Kolam & Perangkat.",
            recordedById: admin.id,
            recordState: "SUBMITTED",
          },
        });
      }
    });
  } catch (error) {
    if (error && typeof error === "object" && "code" in error && error.code === "P2002") {
      redirectWithError(pond.id, "Serial ID atau jalur Firebase sudah digunakan oleh perangkat lain.");
    }
    console.error("SAVE POND CONFIGURATION", error);
    redirectWithError(pond.id, "Gagal menyimpan konfigurasi. Periksa data dan konfigurasi token perangkat.");
  }

  revalidatePath("/ponds");
  revalidatePath(`/ponds/${pond.id}`);
  revalidatePath("/dashboard");
  revalidatePath("/operations");
  revalidatePath("/schedules");

  if (intent === "draft") redirect(`/ponds/${pond.id}?draftSaved=1`);
  redirect(`/ponds/${pond.id}?saved=1`);
}

export async function testDeviceConnectionAction(input: {
  pondId: string;
  deviceId?: string;
  externalId: string;
  mqttEndpoint: string;
  token?: string;
}): Promise<{ success: boolean; message: string }> {
  await requireRole("ADMIN");
  const parsed = z.object({
    pondId: z.string().min(1),
    deviceId: z.string().optional(),
    externalId: z.string().trim().min(2).max(100),
    mqttEndpoint: z.string().trim().min(1).max(255),
    token: z.string().optional(),
  }).safeParse(input);
  if (!parsed.success) return { success: false, message: parsed.error.issues[0]?.message ?? "Data koneksi tidak valid." };

  const { pondId, deviceId, externalId, mqttEndpoint } = parsed.data;
  let token = parsed.data.token?.trim() ?? "";
  if (!token && deviceId) {
    const device = await prisma.sensorDevice.findFirst({
      where: { id: deviceId, pondId },
      select: { tokenCiphertext: true },
    });
    if (device?.tokenCiphertext) {
      try { token = revealDeviceToken(device.tokenCiphertext); }
      catch { return { success: false, message: "Token tersimpan tidak dapat dibuka. Masukkan ulang Token ID." }; }
    }
  }
  if (!token) return { success: false, message: "Masukkan Token ID terlebih dahulu untuk menguji koneksi." };

  try {
    const result = await testMqttConnection({
      endpoint: mqttEndpoint,
      clientId: externalId,
      username: externalId,
      token,
    });
    return result;
  } catch (error) {
    return { success: false, message: error instanceof Error ? error.message : "Koneksi MQTT gagal." };
  }
}


/**
 * Menyimpan ambang batas kualitas air per kolam dan parameter.
 * Dipakai oleh halaman konfigurasi ambang batas FR-1/FR-2.
 */
export async function saveThresholdAction(formData: FormData) {
  const user = await requireRole("ADMIN", "PENGELOLA");
  const pondId = String(formData.get("pondId") ?? "").trim();
  const parameter = String(formData.get("parameter") ?? "").trim();
  const minRaw = String(formData.get("minValue") ?? "").trim();
  const maxRaw = String(formData.get("maxValue") ?? "").trim();

  const allowed = ["PH", "TEMPERATURE", "TDS", "DO"];
  if (!pondId || !allowed.includes(parameter)) {
    redirect("/schedules?error=Parameter%20ambang%20batas%20tidak%20valid");
  }

  const minValue = minRaw === "" ? null : Number(minRaw);
  const maxValue = maxRaw === "" ? null : Number(maxRaw);

  if (
    (minValue !== null && !Number.isFinite(minValue)) ||
    (maxValue !== null && !Number.isFinite(maxValue)) ||
    (minValue !== null && maxValue !== null && minValue >= maxValue)
  ) {
    redirect("/schedules?error=Nilai%20ambang%20batas%20tidak%20valid");
  }

  const pond = await prisma.pond.findUnique({
    where: { id: pondId },
    select: { id: true },
  });
  if (!pond) redirect("/schedules?error=Kolam%20tidak%20ditemukan");

  await prisma.waterThreshold.upsert({
    where: {
      pondId_parameter: {
        pondId,
        parameter: parameter as "PH" | "TEMPERATURE" | "TDS" | "DO",
      },
    },
    create: {
      pondId,
      parameter: parameter as "PH" | "TEMPERATURE" | "TDS" | "DO",
      minValue,
      maxValue,
      isEnabled: minValue !== null || maxValue !== null,
    },
    update: {
      minValue,
      maxValue,
      isEnabled: minValue !== null || maxValue !== null,
    },
  });

  revalidatePath("/schedules");
  revalidatePath("/dashboard");
}
