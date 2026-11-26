"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";

import { requireRole } from "@/src/lib/auth";
import { prisma } from "@/src/lib/prisma";
import { canAccessPond } from "@/lib/pond-access";

const scheduleSchema = z.object({
  pondId: z.string().min(1, "Pilih kolam."),
  title: z.string().trim().min(3, "Nama jadwal minimal 3 karakter.").max(191),
  nextRunAt: z.string().min(1, "Waktu jadwal wajib diisi."),
  intervalMinutes: z.string(),
});

function read(formData: FormData, key: string) {
  const value = formData.get(key);
  return typeof value === "string" ? value.trim() : "";
}

function parseWibDate(value: string): Date | null {
  // datetime-local dikirim tanpa zona; interpretasikan sebagai WIB.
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

  const user = await requireRole("MANAGER");
  if (!(await canAccessPond(user, parsed.data.pondId))) {
    throw new Error("Kamu tidak memiliki akses ke kolam tersebut.");
  }

  return { user, data: parsed.data, nextRunAt, intervalMinutes };
}

export async function createScheduleAction(formData: FormData) {
  try {
    const { user, data, nextRunAt, intervalMinutes } = await validateForm(formData);

    const pond = await prisma.pond.findFirst({
      where: {
        id: data.pondId,
        isActive: true,
        members: { some: { userId: user.id } },
      },
      select: { id: true },
    });
    if (!pond) throw new Error("Kolam tidak aktif atau tidak ditugaskan kepada akun ini.");

    const schedule = await prisma.maintenanceSchedule.create({
      data: {
        pondId: data.pondId,
        title: data.title,
        nextRunAt,
        intervalMinutes,
        isEnabled: true,
        createdById: user.id,
      },
      select: { id: true },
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
    const { user, data, nextRunAt, intervalMinutes } = await validateForm(formData);

    const existing = await prisma.maintenanceSchedule.findFirst({
      where: {
        id,
        pondId: data.pondId,
        pond: { members: { some: { userId: user.id } } },
      },
      select: { id: true },
    });
    if (!existing) throw new Error("Jadwal tidak ditemukan atau tidak dapat diakses.");

    await prisma.maintenanceSchedule.update({
      where: { id },
      data: {
        title: data.title,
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
  const user = await requireRole("MANAGER");
  const id = read(formData, "id");
  const enabled = read(formData, "enabled") === "true";

  const schedule = await prisma.maintenanceSchedule.findFirst({
    where: {
      id,
      pond: { members: { some: { userId: user.id } } },
    },
    select: { id: true },
  });
  if (!schedule) redirect("/schedules");

  await prisma.maintenanceSchedule.update({
    where: { id },
    data: { isEnabled: enabled },
  });

  revalidatePath("/schedules");
  revalidatePath(`/schedules/${id}`);
}

export async function deleteScheduleAction(formData: FormData) {
  const user = await requireRole("MANAGER");
  const id = read(formData, "id");

  const schedule = await prisma.maintenanceSchedule.findFirst({
    where: {
      id,
      pond: { members: { some: { userId: user.id } } },
    },
    select: { id: true },
  });
  if (!schedule) redirect("/schedules");

  await prisma.maintenanceSchedule.delete({ where: { id } });
  revalidatePath("/schedules");
  redirect("/schedules");
}
