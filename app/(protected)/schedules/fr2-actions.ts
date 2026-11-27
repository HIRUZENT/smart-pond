"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { requireRole } from "@/src/lib/auth";
import { prisma } from "@/src/lib/prisma";

const conditionSchema = z.object({
  id: z.string().min(1),
  parameter: z.enum(["PH", "TEMPERATURE", "TDS", "FEEDER_REMAINING"]),
  operator: z.enum(["LT", "LTE", "GT", "GTE", "EQ"]),
  value: z.number().finite(),
  unit: z.string().max(20),
  label: z.string().max(100),
  deviceId: z.string().optional(),
});
const groupSchema = z.object({
  id: z.string().min(1),
  operator: z.enum(["AND", "OR"]),
  conditions: z.array(conditionSchema).min(1).max(20),
});
const inventorySchema = z.object({
  id: z.string().min(1),
  movement: z.enum(["IN", "OUT"]),
  itemId: z.string().min(1),
  quantity: z.number().positive().finite(),
});
function value(form: FormData, key: string) {
  const v = form.get(key);
  return typeof v === "string" ? v.trim() : "";
}
function parseJson<T>(raw: string, schema: z.ZodType<T>, label: string): T {
  let parsed: unknown;
  try { parsed = JSON.parse(raw); } catch { throw new Error(`${label} tidak valid.`); }
  const result = schema.safeParse(parsed);
  if (!result.success) throw new Error(`${label}: ${result.error.issues[0]?.message ?? "data tidak valid."}`);
  return result.data;
}
function parseWib(raw: string): Date {
  if (!raw) return new Date();
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(raw)) throw new Error("Tanggal dan waktu tidak valid.");
  const date = new Date(`${raw}:00+07:00`);
  if (Number.isNaN(date.getTime())) throw new Error("Tanggal dan waktu tidak valid.");
  return date;
}

