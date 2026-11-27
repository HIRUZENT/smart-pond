"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import type { Prisma } from "@/src/generated/prisma/client";

import { requireRole } from "@/src/lib/auth";
import { prisma } from "@/src/lib/prisma";

const scheduleSchema = z.object({
  pondId: z.string().min(1, "Pilih kolam."),
  title: z.string().trim().min(3, "Nama jadwal minimal 3 karakter.").max(191),
  nextRunAt: z.string().min(1, "Waktu jadwal wajib diisi."),
  intervalMinutes: z.string(),
  triggerMode: z.enum(["SENSOR", "SCHEDULE", "STOCK", "COMBINED"]),
  triggerConfig: z.string().min(2, "Konfigurasi trigger tidak valid."),
  procedureNote: z.string().trim().min(3, "Catatan prosedur wajib diisi.").max(10000),
  performerName: z.string().trim().min(1).max(120),
  iterationCount: z.string(),
  allocations: z.string().min(2, "Data alokasi barang tidak valid."),
});

const conditionSchema = z.object({
  parameter: z.enum(["PH", "TEMPERATURE", "TDS", "DO", "FEEDER_REMAINING"]),
  operator: z.enum(["GT", "GTE", "LT", "LTE", "EQ"]),
  value: z.number().finite().nonnegative(),
  deviceId: z.string().nullable(),
});

const triggerConfigSchema = z.object({
  mode: z.enum(["SENSOR", "SCHEDULE", "STOCK", "COMBINED"]),
  groupOperator: z.enum(["AND", "OR"]),
  groups: z.array(z.object({
    operator: z.enum(["AND", "OR"]),
    conditions: z.array(conditionSchema).min(1).max(20),
  })).max(10),
});

const allocationsSchema = z.array(z.object({
  itemId: z.string().min(1),
  type: z.enum(["IN", "OUT"]),
  quantity: z.number().positive().finite(),
})).max(50);

function read(formData: FormData, key: string) {
  const value = formData.get(key);
  return typeof value === "string" ? value.trim() : "";
}

function parseWibDate(value: string): Date | null {
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(value)) return null;
  const date = new Date(`${value}:00+07:00`);
  return Number.isNaN(date.getTime()) ? null : date;
}

function parseInterval(value: string): number | null | undefined {
  if (!value) return null;
  const parsed = Number(value);
  if (!Number.isInteger(parsed) || parsed < 1 || parsed > 525600) return undefined;
  return parsed;
}

