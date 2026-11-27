import { prisma } from "@/src/lib/prisma";

/**
 * Processes due maintenance schedules.
 * A single overdue reminder is emitted per schedule execution; recurring
 * schedules advance to the first future occurrence to avoid notification bursts
 * after downtime. The compare-and-set update prevents concurrent cron runs
 * from processing the same occurrence twice.
 */
export async function processDueMaintenanceSchedules(now = new Date()) {
  const dueSchedules = await prisma.maintenanceSchedule.findMany({
    where: { isEnabled: true, nextRunAt: { lte: now }, pond: { isActive: true } },
    select: {
      id: true,
      pondId: true,
      title: true,
      nextRunAt: true,
      intervalMinutes: true,
      pond: {
        select: {
          code: true,
          name: true,
        },
      },
    },
    orderBy: { nextRunAt: "asc" },
    take: 100,
  });

  let processed = 0;
  let skipped = 0;

  for (const schedule of dueSchedules) {
    const scheduledAt = schedule.nextRunAt;
    const dedupKey = `schedule:${schedule.id}:${scheduledAt.toISOString()}`;

    let nextRunAt: Date | null = null;
    if (schedule.intervalMinutes && schedule.intervalMinutes > 0) {
      const intervalMs = schedule.intervalMinutes * 60_000;
      const elapsed = Math.max(0, now.getTime() - scheduledAt.getTime());
      const intervalsToAdvance = Math.floor(elapsed / intervalMs) + 1;
      nextRunAt = new Date(scheduledAt.getTime() + intervalsToAdvance * intervalMs);
    }

    try {
      const result = await prisma.$transaction(async (tx) => {
        // Optimistic lock: only one worker can claim this exact due occurrence.
        const claimed = await tx.maintenanceSchedule.updateMany({
          where: {
            id: schedule.id,
            isEnabled: true,
            nextRunAt: scheduledAt,
          },
          data: nextRunAt
            ? { nextRunAt }
            : { isEnabled: false },
        });
        if (claimed.count !== 1) return false;

        const alert = await tx.alert.create({
          data: {
            pondId: schedule.pondId,
            trigger: "SCHEDULE",
            scheduleId: schedule.id,
            message: `Pengingat pemeliharaan: ${schedule.title} (${schedule.pond.code} · ${schedule.pond.name}).`,
            occurredAt: now,
            dedupKey,
          },
          select: { id: true },
        });

        // Persona operasional kini satu role PENGELOLA.
        // Kirim notifikasi ke seluruh akun Pengelola aktif, tanpa bergantung
        // pada relasi penugasan kolam yang tidak diwajibkan requirements.
        const recipients = await tx.user.findMany({
          where: { role: "PENGELOLA", isActive: true },
          select: { id: true },
        });
        if (recipients.length) {
          await tx.notification.createMany({
            data: recipients.map(({ id }) => ({ alertId: alert.id, userId: id })),
            skipDuplicates: true,
          });
        }
        return true;
      });

      if (result) processed += 1;
      else skipped += 1;
    } catch (error) {
      // A duplicate dedupKey indicates another worker already emitted it.
      if (typeof error === "object" && error !== null && "code" in error && error.code === "P2002") {
        skipped += 1;
        continue;
      }
      console.error(`[maintenance-scheduler] schedule ${schedule.id} failed`, error);
      throw error;
    }
  }

  return { checked: dueSchedules.length, processed, skipped };
}
