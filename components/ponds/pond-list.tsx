"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { ArrowRight, Plus, Search, SlidersHorizontal } from "lucide-react";

type PondRow = {
  id: string;
  code: string;
  name: string;
  type: string;
  fishSpecies: string | null;
  isActive: boolean;
  isDraft: boolean;
  activeDeviceCount: number;
};

const PAGE_SIZE = 6;

function statusOf(pond: PondRow) {
  if (pond.isDraft) return "DRAFT";
  return pond.isActive ? "ACTIVE" : "INACTIVE";
}

function statusLabel(status: string) {
  if (status === "DRAFT") return "Draf";
  if (status === "ACTIVE") return "Aktif";
  return "Tidak Aktif";
}

export function PondList({ ponds }: { ponds: PondRow[] }) {
  const [search, setSearch] = useState("");
  const [type, setType] = useState("ALL");
  const [status, setStatus] = useState("ALL");
  const [page, setPage] = useState(1);

  const filtered = useMemo(() => {
    const term = search.trim().toLocaleLowerCase("id-ID");
    return ponds.filter((pond) => {
      const matchesSearch = !term || [pond.name, pond.code, pond.fishSpecies ?? ""]
        .some((value) => value.toLocaleLowerCase("id-ID").includes(term));
      const matchesType = type === "ALL" || pond.type === type;
      const matchesStatus = status === "ALL" || statusOf(pond) === status;
      return matchesSearch && matchesType && matchesStatus;
    });
  }, [ponds, search, type, status]);

  const pageCount = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const currentPage = Math.min(page, pageCount);
  const visible = filtered.slice((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE);

  function changeFilter(setter: (value: string) => void, value: string) {
    setter(value);
    setPage(1);
  }

  return (
    <main className="w-full space-y-5 text-slate-900">
      <section className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-slate-200 bg-white px-5 py-5">
        <h1 className="text-xl font-bold tracking-tight">Daftar Kolam</h1>
        <Link href="/ponds/new" className="inline-flex h-10 items-center gap-2 rounded-lg bg-blue-700 px-4 text-sm font-semibold text-white shadow-sm transition hover:bg-blue-800">
          <Plus size={16} /> Tambah Kolam
        </Link>
      </section>

      <section className="rounded-xl border border-slate-200 bg-white p-3">
        <div className="grid grid-cols-1 gap-2 md:grid-cols-[minmax(240px,1fr)_180px_180px]">
          <label className="relative block">
            <Search size={16} className="pointer-events-none absolute left-3 top-3 text-slate-400" />
            <input value={search} onChange={(event) => changeFilter(setSearch, event.target.value)} placeholder="Cari nama kolam, komoditas, atau kode..." className="h-10 w-full rounded-lg border border-slate-300 bg-white pl-9 pr-3 text-sm text-slate-900 outline-none placeholder:text-slate-500 focus:border-blue-500 focus:ring-2 focus:ring-blue-100" />
          </label>
          <label className="relative">
            <span className="sr-only">Filter jenis kolam</span>
            <SlidersHorizontal size={14} className="pointer-events-none absolute left-3 top-3 text-slate-500" />
            <select value={type} onChange={(event) => changeFilter(setType, event.target.value)} className="h-10 w-full rounded-lg border border-slate-300 bg-white pl-9 pr-3 text-sm text-slate-800 outline-none focus:border-blue-500">
              <option value="ALL">Semua Kolam</option>
              <option value="PARIT_SEKAT">Parit Sekat</option>
              <option value="TABUNG">Tabung</option>
            </select>
          </label>
          <label>
            <span className="sr-only">Filter status</span>
            <select value={status} onChange={(event) => changeFilter(setStatus, event.target.value)} className="h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-800 outline-none focus:border-blue-500">
              <option value="ALL">Semua Status</option>
              <option value="ACTIVE">Aktif</option>
              <option value="INACTIVE">Tidak Aktif</option>
              <option value="DRAFT">Draf</option>
            </select>
          </label>
        </div>
      </section>

      <section className="overflow-hidden rounded-xl border border-slate-200 bg-white">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[760px] border-collapse text-left">
            <thead className="bg-[#edf4ff] text-[11px] font-semibold uppercase tracking-wide text-slate-600">
              <tr>
                <th className="border-r border-slate-200 px-5 py-4">↕ &nbsp; Kolam</th>
                <th className="border-r border-slate-200 px-5 py-4 text-center">↕ &nbsp; Jumlah Perangkat Aktif</th>
                <th className="border-r border-slate-200 px-5 py-4 text-center">↕ &nbsp; Status</th>
                <th className="px-5 py-4 text-center">↕ &nbsp; Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-sm">
              {visible.length === 0 ? (
                <tr><td colSpan={4} className="px-5 py-12 text-center text-sm text-slate-500">Tidak ada kolam yang cocok dengan pencarian atau filter.</td></tr>
              ) : visible.map((pond) => {
                const status = statusOf(pond);
                return (
                  <tr key={pond.id} className="transition hover:bg-blue-50/40">
                    <td className="border-r border-slate-100 px-5 py-5">
                      <div className="font-semibold text-slate-800">{pond.name}</div>
                      <div className="mt-0.5 text-xs text-slate-600">({pond.fishSpecies || "Komoditas belum diisi"})</div>
                      <div className="mt-1 text-[10px] text-slate-400">{pond.code}</div>
                    </td>
                    <td className="border-r border-slate-100 px-5 py-5 text-center font-semibold tabular-nums text-slate-800">{pond.activeDeviceCount}</td>
                    <td className="border-r border-slate-100 px-5 py-5 text-center">
                      <span className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-semibold ${status === "ACTIVE" ? "border-green-200 bg-green-50 text-green-700" : status === "DRAFT" ? "border-amber-200 bg-amber-50 text-amber-700" : "border-slate-200 bg-slate-100 text-slate-600"}`}>
                        <span className={`h-1.5 w-1.5 rounded-full ${status === "ACTIVE" ? "bg-green-500" : status === "DRAFT" ? "bg-amber-500" : "bg-slate-400"}`} />
                        {statusLabel(status)}
                      </span>
                    </td>
                    <td className="px-5 py-5 text-center">
                      <Link href={`/ponds/${pond.id}`} className="inline-flex items-center gap-2 font-semibold text-blue-600 hover:text-blue-800">
                        Lihat Detail <ArrowRight size={16} />
                      </Link>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 px-5 py-4 text-[11px] text-slate-500">
          <p>Menampilkan {filtered.length === 0 ? 0 : (currentPage - 1) * PAGE_SIZE + 1} sampai {Math.min(currentPage * PAGE_SIZE, filtered.length)} dari {filtered.length} kolam</p>
          <div className="flex items-center gap-2">
            <button type="button" disabled={currentPage === 1} onClick={() => setPage((value) => Math.max(1, value - 1))} className="rounded-lg border border-slate-200 px-3 py-2 disabled:cursor-not-allowed disabled:opacity-40">Sebelumnya</button>
            {Array.from({ length: pageCount }, (_, index) => index + 1).map((number) => (
              <button key={number} type="button" onClick={() => setPage(number)} className={`h-8 min-w-8 rounded-lg border px-2 text-xs font-semibold ${currentPage === number ? "border-blue-700 bg-blue-700 text-white" : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50"}`}>{number}</button>
            ))}
            <button type="button" disabled={currentPage === pageCount} onClick={() => setPage((value) => Math.min(pageCount, value + 1))} className="rounded-lg border border-slate-200 px-3 py-2 disabled:cursor-not-allowed disabled:opacity-40">Selanjutnya</button>
          </div>
        </div>
      </section>
    </main>
  );
}
