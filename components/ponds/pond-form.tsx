"use client";

import Link from "next/link";
import { useActionState } from "react";
import { useFormStatus } from "react-dom";
import { ArrowLeft, Waves, Fish, Plus, CheckCircle2, AlertCircle } from "lucide-react";
import { createPondAction, type PondAdminState } from "@/app/(protected)/ponds/actions";

const inputClass = "h-11 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900 outline-none placeholder:text-slate-400 focus:border-blue-500 focus:ring-2 focus:ring-blue-100";
const labelClass = "mb-2 block text-sm font-semibold text-slate-800";

function SubmitButton() {
  const { pending } = useFormStatus();
  return <button type="submit" disabled={pending} className="inline-flex h-11 items-center justify-center gap-2 rounded-lg bg-blue-700 px-6 text-sm font-semibold text-white hover:bg-blue-800 disabled:opacity-60"><Plus size={16} />{pending ? "Menyimpan Kolam..." : "Simpan Kolam"}</button>;
}

export function PondForm() {
  const [state, formAction] = useActionState<PondAdminState, FormData>(createPondAction, { error: null, success: null });
  return (
    <section className="mx-auto w-full max-w-[1100px]">
      <form action={formAction} className="space-y-7 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-8">
        <section>
          <div className="mb-5 flex items-center gap-2 border-b border-slate-200 pb-4"><Waves size={20} className="text-blue-600" /><h2 className="text-[15px] font-semibold text-slate-900">1. Identitas Kolam Budidaya</h2></div>
          <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
            <div><label htmlFor="name" className={labelClass}>Nama Kolam <span className="text-red-500">*</span></label><input id="name" name="name" required minLength={2} maxLength={120} placeholder="Contoh: Kolam Sebelah kiri atas" className={inputClass} /><p className="mt-1.5 text-xs text-slate-500">Masukkan nama kolam yang mudah dikenali.</p></div>
            <div><label htmlFor="type" className={labelClass}>Jenis Kolam <span className="text-red-500">*</span></label><select id="type" name="type" required defaultValue="PARIT_SEKAT" className={inputClass}><option value="PARIT_SEKAT">Parit Sekat</option><option value="TABUNG">Tabung</option></select><p className="mt-1.5 text-xs text-slate-500">Pilih jenis konstruksi kolam budidaya.</p></div>
            <div className="md:col-span-2"><label htmlFor="fishSpecies" className={labelClass}><Fish size={15} className="mr-1 inline text-slate-500" />Komoditas / Jenis Ikan</label><input id="fishSpecies" name="fishSpecies" maxLength={100} placeholder="Contoh: Lele, Nila, Gurame" className={inputClass} /><p className="mt-1.5 text-xs text-slate-500">Isi jenis ikan yang dibudidayakan jika tersedia.</p></div>
          </div>
          <div className="mt-4 rounded-lg border border-blue-100 bg-blue-50 px-4 py-3 text-xs text-blue-800"><strong>Kode kolam dibuat otomatis.</strong> Sistem akan membuat identitas unik saat kolam berhasil disimpan. Kode tidak perlu diisi manual.</div>
        </section>
        <section>
          <div className="mb-4 flex items-center gap-2 border-b border-slate-200 pb-4"><CheckCircle2 size={19} className="text-blue-600" /><h2 className="text-[15px] font-semibold text-slate-900">2. Status Kolam</h2></div>
          <div className="flex items-start gap-3 rounded-lg border border-green-200 bg-green-50 p-4"><CheckCircle2 size={19} className="mt-0.5 shrink-0 text-green-600" /><div><p className="text-sm font-semibold text-green-800">Kolam akan didaftarkan sebagai kolam aktif.</p><p className="mt-1 text-xs leading-5 text-green-700">Setelah didaftarkan, kode kolam dibuat otomatis. Admin dapat mengatur perangkat IoT melalui halaman konfigurasi kolam.</p></div></div>
        </section>
        {state.error && <div role="alert" className="flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700"><AlertCircle size={17} className="mt-0.5 shrink-0" />{state.error}</div>}
        {state.success && <div role="status" className="rounded-lg border border-green-200 bg-green-50 p-3 text-sm text-green-700">{state.success} <Link href="/ponds" className="ml-2 font-semibold underline">Lihat daftar kolam</Link></div>}
        <div className="flex flex-col-reverse justify-between gap-3 border-t border-slate-200 pt-5 sm:flex-row sm:items-center"><Link href="/ponds" className="inline-flex h-11 items-center justify-center gap-2 rounded-lg border border-slate-300 px-5 text-sm font-medium text-slate-700 hover:bg-slate-50"><ArrowLeft size={16} /> Batal &amp; Kembali</Link><SubmitButton /></div>
      </form>
    </section>
  );
}
