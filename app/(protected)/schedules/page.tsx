import Link from "next/link";
import { requireRole } from "@/src/lib/auth";
import { prisma } from "@/src/lib/prisma";

function formatDate(value: Date) {
  return new Intl.DateTimeFormat("id-ID", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "Asia/Jakarta",
  }).format(value);
}
export const instant = false;
export default async function SchedulesPage() {
  const user = await requireRole("MANAGER");

  const schedules = await prisma.maintenanceSchedule.findMany({
    where: { pond: { members: { some: { userId: user.id } } } },
    include: {
      pond: { select: { code: true, name: true } },
      _count: { select: { alerts: true } },
    },
    orderBy: [{ isEnabled: "desc" }, { nextRunAt: "asc" }],
  });

  return (
    <main className="mx-auto w-full max-w-6xl space-y-6">
      <header className="flex flex-col justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-6 sm:flex-row sm:items-center">
        <div>
          <p className="text-sm font-semibold text-blue-600">FR-2 · Pemeliharaan</p>
          <h1 className="mt-1 text-2xl font-bold text-slate-900">Jadwal & Pengingat</h1>
          <p className="mt-1 text-sm text-slate-500">Atur jadwal pemeliharaan untuk kolam yang ditugaskan.</p>
        </div>
        <Link href="/schedules/new" className="inline-flex h-10 items-center justify-center rounded-lg bg-blue-700 px-4 text-sm font-semibold text-white hover:bg-blue-800">
          + Buat Jadwal
        </Link>
      </header>

      <section className="grid gap-4 sm:grid-cols-3">
        <Summary label="Total Jadwal" value={schedules.length} />
        <Summary label="Aktif" value={schedules.filter((item) => item.isEnabled).length} />
        <Summary label="Nonaktif" value={schedules.filter((item) => !item.isEnabled).length} />
      </section>

      <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white">
        <div className="border-b border-slate-100 px-5 py-4">
          <h2 className="font-semibold text-slate-800">Daftar pemeliharaan</h2>
        </div>
        {schedules.length === 0 ? (
          <div className="px-6 py-16 text-center">
            <p className="font-semibold text-slate-700">Belum ada jadwal pemeliharaan</p>
            <p className="mt-1 text-sm text-slate-500">Buat jadwal pertama untuk kolam yang kamu kelola.</p>
            <Link href="/schedules/new" className="mt-4 inline-flex text-sm font-semibold text-blue-700 hover:underline">Buat jadwal</Link>
          </div>
        ) : (
          <div className="divide-y divide-slate-100">
            {schedules.map((schedule) => (
              <Link key={schedule.id} href={`/schedules/${schedule.id}`} className="flex flex-col gap-3 px-5 py-4 transition hover:bg-slate-50 sm:flex-row sm:items-center sm:justify-between">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="font-semibold text-slate-800">{schedule.title}</p>
                    <span className={`rounded-full px-2.5 py-1 text-[11px] font-semibold ${schedule.isEnabled ? "bg-green-50 text-green-700" : "bg-slate-100 text-slate-500"}`}>{schedule.isEnabled ? "Aktif" : "Nonaktif"}</span>
                  </div>
                  <p className="mt-1 text-sm text-slate-500">{schedule.pond.code} · {schedule.pond.name}</p>
                  <p className="mt-1 text-xs text-slate-400">Pengingat terkait: {schedule._count.alerts}</p>
                </div>
                <div className="shrink-0 text-left sm:text-right">
                  <p className="text-xs text-slate-400">Jadwal berikutnya</p>
                  <p className="mt-1 text-sm font-semibold text-slate-700">{formatDate(schedule.nextRunAt)}</p>
                  <p className="mt-1 text-xs text-blue-600">Lihat detail →</p>
                </div>
              </Link>
            ))}
          </div>
        )}
      </section>
    </main>
  );
}

function Summary({ label, value }: { label: string; value: number }) {
  return <div className="rounded-xl border border-slate-200 bg-white p-5"><p className="text-sm text-slate-500">{label}</p><p className="mt-2 text-3xl font-bold text-slate-900">{value}</p></div>;
}