export async function createFr2ScheduleAction(form: FormData) {
  const user = await requireRole("PENGELOLA");
  try {
    const title = value(form, "title");
    const pondId = value(form, "pondId");
    const mode = value(form, "scheduleMode");
    const nextRunRaw = value(form, "nextRunAt");
    const intervalRaw = value(form, "intervalMinutes");
    const instruction = value(form, "instruction");
    const assignedToId = value(form, "assignedToId");
    const groupOperator = value(form, "groupOperator");
    const iterationCount = Number(value(form, "iterationCount") || "1");

    if (title.length < 3 || title.length > 191) throw new Error("Nama jadwal minimal 3 dan maksimal 191 karakter.");
    if (!["SCHEDULE", "SENSOR", "STOCK", "COMBINED"].includes(mode)) throw new Error("Jenis trigger tidak valid.");
    if (!["AND", "OR"].includes(groupOperator)) throw new Error("Logika antar grup tidak valid.");
    if (!Number.isInteger(iterationCount) || iterationCount < 1 || iterationCount > 100) throw new Error("Jumlah iterasi harus 1 sampai 100.");

    const conditionGroups = parseJson(value(form, "conditionGroups"), z.array(groupSchema).max(20), "Konfigurasi trigger");
    const inventoryPlan = parseJson(value(form, "inventoryPlan"), z.array(inventorySchema).max(100), "Alokasi barang");
    if (["SENSOR", "STOCK", "COMBINED"].includes(mode) && conditionGroups.length === 0) throw new Error("Tambahkan minimal satu grup kondisi trigger.");
    if (["SCHEDULE", "COMBINED"].includes(mode) && !nextRunRaw) throw new Error("Tanggal dan waktu jadwal wajib diisi.");

    const intervalMinutes = intervalRaw ? Number(intervalRaw) : null;
    if (intervalMinutes !== null && (!Number.isInteger(intervalMinutes) || intervalMinutes < 1 || intervalMinutes > 525600)) throw new Error("Interval harus 1 sampai 525600 menit.");
    const pond = await prisma.pond.findFirst({ where: { id: pondId, isActive: true }, select: { id: true } });
    if (!pond) throw new Error("Kolam tidak ditemukan atau tidak aktif.");

    if (assignedToId) {
      const assignee = await prisma.user.findFirst({ where: { id: assignedToId, role: "PENGELOLA", isActive: true }, select: { id: true } });
      if (!assignee) throw new Error("Pelaksana harus merupakan akun Pengelola yang aktif.");
    }
    const itemIds = [...new Set(inventoryPlan.map((x) => x.itemId))];

    const inventoryItems = await prisma.inventoryItem.findMany({
      where: {
        id: { in: itemIds },
        isActive: true,
      },
      select: {
        id: true,
        unit: true,
      },
    });

    if (inventoryItems.length !== itemIds.length) {
      throw new Error("Ada barang yang tidak ditemukan atau tidak aktif.");
    }

    // Simpan referensi barang dan satuannya dari database.
    const inventoryItemMap = new Map(
      inventoryItems.map((item) => [item.id, item])
    );

    // nextRunAt adalah wajib pada schema existing. Untuk sensor/stock only,
    // waktu pembuatan dipakai sebagai nilai teknis; scheduler wajib mengecualikan mode ini.
    const nextRunAt = nextRunRaw ? parseWib(nextRunRaw) : new Date();

    const created = await prisma.maintenanceSchedule.create({
      data: {
        pondId,
        title,
        nextRunAt,
        intervalMinutes,
        isEnabled: true,

        createdById: user.id,

        // Konfigurasi trigger disimpan dalam satu JSON.
        triggerMode: mode,
        triggerConfig: {
          mode,
          groups: conditionGroups,
          groupOperator,
        },

        // Catatan dan pelaksana.
        procedureNote: instruction || null,
        performerName: user.name,

        // Jumlah pengulangan kegiatan.
        iterationCount,

        // Rencana kebutuhan barang.
        allocations: {
          create: inventoryPlan.map((item) => {
            const inventoryItem = inventoryItemMap.get(item.itemId);

            if (!inventoryItem) {
              throw new Error(
                `Barang dengan ID ${item.itemId} tidak ditemukan.`
              );
            }

            return {
              itemId: item.itemId,
              type: item.movement,
              quantity: item.quantity,
              unitSnapshot: inventoryItem.unit,
            };
          }),
        },
      },
      select: {
        id: true,
      },
    });
    revalidatePath("/schedules");
    redirect(`/schedules/${created.id}?created=1`);
  } catch (error) {
    if (error && typeof error === "object" && "digest" in error && String(error.digest).startsWith("NEXT_REDIRECT")) throw error;
    redirect(`/schedules/new?error=${encodeURIComponent(error instanceof Error ? error.message : "Gagal menyimpan pengingat.")}`);
  }
}

export async function toggleFr2ScheduleAction(form: FormData) {
  await requireRole("PENGELOLA");
  const id = value(form, "id");
  const enabled = value(form, "enabled") === "true";
  const schedule = await prisma.maintenanceSchedule.findUnique({
    where: { id }, select: { id: true, pond: { select: { isActive: true } } },
  });
  if (!schedule) redirect("/schedules");
  if (enabled && !schedule.pond.isActive) redirect(`/schedules?error=${encodeURIComponent("Kolam nonaktif; pengingat tidak dapat diaktifkan.")}`);
  await prisma.maintenanceSchedule.update({ where: { id }, data: { isEnabled: enabled } });
  revalidatePath("/schedules");
}


export async function deleteFr2ScheduleAction(form: FormData) {
  await requireRole("PENGELOLA");

  const id = value(form, "id");

  if (!id) {
    redirect(
      `/schedules?error=${encodeURIComponent("ID pengingat tidak valid.")}`
    );
  }

  try {
    await prisma.maintenanceSchedule.delete({
      where: { id },
    });

    revalidatePath("/schedules");
    redirect("/schedules");
  } catch (error) {
    if (
      error &&
      typeof error === "object" &&
      "digest" in error &&
      String(error.digest).startsWith("NEXT_REDIRECT")
    ) {
      throw error;
    }

    redirect(
      `/schedules?error=${encodeURIComponent(
        "Pengingat gagal dihapus. Periksa apakah data masih memiliki relasi yang tidak dapat dihapus."
      )}`
    );
  }
}
