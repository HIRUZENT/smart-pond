
import Link from "next/link";
import { requireRole } from "@/src/lib/auth";
import { prisma } from "@/src/lib/prisma";
import SchedulesTable, {
  type ScheduleRow,
} from "@/components/schedules/schedules-table";

export const dynamic = "force-dynamic";

type Props = {
  searchParams: Promise<{
    error?: string;
    created?: string;
  }>;
};

export default async function SchedulesPage({
  searchParams,
}: Props) {
  await requireRole("PENGELOLA");

  const params = await searchParams;

  const schedules = await prisma.maintenanceSchedule.findMany({
    include: {
      pond: {
        select: {
          id: true,
          code: true,
          name: true,
          fishSpecies: true,
          isActive: true,
        },
      },
    },
    orderBy: [
      { isEnabled: "desc" },
      { nextRunAt: "asc" },
    ],
  });

  const rows: ScheduleRow[] = schedules.map((schedule) => ({
    id: schedule.id,
    title: schedule.title,

    pond: {
      id: schedule.pond.id,
      code: schedule.pond.code,
      name: schedule.pond.name,
      fishSpecies: schedule.pond.fishSpecies,
      isActive: schedule.pond.isActive,
    },

    triggerMode: schedule.triggerMode,
    triggerConfig: schedule.triggerConfig,

    nextRunAt: schedule.nextRunAt.toISOString(),
    intervalMinutes: schedule.intervalMinutes,

    procedureNote: schedule.procedureNote,
    performerName: schedule.performerName,
    iterationCount: schedule.iterationCount,

    isEnabled: schedule.isEnabled,
  }));

  return (
    <main className="w-full space-y-4">

      {/* HEADER */}
      <section className="flex min-h-[110px] flex-col items-start justify-between gap-4 rounded-2xl border border-slate-200 bg-white px-6 py-5 sm:flex-row sm:items-center">

        <h1 className="text-xl font-bold tracking-tight text-slate-900 sm:text-2xl">
          Daftar Aturan & Ambang Batas Seluruh Kolam Tambak
        </h1>

        <Link
          href="/schedules/new"
          className="inline-flex h-10 shrink-0 items-center justify-center gap-2 rounded-lg bg-blue-600 px-5 text-sm font-semibold text-white shadow-sm transition hover:bg-blue-700"
        >
          <span className="text-xl leading-none">+</span>
          Tambah Pengingat
        </Link>

      </section>

      {/* ERROR */}
      {params.error && (
        <div
          role="alert"
          className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
        >
          {params.error}
        </div>
      )}

      {/* SUCCESS */}
      {params.created && (
        <div
          role="status"
          className="rounded-xl border border-green-200 bg-green-50 px-4 py-3 text-sm text-green-700"
        >
          Pengingat berhasil ditambahkan.
        </div>
      )}

      {/* TABLE */}
      <SchedulesTable schedules={rows} />

    </main>
  );
}
