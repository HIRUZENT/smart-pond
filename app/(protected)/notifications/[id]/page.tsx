import Link from "next/link";
import { notFound } from "next/navigation";
import { requireRole } from "@/src/lib/auth";
import { prisma } from "@/src/lib/prisma";
import { markNotificationReadAction } from "../actions";

type Props = { params: Promise<{ id: string }> };

function formatDate(value: Date) {
  return new Intl.DateTimeFormat("id-ID", {
    dateStyle: "full",
    timeStyle: "short",
    timeZone: "Asia/Jakarta",
  }).format(value);
}

export default async function NotificationDetailPage({ params }: Props) {
  const user = await requireRole("PENGELOLA");
  const { id } = await params;

  const notification = await prisma.notification.findFirst({
    where: { id, userId: user.id },
    include: {
      alert: {
        include: {
          pond: { select: { id: true, code: true, name: true, fishSpecies: true } },
          reading: { select: { parameter: true, value: true, unit: true, observedAt: true } },
          schedule: { select: { id: true, title: true, nextRunAt: true, intervalMinutes: true, isEnabled: true } },
        },
      },
    },
  });

  if (!notification) notFound();

  const { alert } = notification;
  const isSchedule = alert.trigger === "SCHEDULE";
  const parameterLabel = alert.parameter === "PH"
    ? "pH"
    : alert.parameter === "TEMPERATURE"
      ? "Suhu"
      : alert.parameter ?? "Kualitas air";

  return (
    <main className="mx-auto w-full max-w-3xl space-y-5">
      <Link href="/notifications" className="text-sm font-semibold text-slate-500 hover:text-blue-700">← Kembali ke inbox notifikasi</Link>
      <section className="rounded-2xl border border-slate-200 bg-white p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="text-xs font-bold uppercase tracking-wide text-blue-700">FR-2 · Detail pengingat pemeliharaan</p>
          <span className={`rounded-full px-3 py-1 text-xs font-semibold ${notification.isRead ? "bg-slate-100 text-slate-600" : "bg-blue-50 text-blue-700"}`}>{notification.isRead ? "Sudah dibaca" : "Belum dibaca"}</span>
        </div>
        <h1 className="mt-2 text-2xl font-bold text-slate-900">{isSchedule ? "Pengingat pemeliharaan berkala" : "Peringatan kondisi kualitas air"}</h1>
        <p className="mt-3 rounded-lg border border-amber-200 bg-amber-50 p-4 text-sm leading-relaxed text-amber-950">{alert.message}</p>

        <dl className="mt-5 grid gap-4 sm:grid-cols-2">
          <div><dt className="text-xs font-semibold text-slate-500">Kolam</dt><dd className="mt-1 text-sm font-semibold text-slate-900">{alert.pond.code} · {alert.pond.name}</dd><dd className="text-xs text-slate-500">{alert.pond.fishSpecies ?? "Komoditas belum diisi"}</dd></div>
          <div><dt className="text-xs font-semibold text-slate-500">Waktu kejadian</dt><dd className="mt-1 text-sm text-slate-900">{formatDate(alert.occurredAt)} WIB</dd></div>
          {!isSchedule && <>
            <div><dt className="text-xs font-semibold text-slate-500">Parameter</dt><dd className="mt-1 text-sm text-slate-900">{parameterLabel}</dd></div>
            <div><dt className="text-xs font-semibold text-slate-500">Pembacaan saat kejadian</dt><dd className="mt-1 text-sm font-semibold text-slate-900">{alert.measuredValue?.toString() ?? alert.reading?.value.toString() ?? "Tidak tersedia"} {alert.reading?.unit ?? ""}</dd></div>
            <div><dt className="text-xs font-semibold text-slate-500">Batas minimum saat kejadian</dt><dd className="mt-1 text-sm text-slate-900">{alert.minValueSnapshot?.toString() ?? "Tidak diatur"}</dd></div>
            <div><dt className="text-xs font-semibold text-slate-500">Batas maksimum saat kejadian</dt><dd className="mt-1 text-sm text-slate-900">{alert.maxValueSnapshot?.toString() ?? "Tidak diatur"}</dd></div>
            {alert.reading && <div className="sm:col-span-2"><dt className="text-xs font-semibold text-slate-500">Waktu pembacaan sensor</dt><dd className="mt-1 text-sm text-slate-900">{formatDate(alert.reading.observedAt)} WIB</dd></div>}
          </>}
          {isSchedule && alert.schedule && <>
            <div><dt className="text-xs font-semibold text-slate-500">Kegiatan</dt><dd className="mt-1 text-sm font-semibold text-slate-900">{alert.schedule.title}</dd></div>
            <div><dt className="text-xs font-semibold text-slate-500">Jadwal berikutnya</dt><dd className="mt-1 text-sm text-slate-900">{formatDate(alert.schedule.nextRunAt)} WIB</dd></div>
            <div><dt className="text-xs font-semibold text-slate-500">Pengulangan</dt><dd className="mt-1 text-sm text-slate-900">{alert.schedule.intervalMinutes ? `Setiap ${alert.schedule.intervalMinutes} menit` : "Tidak berulang"}</dd></div>
          </>}
        </dl>

        <div className="mt-6 flex flex-col-reverse gap-2 border-t border-slate-100 pt-5 sm:flex-row sm:justify-between">
          {!notification.isRead ? <form action={markNotificationReadAction}><input type="hidden" name="id" value={notification.id} /><button className="h-10 rounded-lg border border-slate-200 px-4 text-sm font-semibold text-slate-600">Tandai sudah dibaca</button></form> : <span />}
          <div className="flex flex-wrap gap-2">
            {isSchedule && alert.schedule && <Link href={`/schedules/${alert.schedule.id}`} className="inline-flex h-10 items-center rounded-lg border border-blue-200 px-4 text-sm font-semibold text-blue-700">Lihat Jadwal</Link>}
            <Link href={`/operations/new?alertId=${alert.id}`} className="inline-flex h-10 items-center rounded-lg bg-blue-700 px-4 text-sm font-semibold text-white hover:bg-blue-800">Catat Tindak Lanjut</Link>
          </div>
        </div>
      </section>
    </main>
  );
}