async function validateForm(formData: FormData) {
  const parsed = scheduleSchema.safeParse({
    pondId: read(formData, "pondId"),
    title: read(formData, "title"),
    nextRunAt: read(formData, "nextRunAt"),
    intervalMinutes: read(formData, "intervalMinutes"),
    triggerMode: read(formData, "triggerMode"),
    triggerConfig: read(formData, "triggerConfig"),
    procedureNote: read(formData, "procedureNote"),
    performerName: read(formData, "performerName"),
    iterationCount: read(formData, "iterationCount"),
    allocations: read(formData, "allocations"),
  });

  if (!parsed.success) {
    throw new Error(parsed.error.issues[0]?.message ?? "Data jadwal tidak valid.");
  }

  const nextRunAt = parseWibDate(parsed.data.nextRunAt);
  if (!nextRunAt) throw new Error("Tanggal atau waktu jadwal tidak valid.");

  const intervalMinutes = parseInterval(parsed.data.intervalMinutes);
  if (intervalMinutes === undefined) {
    throw new Error("Interval pengulangan harus berupa angka 1 sampai 525600 menit.");
  }

  const iterationCount = Number(parsed.data.iterationCount);
  if (!Number.isInteger(iterationCount) || iterationCount < 1 || iterationCount > 1000) {
    throw new Error("Jumlah iterasi harus berupa bilangan bulat 1 sampai 1000.");
  }

  let rawTrigger: unknown;
  let rawAllocations: unknown;
  try {
    rawTrigger = JSON.parse(parsed.data.triggerConfig);
    rawAllocations = JSON.parse(parsed.data.allocations);
  } catch {
    throw new Error("Konfigurasi trigger atau alokasi barang bukan JSON yang valid.");
  }

  const triggerResult = triggerConfigSchema.safeParse(rawTrigger);
  if (!triggerResult.success) {
    throw new Error("Konfigurasi indikator tidak valid. Periksa parameter, operator, dan nilai ambang.");
  }

  if (triggerResult.data.mode !== parsed.data.triggerMode) {
    throw new Error("Jenis pemicu tidak konsisten dengan konfigurasi trigger.");
  }

  const allocationResult = allocationsSchema.safeParse(rawAllocations);
  if (!allocationResult.success) {
    throw new Error("Alokasi barang tidak valid. Periksa barang dan jumlahnya.");
  }

  const user = await requireRole("PENGELOLA");

  const pond = await prisma.pond.findFirst({
    where: { id: parsed.data.pondId, isActive: true },
    select: { id: true },
  });
  if (!pond) throw new Error("Kolam tidak aktif atau tidak ditemukan.");

  const deviceIds = triggerResult.data.groups
    .flatMap((group) => group.conditions)
    .filter((condition) => condition.parameter === "FEEDER_REMAINING")
    .map((condition) => condition.deviceId)
    .filter((id): id is string => Boolean(id));

  if (triggerResult.data.groups.some((group) =>
    group.conditions.some((condition) =>
      condition.parameter === "FEEDER_REMAINING" && !condition.deviceId,
    ),
  )) {
    throw new Error("Pilih perangkat Auto Feeder untuk indikator sisa pakan.");
  }

  if (deviceIds.length > 0) {
    const validDevices = await prisma.sensorDevice.findMany({
      where: {
        id: { in: deviceIds },
        pondId: parsed.data.pondId,
        isActive: true,
        deviceType: { contains: "FEEDER" },
      },
      select: { id: true },
    });
    if (validDevices.length !== new Set(deviceIds).size) {
      throw new Error("Perangkat feeder tidak aktif atau bukan milik kolam yang dipilih.");
    }
  }

  const itemIds = [...new Set(allocationResult.data.map((item) => item.itemId))];
  if (itemIds.length > 0) {
    const validItems = await prisma.inventoryItem.findMany({
      where: { id: { in: itemIds }, isActive: true },
      select: { id: true, unit: true },
    });
    if (validItems.length !== itemIds.length) {
      throw new Error("Salah satu barang tidak tersedia atau sudah dinonaktifkan.");
    }
  }

  const itemUnits = new Map(
    (itemIds.length
      ? await prisma.inventoryItem.findMany({
          where: { id: { in: itemIds }, isActive: true },
          select: { id: true, unit: true },
        })
      : []).map((item) => [item.id, item.unit]),
  );

  return {
    user,
    data: parsed.data,
    nextRunAt,
    intervalMinutes,
    iterationCount,
    triggerConfig: triggerResult.data,
    allocations: allocationResult.data.map((allocation) => ({
      ...allocation,
      unitSnapshot: itemUnits.get(allocation.itemId) ?? "",
    })),
  };
}

export async function createScheduleAction(formData: FormData) {
  try {
    const {
      user,
      data,
      nextRunAt,
      intervalMinutes,
      iterationCount,
      triggerConfig,
      allocations,
    } = await validateForm(formData);

    const schedule = await prisma.$transaction(async (tx) => {
      const created = await tx.maintenanceSchedule.create({
        data: {
          pondId: data.pondId,
          title: data.title,
          nextRunAt,
          intervalMinutes,
          isEnabled: true,
          createdById: user.id,
          triggerMode: data.triggerMode,
          triggerConfig: triggerConfig as Prisma.InputJsonValue,
          procedureNote: data.procedureNote,
          performerName: data.performerName,
          iterationCount,
        },
        select: { id: true },
      });

      if (allocations.length > 0) {
        await tx.scheduleInventoryAllocation.createMany({
          data: allocations.map((allocation) => ({
            scheduleId: created.id,
            itemId: allocation.itemId,
            type: allocation.type,
            quantity: allocation.quantity.toString(),
            unitSnapshot: allocation.unitSnapshot,
          })),
        });
      }

      return created;
    });

    revalidatePath("/schedules");
    redirect(`/schedules/${schedule.id}`);
  } catch (error) {
    if (error && typeof error === "object" && "digest" in error &&
      typeof error.digest === "string" && error.digest.startsWith("NEXT_REDIRECT")) throw error;
    const message = error instanceof Error ? error.message : "Jadwal gagal disimpan.";
    redirect(`/schedules/new?error=${encodeURIComponent(message)}`);
  }
}

