import type { ReactNode } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { requireRole } from "@/src/lib/auth";
import { prisma } from "@/src/lib/prisma";
import { deleteScheduleAction, toggleScheduleAction, updateScheduleAction } from "../actions";

type Props = {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ error?: string; saved?: string }>;
};

function toWibInput(value: Date) {
  return new Date(value.getTime() + 7 * 60 * 60 * 1000).toISOString().slice(0, 16);
}

export default async function ScheduleDetailPage({ params, searchParams }: Props) {
  await requireRole("PENGELOLA");
  const { id } = await params;
  const query = await searchParams;

  const schedule = await prisma.maintenanceSchedule.findUnique({
    where: { id },
    include: { pond: { select: { id: true, code: true, name: true, isActive: true } } },
  });
  if (!schedule) notFound();

  const ponds = await prisma.pond.findMany({
    where: { isActive: true },
    select: { id: true, code: true, name: true },
    orderBy: { name: "asc" },
  });

  return (
    <main className="mx-auto w-full max-w-3xl space-y-5">
      <Link href="/schedules" className="text-sm font-medium text-slate-500 hover:text-blue-700">← Kembali ke jadwal</Link>
      <section className="rounded-2xl border border-slate-200 bg-white p-6">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div><p className="text-sm font-semibold text-blue-600">{schedule.pond.code} · {schedule.pond.name}</p><h1 className="mt-1 text-2xl font-bold text-slate-900">Detail Jadwal</h1></div>
          <span className={`rounded-full px-3 py-1 text-xs font-semibold ${schedule.isEnabled ? "bg-green-50 text-green-700" : "bg-slate-100 text-slate-600"}`}>{schedule.isEnabled ? "Aktif" : "Nonaktif"}</span>
        </div>
        {query.error && <p role="alert" className="mt-4 rounded-lg bg-red-50 p-3 text-sm text-red-700">{query.error}</p>}
        {query.saved && <p role="status" className="mt-4 rounded-lg bg-green-50 p-3 text-sm text-green-700">Jadwal berhasil diperbarui.</p>}
        {!schedule.pond.isActive && <p role="status" className="mt-4 rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-800">Pengaturan ini tidak dapat dijalankan karena kolam sedang nonaktif. Jadwal dan histori tetap disimpan.</p>}
        {schedule.pond.isActive ? <form action={updateScheduleAction} className="mt-6 space-y-5">
          <input type="hidden" name="id" value={schedule.id} />
          <Field label="Kolam"><select name="pondId" defaultValue={schedule.pondId} className={inputClass}>{ponds.map((pond) => <option key={pond.id} value={pond.id}>{pond.code} — {pond.name}</option>)}</select></Field>
          <Field label="Nama kegiatan"><input name="title" required minLength={3} maxLength={191} defaultValue={schedule.title} className={inputClass} /></Field>
          <Field label="Tanggal dan waktu berikutnya (WIB)"><input type="datetime-local" name="nextRunAt" required defaultValue={toWibInput(schedule.nextRunAt)} className={inputClass} /></Field>
          <Field label="Pengulangan (menit, opsional)"><input type="number" name="intervalMinutes" min="1" max="525600" defaultValue={schedule.intervalMinutes ?? ""} className={inputClass} /></Field>
          <button className="rounded-lg bg-blue-700 px-5 py-2.5 text-sm font-semibold text-white hover:bg-blue-800">Simpan Perubahan</button>
        </form> : <div className="mt-6 rounded-lg border border-slate-100 bg-slate-50 p-4 text-sm text-slate-600">Aktifkan kembali kolam melalui menu Kelola Kolam untuk mengedit atau menjalankan pengaturan ini.</div>}
        <div className="mt-6 flex flex-wrap gap-3 border-t border-slate-100 pt-5">
          <form action={toggleScheduleAction}><input type="hidden" name="id" value={schedule.id} /><input type="hidden" name="enabled" value={String(!schedule.isEnabled)} /><button className="rounded-lg border border-slate-200 px-4 py-2.5 text-sm font-semibold text-slate-700">{schedule.isEnabled ? "Nonaktifkan Jadwal" : "Aktifkan Jadwal"}</button></form>
          <form action={deleteScheduleAction}><input type="hidden" name="id" value={schedule.id} /><button className="rounded-lg border border-red-200 px-4 py-2.5 text-sm font-semibold text-red-600">Hapus Jadwal</button></form>
        </div>
      </section>
    </main>
  );
}

const inputClass = "mt-1.5 h-11 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm text-slate-700 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100";
function Field({ label, children }: { label: string; children: ReactNode }) { return <label className="block text-sm font-semibold text-slate-700">{label}{children}</label>; }
