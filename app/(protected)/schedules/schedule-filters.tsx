"use client";

import type { ChangeEvent } from "react";
import { ChevronDown, Search } from "lucide-react";

type Option = {
  id: string;
  name: string;
};

type Props = {
  q: string;
  pondId: string;
  status: string;
  createdById: string;
  ponds: Option[];
  pengelola: Option[];
};

export function ScheduleFilters({
  q,
  pondId,
  status,
  createdById,
  ponds,
  pengelola,
}: Props) {
  function submitWhenChanged(
    event: ChangeEvent<HTMLSelectElement>,
  ) {
    event.currentTarget.form?.requestSubmit();
  }

  return (
    <form
      action="/schedules"
      method="GET"
      className="grid grid-cols-1 gap-2 sm:grid-cols-[minmax(180px,1fr)_132px_132px_132px] sm:items-center"
    >
      <label className="relative block">
        <span className="sr-only">Cari aktivitas, catatan, atau ID</span>
        <Search
          size={12}
          className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-500"
        />
        <input
          type="search"
          name="q"
          defaultValue={q}
          placeholder="Cari aktivitas, catatan, atau ID..."
          className="h-[34px] w-full rounded-md border border-[#cbd5e1] bg-[#f8fafc] pl-8 pr-3 text-[11px] text-slate-900 outline-none placeholder:text-slate-500 focus:border-blue-500 focus:bg-white focus:ring-2 focus:ring-blue-100"
        />
      </label>

      <label className="relative block">
        <span className="sr-only">Filter kolam</span>
        <select
          name="pondId"
          defaultValue={pondId}
          onChange={submitWhenChanged}
          className="h-[34px] w-full appearance-none rounded-md border border-[#d1d5db] bg-white pl-3 pr-8 text-[11px] text-slate-800 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
        >
          <option value="">Semua Kolam</option>
          {ponds.map((pond) => (
            <option key={pond.id} value={pond.id}>
              {pond.name}
            </option>
          ))}
        </select>
        <ChevronDown
          size={13}
          className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-500"
        />
      </label>

      <label className="relative block">
        <span className="sr-only">Filter status</span>
        <select
          name="status"
          defaultValue={status}
          onChange={submitWhenChanged}
          className="h-[34px] w-full appearance-none rounded-md border border-[#d1d5db] bg-white pl-3 pr-8 text-[11px] text-slate-800 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
        >
          <option value="ALL">Semua Status</option>
          <option value="ACTIVE">Aktif</option>
          <option value="INACTIVE">Nonaktif</option>
        </select>
        <ChevronDown
          size={13}
          className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-500"
        />
      </label>

      <label className="relative block">
        <span className="sr-only">Filter pengelola</span>
        <select
          name="createdById"
          defaultValue={createdById}
          onChange={submitWhenChanged}
          className="h-[34px] w-full appearance-none rounded-md border border-[#d1d5db] bg-white pl-3 pr-8 text-[11px] text-slate-800 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
        >
          <option value="">Semua Petugas</option>
          {pengelola.map((person) => (
            <option key={person.id} value={person.id}>
              {person.name}
            </option>
          ))}
        </select>
        <ChevronDown
          size={13}
          className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-500"
        />
      </label>
    </form>
  );
}