export async function updateScheduleAction(formData: FormData) {
  const id = read(formData, "id");
  if (!id) redirect("/schedules");

  try {
    const user = await requireRole("PENGELOLA");
    const parsed = z.object({
      pondId: z.string().min(1),
      title: z.string().trim().min(3).max(191),
      nextRunAt: z.string().min(1),
      intervalMinutes: z.string(),
    }).safeParse({
      pondId: read(formData, "pondId"),
      title: read(formData, "title"),
      nextRunAt: read(formData, "nextRunAt"),
      intervalMinutes: read(formData, "intervalMinutes"),
    });

    if (!parsed.success) {
      throw new Error(parsed.error.issues[0]?.message ?? "Data jadwal tidak valid.");
    }

    const nextRunAt = parseWibDate(parsed.data.nextRunAt);
    if (!nextRunAt) throw new Error("Tanggal atau waktu jadwal tidak valid.");

    const intervalMinutes = parseInterval(parsed.data.intervalMinutes);
    if (intervalMinutes === undefined) {
      throw new Error("Interval pengulangan harus berupa angka 1 sampai 525600 menit.");
    }

    const existing = await prisma.maintenanceSchedule.findFirst({
      where: {
        id,
        pondId: parsed.data.pondId,
        pond: { isActive: true },
      },
      select: { id: true },
    });
    if (!existing) throw new Error("Jadwal tidak ditemukan atau tidak dapat diakses.");

    await prisma.maintenanceSchedule.update({
      where: { id },
      data: {
        title: parsed.data.title,
        nextRunAt,
        intervalMinutes,
      },
    });

    revalidatePath("/schedules");
    revalidatePath(`/schedules/${id}`);
    redirect(`/schedules/${id}?saved=1`);
  } catch (error) {
    if (error && typeof error === "object" && "digest" in error &&
      typeof error.digest === "string" && error.digest.startsWith("NEXT_REDIRECT")) throw error;
    const message = error instanceof Error ? error.message : "Jadwal gagal diperbarui.";
    redirect(`/schedules/${id}?error=${encodeURIComponent(message)}`);
  }
}

export async function toggleScheduleAction(formData: FormData) {
  await requireRole("PENGELOLA");
  const id = read(formData, "id");
  const enabled = read(formData, "enabled") === "true";

  const schedule = await prisma.maintenanceSchedule.findUnique({
    where: { id },
    select: { id: true, pond: { select: { isActive: true } } },
  });
  if (!schedule) redirect("/schedules");
  if (enabled && !schedule.pond.isActive) {
    redirect(`/schedules/${encodeURIComponent(id)}?error=${encodeURIComponent("Jadwal tidak dapat diaktifkan karena kolam nonaktif.")}`);
  }

  await prisma.maintenanceSchedule.update({
    where: { id },
    data: { isEnabled: enabled },
  });

  revalidatePath("/schedules");
  revalidatePath(`/schedules/${id}`);
}

export async function deleteScheduleAction(formData: FormData) {
  await requireRole("PENGELOLA");
  const id = read(formData, "id");

  const schedule = await prisma.maintenanceSchedule.findUnique({
    where: { id },
    select: { id: true },
  });
  if (!schedule) redirect("/schedules");

  await prisma.maintenanceSchedule.delete({ where: { id } });
  revalidatePath("/schedules");
  redirect("/schedules");
}
