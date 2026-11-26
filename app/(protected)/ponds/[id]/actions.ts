"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";

import { requireRole } from "@/src/lib/auth";
import { prisma } from "@/src/lib/prisma";

const deviceSchema = z.object({
  pondId: z.string().min(1),
  externalId: z.string().trim().min(1, "ID perangkat wajib diisi.").max(100),
  firebasePath: z.string().trim().min(1, "Firebase path wajib diisi.").max(191),
});

const thresholdSchema = z.object({
  pondId: z.string().min(1),
  parameter: z.enum(["PH", "TEMPERATURE", "TDS", "DO"]),
  minValue: z.string(),
  maxValue: z.string(),
});

function read(formData: FormData, key: string) {
  const value = formData.get(key);
  return typeof value === "string" ? value.trim() : "";
}

function optionalDecimal(value: string) {
  if (!value) return null;
  if (!/^-?\d{1,7}(?:\.\d{1,3})?$/.test(value)) {
    throw new Error("Nilai ambang harus berupa angka maksimal 3 desimal.");
  }
  return value;
}

async function assertPond(pondId: string) {
  const pond = await prisma.pond.findUnique({
    where: { id: pondId },
    select: { id: true },
  });
  if (!pond) throw new Error("Kolam tidak ditemukan.");
}

export async function createDeviceAction(formData: FormData) {
  await requireRole("ADMIN");
  const parsed = deviceSchema.safeParse({
    pondId: read(formData, "pondId"),
    externalId: read(formData, "externalId"),
    firebasePath: read(formData, "firebasePath"),
  });
  if (!parsed.success) {
    redirect(`/ponds/${read(formData, "pondId")}?error=${encodeURIComponent(parsed.error.issues[0]?.message ?? "Data perangkat tidak valid.")}`);
  }

  await assertPond(parsed.data.pondId);
  try {
    await prisma.sensorDevice.create({
      data: {
        pondId: parsed.data.pondId,
        externalId: parsed.data.externalId,
        firebasePath: parsed.data.firebasePath,
        isActive: true,
      },
    });
  } catch (error) {
    if (error && typeof error === "object" && "code" in error && error.code === "P2002") {
      redirect(`/ponds/${parsed.data.pondId}?error=${encodeURIComponent("ID perangkat atau Firebase path sudah digunakan.")}`);
    }
    throw error;
  }

  revalidatePath(`/ponds/${parsed.data.pondId}`);
  redirect(`/ponds/${parsed.data.pondId}?deviceAdded=1`);
}

export async function toggleDeviceAction(formData: FormData) {
  await requireRole("ADMIN");
  const id = read(formData, "deviceId");
  const pondId = read(formData, "pondId");
  const isActive = read(formData, "isActive") === "true";

  const device = await prisma.sensorDevice.findFirst({
    where: { id, pondId },
    select: { id: true },
  });
  if (!device) redirect("/ponds");

  await prisma.sensorDevice.update({
    where: { id },
    data: { isActive },
  });

  revalidatePath(`/ponds/${pondId}`);
  redirect(`/ponds/${pondId}?deviceUpdated=1`);
}

export async function saveThresholdAction(formData: FormData) {
  await requireRole("ADMIN");
  const parsed = thresholdSchema.safeParse({
    pondId: read(formData, "pondId"),
    parameter: read(formData, "parameter"),
    minValue: read(formData, "minValue"),
    maxValue: read(formData, "maxValue"),
  });

  if (!parsed.success) {
    redirect(`/ponds/${read(formData, "pondId")}?error=${encodeURIComponent(parsed.error.issues[0]?.message ?? "Data ambang tidak valid.")}`);
  }

  await assertPond(parsed.data.pondId);

  let minValue: string | null;
  let maxValue: string | null;
  try {
    minValue = optionalDecimal(parsed.data.minValue);
    maxValue = optionalDecimal(parsed.data.maxValue);
  } catch (error) {
    const message = error instanceof Error ? error.message : "Nilai ambang tidak valid.";
    redirect(`/ponds/${parsed.data.pondId}?error=${encodeURIComponent(message)}`);
  }

  if (minValue === null && maxValue === null) {
    redirect(`/ponds/${parsed.data.pondId}?error=${encodeURIComponent("Isi minimal satu batas bawah atau batas atas.")}`);
  }
  if (minValue !== null && maxValue !== null && Number(minValue) > Number(maxValue)) {
    redirect(`/ponds/${parsed.data.pondId}?error=${encodeURIComponent("Batas minimum tidak boleh lebih besar dari batas maksimum.")}`);
  }

  await prisma.waterThreshold.upsert({
    where: {
      pondId_parameter: {
        pondId: parsed.data.pondId,
        parameter: parsed.data.parameter,
      },
    },
    create: {
      pondId: parsed.data.pondId,
      parameter: parsed.data.parameter,
      minValue,
      maxValue,
      isEnabled: true,
    },
    update: {
      minValue,
      maxValue,
      isEnabled: true,
    },
  });

  revalidatePath("/dashboard");
  revalidatePath(`/ponds/${parsed.data.pondId}`);
  redirect(`/ponds/${parsed.data.pondId}?thresholdSaved=1`);
}
