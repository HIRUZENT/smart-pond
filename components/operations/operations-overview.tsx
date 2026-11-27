"use client";

import Link from "next/link";
import { Fragment, useMemo, useState } from "react";
import {
  ArrowDownUp,
  ArrowRight,
  ChevronLeft,
  ChevronRight,
  ClipboardList,
  Download,
  Eye,
  Search,
  UserRound,
  X,
} from "lucide-react";
import { FilterSelect } from "@/components/ui/filter-select";

export type ActivityType =
  | "FEEDING"
  | "WATER_CHANGE"
  | "WATER_ADDITION"
  | "AERATOR"
  | "CLEANING"
  | "FOLLOW_UP"
  | "OTHER";

export type FollowUpStatus = "PENDING" | "IN_PROGRESS" | "COMPLETED";

export type OperationRow = {
  id: string;
  pond: {
    id: string;
    code: string;
    name: string;
    fishSpecies: string | null;
  };
  type: ActivityType;
  activityAt: string;
  description: string;
  instruction: string | null;
  status: FollowUpStatus | null;
  result: string | null;
  recordState: "DRAFT" | "SUBMITTED";
  assignedTo: { id: string; name: string } | null;
  performedBy: { id: string; name: string } | null;
  recordedBy: { id: string; name: string };
  performedAt: string | null;
  alert: {
    id: string;
    trigger: "WATER_QUALITY" | "SCHEDULE";
    parameter: "PH" | "TEMPERATURE" | "TDS" | "DO" | null;
    measuredValue: number | null;
    minValueSnapshot: number | null;
    maxValueSnapshot: number | null;
    message: string;
    occurredAt: string;
    reading: { parameter: string; value: number; unit: string; observedAt: string } | null;
    schedule: { title: string; nextRunAt: string; intervalMinutes: number | null } | null;
  } | null;
  expenses: { id: string; category: string; amount: number; occurredAt: string; description: string | null }[];
  expenseTotal: number;
  inventoryMovements: { id: string; type: "IN" | "OUT"; source: "MANUAL" | "FEEDER"; quantity: number; unitSnapshot: string; receiptName: string | null; itemName: string }[];
  createdAt: string;
  updatedAt: string;
};

type PondOption = { id: string; code: string; name: string; isActive: boolean };
type Props = { activities: OperationRow[]; ponds: PondOption[]; canCreateActivity: boolean };

const activityLabels: Record<ActivityType, string> = {
  FEEDING: "Pemberian Pakan",
  WATER_CHANGE: "Ganti Air",
  WATER_ADDITION: "Penambahan Air",
  AERATOR: "Penggunaan Aerator",
  CLEANING: "Pembersihan Kolam",
  FOLLOW_UP: "Tindak Lanjut",
  OTHER: "Aktivitas Lainnya",
};

const statusLabels: Record<FollowUpStatus, string> = {
  PENDING: "ToDo",
  IN_PROGRESS: "Sedang Ditangani",
  COMPLETED: "Selesai",
};

function formatDate(value: string) {
  return new Intl.DateTimeFormat("id-ID", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    timeZone: "Asia/Jakarta",
  }).format(new Date(value));
}

function formatTime(value: string | null) {
  if (!value) return "-";
  return `${new Intl.DateTimeFormat("id-ID", {
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "Asia/Jakarta",
  }).format(new Date(value))} WIB`;
}

function formatCurrency(value: number) {
  return new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "IDR",
    maximumFractionDigits: 0,
  }).format(value);
}

function operatorFor(activity: OperationRow) {
  return activity.performedBy ?? activity.assignedTo;
}

