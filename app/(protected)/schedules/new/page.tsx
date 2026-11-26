import type { ReactNode } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { requireRole } from "@/src/lib/auth";
import { prisma } from "@/src/lib/prisma";
import { createScheduleAction } from "../actions";

type Props = { searchParams: Promise<{ error?: string }> };

export default async function NewSchedulePage({ searchParams }: Props) {
  const user = await requireRole("MANAGER");
  const params = await searchParams;

  const ponds = await prisma.pond.findMany({
    where: { isActive: true, members: { some: { userId: user.id } } },
    select: { id: true, code: true, name: true },
    orderBy: { name: "asc" },
  });

  if (ponds.length === 0) redirect("/schedules");

  const now = new Date();
  const local = new Date(now.getTime() + 7 * 60 * 60 * 1000).toISOString().slice(0, 16);

  return (
    <main className="mx-auto w-full max-w-3xl space-y-5">
      <Link href="/schedules" className="text-sm font-medium text-slate-500 hover:text-blue-700">← Kembali ke jadwal</Link>
      <section className="rounded-2xl border border-slate-200 bg-white p-6">
        <p className="text-sm font-semibold text-blue-600">FR-2 · Pengaturan jadwal</p>
        <h1 className="mt-1 text-2xl font-bold text-slate-900">Buat Jadwal Pemeliharaan</h1>
        <p className="mt-1 text-sm text-slate-500">Tentukan kolam, kegiatan, dan waktu pengingat.</p>
        {params.error && <p role="alert" className="mt-4 rounded-lg bg-red-50 p-3 text-sm text-red-700">{params.error}</p>}
        <form action={createScheduleAction} className="mt-6 space-y-5">
          <Field label="Kolam">
            <select name="pondId" required className={inputClass}>
              {ponds.map((pond) => <option key={pond.id} value={pond.id}>{pond.code} — {pond.name}</option>)}
            </select>
          </Field>
          <Field label="Nama kegiatan">
            <input name="title" required minLength={3} maxLength={191} placeholder="Contoh: Pemeriksaan kualitas air" className={inputClass} />
          </Field>
          <Field label="Tanggal dan waktu berikutnya (WIB)">
            <input type="datetime-local" name="nextRunAt" required defaultValue={local} className={inputClass} />
          </Field>
          <Field label="Pengulangan (menit, opsional)">
            <input type="number" name="intervalMinutes" min="1" max="525600" placeholder="Kosongkan jika tidak berulang" className={inputClass} />
            <p className="mt-1 text-xs text-slate-400">Contoh: 1440 untuk setiap 24 jam. Jadwal tidak berulang jika dikosongkan.</p>
          </Field>
          <div className="flex justify-end gap-3 border-t border-slate-100 pt-5">
            <Link href="/schedules" className="rounded-lg border border-slate-200 px-4 py-2.5 text-sm font-semibold text-slate-600">Batal</Link>
            <button className="rounded-lg bg-blue-700 px-5 py-2.5 text-sm font-semibold text-white hover:bg-blue-800">Simpan Jadwal</button>
          </div>
        </form>
      </section>
    </main>
  );
}

const inputClass = "mt-1.5 h-11 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm text-slate-700 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100";
function Field({ label, children }: { label: string; children: ReactNode }) {
  return <label className="block text-sm font-semibold text-slate-700">{label}{children}</label>;
}