function StatusBadge({ activity }: { activity: OperationRow }) {
  if (activity.recordState === "DRAFT") {
    return <span className="rounded-full border border-amber-200 bg-amber-50 px-2.5 py-1 text-[11px] font-semibold text-amber-700">Draf</span>;
  }
  if (!activity.status) {
    return <span className="rounded-full border border-slate-200 bg-slate-50 px-2.5 py-1 text-[11px] font-semibold text-slate-600">Tercatat</span>;
  }
  const styles: Record<FollowUpStatus, string> = {
    PENDING: "border-slate-200 bg-slate-100 text-slate-600",
    IN_PROGRESS: "border-amber-200 bg-amber-50 text-amber-700",
    COMPLETED: "border-green-200 bg-green-50 text-green-700",
  };
  return <span className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-semibold ${styles[activity.status]}`}>
    <span className="h-1.5 w-1.5 rounded-full bg-current" />{statusLabels[activity.status]}
  </span>;
}

function ReminderCell({ activity }: { activity: OperationRow }) {
  const alert = activity.alert;
  if (!alert) return <span className="text-xs text-slate-400">-</span>;
  if (alert.trigger === "SCHEDULE") {
    const interval = alert.schedule?.intervalMinutes;
    let cadence = "";
    if (interval && interval >= 1440) cadence = `Setiap ${interval / 1440} hari`;
    else if (interval) cadence = `Setiap ${interval} menit`;
    return <div className="min-w-[150px]">
      <p className="text-xs font-medium text-slate-800">{alert.schedule?.title ?? alert.message}</p>
      {cadence && <p className="mt-1 text-[10px] text-slate-500">{cadence}</p>}
    </div>;
  }
  const parameter = alert.parameter === "PH" ? "pH" : alert.parameter === "TEMPERATURE" ? "Suhu" : alert.parameter ?? "Kualitas Air";
  const measured = alert.measuredValue ?? alert.reading?.value;
  const unit = alert.reading?.unit ?? "";
  return <div className="min-w-[150px]">
    <p className="text-xs font-medium text-slate-800">{alert.message}</p>
    {measured !== null && measured !== undefined && <span className="mt-1 inline-flex rounded border border-red-200 bg-red-50 px-2 py-0.5 text-[10px] font-medium text-red-700">{parameter} {measured} {unit}</span>}
  </div>;
}

function DetailPanel({ activity }: { activity: OperationRow }) {
  const operator = operatorFor(activity);
  return <div className="grid gap-5 rounded-lg bg-slate-50 p-4 md:grid-cols-2">
    <div className="space-y-3">
      <div><p className="text-[11px] font-bold uppercase tracking-wide text-slate-500">Nama Aktivitas</p><p className="mt-1 whitespace-pre-wrap text-sm text-slate-800">{activity.description || "-"}</p></div>
      {activity.instruction && <div><p className="text-[11px] font-bold uppercase tracking-wide text-slate-500">Arahan / Instruksi SOP</p><p className="mt-1 whitespace-pre-wrap text-sm text-slate-800">{activity.instruction}</p></div>}
      {activity.result && <div><p className="text-[11px] font-bold uppercase tracking-wide text-slate-500">Hasil Pelaksanaan</p><p className="mt-1 whitespace-pre-wrap text-sm text-slate-800">{activity.result}</p></div>}
      {activity.alert && <div className="rounded-lg border border-amber-200 bg-amber-50 p-3">
        <p className="text-[11px] font-bold uppercase tracking-wide text-amber-800">Konteks Pengingat</p>
        <p className="mt-1 text-sm text-amber-900">{activity.alert.message}</p>
        <p className="mt-1 text-[11px] text-amber-800">Waktu kejadian: {formatDate(activity.alert.occurredAt)} · {formatTime(activity.alert.occurredAt)}</p>
        {activity.alert.reading && <p className="mt-1 text-xs text-amber-900">Pembacaan: {activity.alert.reading.parameter} {activity.alert.reading.value} {activity.alert.reading.unit}</p>}
        {activity.alert.minValueSnapshot !== null && <p className="mt-1 text-xs text-amber-900">Batas minimum: {activity.alert.minValueSnapshot}</p>}
        {activity.alert.maxValueSnapshot !== null && <p className="mt-1 text-xs text-amber-900">Batas maksimum: {activity.alert.maxValueSnapshot}</p>}
        {activity.alert.schedule && <p className="mt-1 text-xs text-amber-900">Jadwal: {activity.alert.schedule.title}</p>}
      </div>}
    </div>
    <div className="space-y-3">
      <div><p className="text-[11px] font-bold uppercase tracking-wide text-slate-500">Informasi Pelaksana</p>
        <div className="mt-2 space-y-1.5 text-xs text-slate-700">
          <p>Pengelola: <strong>{operator?.name ?? "Belum ada Pengelola"}</strong></p>
          <p>Dicatat oleh: <strong>{activity.recordedBy.name}</strong></p>
          <p>Mulai: <strong>{formatDate(activity.activityAt)} · {formatTime(activity.activityAt)}</strong></p>
          <p>Selesai: <strong>{activity.performedAt ? `${formatDate(activity.performedAt)} · ${formatTime(activity.performedAt)}` : "Belum selesai"}</strong></p>
        </div>
      </div>
      <div><p className="text-[11px] font-bold uppercase tracking-wide text-slate-500">Pengeluaran</p>
        {activity.expenses.length === 0 ? <p className="mt-1 text-xs text-slate-400">Belum ada pengeluaran tercatat.</p> : <div className="mt-2 space-y-2">
          {activity.expenses.map((expense) => <div key={expense.id} className="flex justify-between gap-3 rounded-md border border-slate-200 bg-white p-2.5 text-xs"><span>{expense.category}</span><strong>{formatCurrency(expense.amount)}</strong></div>)}
          <p className="text-right text-xs font-bold text-blue-700">Total: {formatCurrency(activity.expenseTotal)}</p>
        </div>}
      </div>
      <div><p className="text-[11px] font-bold uppercase tracking-wide text-slate-500">Mutasi Barang Operasional</p>
        {activity.inventoryMovements.length === 0 ? <p className="mt-1 text-xs text-slate-400">Tidak ada barang masuk atau keluar.</p> : <div className="mt-2 space-y-2">
          {activity.inventoryMovements.map((movement) => <div key={movement.id} className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-slate-200 bg-white p-2.5 text-xs"><span>{movement.itemName} <span className="text-[10px] text-slate-400">({movement.source === "FEEDER" ? "Otomatis / Feeder" : "Manual"})</span></span><span className={movement.type === "IN" ? "font-semibold text-emerald-700" : "font-semibold text-red-600"}>{movement.type === "IN" ? "+" : "-"}{movement.quantity} {movement.unitSnapshot}</span>{movement.receiptName && <a href={`/api/inventory-movements/${movement.id}/receipt`} className="text-[11px] font-semibold text-blue-600 hover:underline">Lihat bukti: {movement.receiptName}</a>}</div>)}
        </div>}
      </div>
    </div>
    {activity.type === "FOLLOW_UP" && activity.recordState === "SUBMITTED" && (
      <div className="md:col-span-2 flex justify-end border-t border-slate-200 pt-3">
        <Link href={`/operations/${activity.id}/edit`} className="inline-flex h-9 items-center rounded-lg border border-blue-200 bg-white px-3 text-xs font-semibold text-blue-700 hover:bg-blue-50">
          Perbarui Tindak Lanjut
        </Link>
      </div>
    )}
  </div>;
}

export function OperationsOverview({ activities, ponds, canCreateActivity }: Props) {
  const [search, setSearch] = useState("");
  const [pondFilter, setPondFilter] = useState("ALL");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [managerFilter, setStaffFilter] = useState("ALL");
  const [fromDate, setFromDate] = useState("");
  const [toDate, setToDate] = useState("");
  const [sortNewest, setSortNewest] = useState(true);
  const [currentPage, setCurrentPage] = useState(1);
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const pageSize = 6;

  const managerOptions = useMemo(() => {
    const map = new Map<string, string>();
    for (const item of activities) {
      const person = operatorFor(item);
      if (person) map.set(person.id, person.name);
    }
    const options = [...map.entries()].map(([value, label]) => ({ value, label }));
    if (activities.some((item) => !operatorFor(item))) options.push({ value: "NONE", label: "Belum ada pengelola" });
    return options.sort((a, b) => a.label.localeCompare(b.label, "id"));
  }, [activities]);

  const filtered = useMemo(() => {
    const query = search.trim().toLocaleLowerCase("id-ID");
    const rows = activities.filter((item) => {
      const person = operatorFor(item);
      const matchesSearch = !query || [
        item.pond.name, item.pond.code, item.pond.fishSpecies ?? "",
        item.description, activityLabels[item.type], item.instruction ?? "",
        person?.name ?? "Belum ada pengelola", item.alert?.message ?? "",
      ].join(" ").toLocaleLowerCase("id-ID").includes(query);
      const matchesPond = pondFilter === "ALL" || item.pond.id === pondFilter;
      const matchesStatus = statusFilter === "ALL" || (statusFilter === "NONE" ? item.status === null : item.status === statusFilter);
      const matchesStaff = managerFilter === "ALL" || (managerFilter === "NONE" ? !person : person?.id === managerFilter);
      const wibDate = new Date(new Date(item.activityAt).getTime() + 7 * 60 * 60 * 1000).toISOString().slice(0, 10);
      const matchesFrom = !fromDate || wibDate >= fromDate;
      const matchesTo = !toDate || wibDate <= toDate;
      return matchesSearch && matchesPond && matchesStatus && matchesStaff && matchesFrom && matchesTo;
    });
    rows.sort((a, b) => {
      const diff = new Date(a.activityAt).getTime() - new Date(b.activityAt).getTime();
      return sortNewest ? -diff : diff;
    });
    return rows;
  }, [activities, search, pondFilter, statusFilter, managerFilter, fromDate, toDate, sortNewest]);

  const totalExpense = filtered.reduce((sum, item) => sum + item.expenseTotal, 0);
  const pendingFollowUps = filtered.filter((item) => item.type === "FOLLOW_UP" && (item.status === "PENDING" || item.status === "IN_PROGRESS")).length;
  const completedFollowUps = filtered.filter((item) => item.type === "FOLLOW_UP" && item.status === "COMPLETED").length;
  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const page = Math.min(currentPage, totalPages);
  const start = (page - 1) * pageSize;
  const visible = filtered.slice(start, start + pageSize);
  const first = filtered.length ? start + 1 : 0;
  const last = Math.min(start + pageSize, filtered.length);

  function exportCsv() {
    const headers = ["Kolam", "Kode Kolam", "Aktivitas", "Waktu", "Pengingat", "Pengelola", "Status"];
    const rows = filtered.map((item) => {
      const person = operatorFor(item);
      return [item.pond.name, item.pond.code, item.description, new Date(item.activityAt).toLocaleString("id-ID", { timeZone: "Asia/Jakarta" }), item.alert?.message ?? item.alert?.schedule?.title ?? "-", person?.name ?? "Belum ada pengelola", item.status ? statusLabels[item.status] : "Tercatat"];
    });
    const quote = (value: unknown) => `"${String(value ?? "").replace(/"/g, '""')}"`;
    const csv = [headers, ...rows].map((row) => row.map(quote).join(",")).join("\r\n");
    const blob = new Blob(["\uFEFF" + csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = `SMART-POND-Aktivitas-${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
    URL.revokeObjectURL(url);
  }

  return <div className="mx-auto w-full max-w-[1500px] space-y-4">
    <section className="flex flex-col justify-between gap-4 rounded-xl border border-[#dce5f3] bg-white px-5 py-5 shadow-sm sm:flex-row sm:items-center">
      <div>
        <h1 className="text-xl font-bold text-slate-900">Pencatatan Operasional Kolam</h1>
        <p className="mt-1 text-sm text-slate-500">Daftar aktivitas operasional tambak dan tindak lanjut lapangan.</p>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <button type="button" onClick={exportCsv} disabled={!filtered.length} className="inline-flex h-10 items-center gap-2 rounded-lg border border-slate-200 px-3.5 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-40"><Download size={15} />Ekspor Log</button>
        {canCreateActivity && <Link href="/operations/new" className="inline-flex h-10 items-center gap-2 rounded-lg bg-[#0754CC] px-4 text-sm font-semibold text-white shadow-sm hover:bg-blue-700"><span className="text-lg leading-none">+</span>Buat Aktivitas</Link>}
      </div>
    </section>

    <section className="rounded-xl border border-[#dce5f3] bg-white p-4 shadow-sm">
      <div className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-[minmax(220px,1.5fr)_repeat(3,minmax(135px,1fr))_repeat(2,minmax(130px,1fr))_auto]">
        <div className="relative">
          <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
          <input value={search} onChange={(event) => { setSearch(event.target.value); setCurrentPage(1); }} placeholder="Cari aktivitas, catatan, atau ID..." className="h-10 w-full rounded-lg border border-slate-200 bg-white pl-9 pr-3 text-sm text-slate-700 outline-none placeholder:text-slate-400 focus:border-blue-500 focus:ring-2 focus:ring-blue-100" />
        </div>
        <FilterSelect value={pondFilter} onChange={(value) => { setPondFilter(value); setCurrentPage(1); }} placeholder="Semua Kolam" options={[{ value: "ALL", label: "Semua Kolam" }, ...ponds.map((pond) => ({ value: pond.id, label: `${pond.name}${pond.isActive ? "" : " (Nonaktif)"}` }))]} />
        <FilterSelect value={statusFilter} onChange={(value) => { setStatusFilter(value); setCurrentPage(1); }} placeholder="Semua Status" options={[{ value: "ALL", label: "Semua Status" }, { value: "PENDING", label: "ToDo" }, { value: "IN_PROGRESS", label: "Sedang Ditangani" }, { value: "COMPLETED", label: "Selesai" }, { value: "NONE", label: "Tanpa Status" }]} />
        <FilterSelect value={managerFilter} onChange={(value) => { setStaffFilter(value); setCurrentPage(1); }} placeholder="Semua Pengelola" options={[{ value: "ALL", label: "Semua Pengelola" }, ...managerOptions]} />
        <label className="text-[10px] font-semibold text-slate-500">Dari tanggal<input type="date" value={fromDate} onChange={(event) => { setFromDate(event.target.value); setCurrentPage(1); }} className="mt-1 h-10 w-full rounded-lg border border-slate-200 bg-white px-2 text-xs text-slate-700" /></label>
        <label className="text-[10px] font-semibold text-slate-500">Sampai tanggal<input type="date" value={toDate} onChange={(event) => { setToDate(event.target.value); setCurrentPage(1); }} className="mt-1 h-10 w-full rounded-lg border border-slate-200 bg-white px-2 text-xs text-slate-700" /></label>
        <button type="button" onClick={() => setSortNewest((value) => !value)} title={sortNewest ? "Urutkan terlama" : "Urutkan terbaru"} className="inline-flex h-10 items-center justify-center gap-2 rounded-lg border border-slate-200 px-3 text-xs font-medium text-slate-600 hover:bg-slate-50"><ArrowDownUp size={15} />Urutkan</button>
      </div>
      {(search || pondFilter !== "ALL" || statusFilter !== "ALL" || managerFilter !== "ALL" || fromDate || toDate) && <button type="button" onClick={() => { setSearch(""); setPondFilter("ALL"); setStatusFilter("ALL"); setStaffFilter("ALL"); setFromDate(""); setToDate(""); setCurrentPage(1); }} className="mt-3 inline-flex items-center gap-1 text-xs font-semibold text-blue-600 hover:text-blue-800"><X size={13} />Reset filter</button>}
    </section>

    <section className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
      <div className="rounded-xl border border-slate-200 bg-white p-4"><p className="text-xs text-slate-500">Aktivitas pada cakupan</p><p className="mt-1 text-2xl font-bold text-slate-900">{filtered.length}</p></div>
      <div className="rounded-xl border border-slate-200 bg-white p-4"><p className="text-xs text-slate-500">Tindak lanjut belum selesai</p><p className="mt-1 text-2xl font-bold text-amber-700">{pendingFollowUps}</p></div>
      <div className="rounded-xl border border-slate-200 bg-white p-4"><p className="text-xs text-slate-500">Tindak lanjut selesai</p><p className="mt-1 text-2xl font-bold text-emerald-700">{completedFollowUps}</p></div>
      <div className="rounded-xl border border-slate-200 bg-white p-4"><p className="text-xs text-slate-500">Total pengeluaran pada cakupan</p><p className="mt-1 text-lg font-bold text-slate-900">{formatCurrency(totalExpense)}</p></div>
    </section>

    <section className="overflow-hidden rounded-xl border border-[#dce5f3] bg-white shadow-sm">
      <div className="overflow-x-auto">
        <table className="w-full min-w-[1050px] border-collapse text-left">
          <thead className="bg-[#edf4ff] text-[10px] font-bold uppercase tracking-wide text-slate-500">
            <tr>
              <th className="border-r border-blue-100 px-4 py-3">Kolam</th>
              <th className="border-r border-blue-100 px-4 py-3">Aktivitas</th>
              <th className="border-r border-blue-100 px-4 py-3 text-center">Waktu</th>
              <th className="border-r border-blue-100 px-4 py-3">Pengingat</th>
              <th className="border-r border-blue-100 px-4 py-3">Pengelola</th>
              <th className="border-r border-blue-100 px-4 py-3 text-center">Status</th>
              <th className="px-4 py-3 text-center">Aksi</th>
            </tr>
          </thead>
          <tbody>
            {visible.length === 0 ? <tr><td colSpan={7} className="px-6 py-16 text-center"><ClipboardList className="mx-auto text-slate-300" size={32} /><p className="mt-3 text-sm font-semibold text-slate-700">Belum ada aktivitas operasional</p><p className="mt-1 text-xs text-slate-500">Ubah filter atau buat aktivitas baru.</p></td></tr> : visible.map((activity) => {
              const person = operatorFor(activity);
              const expanded = expandedId === activity.id;
              return <Fragment key={activity.id}>
                <tr className="border-b border-slate-100 hover:bg-[#fafcff]">
                  <td className="border-r border-slate-100 px-4 py-4 align-middle"><p className="text-xs font-bold text-slate-800">{activity.pond.name}</p><p className="mt-1 text-[11px] text-slate-500">({activity.pond.fishSpecies ?? "Komoditas belum diisi"})</p><p className="mt-1 font-mono text-[10px] text-slate-400">{activity.pond.code}</p></td>
                  <td className="border-r border-slate-100 px-4 py-4 align-middle"><p className="max-w-[230px] text-xs font-medium leading-5 text-slate-800">{activity.description}</p><p className="mt-1 text-[10px] text-slate-500">{activityLabels[activity.type]}</p></td>
                  <td className="border-r border-slate-100 px-4 py-4 text-center align-middle"><p className="text-xs font-medium text-slate-800">{formatTime(activity.activityAt)}</p><p className="mt-1 text-[10px] text-slate-500">{formatDate(activity.activityAt)}</p></td>
                  <td className="border-r border-slate-100 px-4 py-4 align-middle"><ReminderCell activity={activity} /></td>
                  <td className="border-r border-slate-100 px-4 py-4 align-middle"><div className="flex items-center gap-2"><UserRound size={14} className="shrink-0 text-slate-400" /><span className={`text-xs ${person ? "text-slate-800" : "font-medium text-slate-400"}`}>{person?.name ?? "Belum ada pengelola"}</span></div></td>
                  <td className="border-r border-slate-100 px-3 py-4 text-center align-middle"><StatusBadge activity={activity} /></td>
                  <td className="px-3 py-4 text-center align-middle"><button type="button" onClick={() => setExpandedId(expanded ? null : activity.id)} className="inline-flex items-center gap-1 whitespace-nowrap text-xs font-semibold text-blue-600 hover:text-blue-800">Lihat Detail <ArrowRight size={14} className={`transition-transform ${expanded ? "rotate-90" : ""}`} /></button></td>
                </tr>
                {expanded && <tr className="border-b border-slate-100"><td colSpan={7} className="p-3"><DetailPanel activity={activity} /></td></tr>}
              </Fragment>;
            })}
          </tbody>
        </table>
      </div>
      <div className="flex flex-col justify-between gap-3 border-t border-slate-100 px-4 py-3 sm:flex-row sm:items-center">
        <p className="text-[11px] text-slate-500">Menampilkan {first} sampai {last} dari {filtered.length} data aktivitas operasional</p>
        <div className="flex items-center justify-end gap-1.5">
          <button type="button" disabled={page <= 1} onClick={() => setCurrentPage(page - 1)} className="inline-flex h-8 items-center gap-1 rounded-lg border border-slate-200 px-2.5 text-[11px] text-slate-600 hover:bg-slate-50 disabled:opacity-40"><ChevronLeft size={13} />Sebelumnya</button>
          {Array.from({ length: totalPages }, (_, index) => index + 1).map((number) => <button key={number} type="button" onClick={() => setCurrentPage(number)} className={`h-8 min-w-8 rounded-lg border px-2 text-xs ${page === number ? "border-blue-600 bg-blue-600 text-white" : "border-slate-200 text-slate-700 hover:bg-slate-50"}`}>{number}</button>)}
          <button type="button" disabled={page >= totalPages} onClick={() => setCurrentPage(page + 1)} className="inline-flex h-8 items-center gap-1 rounded-lg border border-slate-200 px-2.5 text-[11px] text-slate-600 hover:bg-slate-50 disabled:opacity-40">Selanjutnya<ChevronRight size={13} /></button>
        </div>
      </div>
    </section>
  </div>;
}
