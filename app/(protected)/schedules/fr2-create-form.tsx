"use client";

import { useState } from "react";
import Link from "next/link";
import { createFr2ScheduleAction } from "./fr2-actions";
import { FR2_OPERATORS, FR2_PARAMETERS, type Fr2Condition, type Fr2ConditionGroup, type Fr2InventoryLine, type Fr2Logic } from "./fr2-types";

type Pond = { id: string; code: string; name: string; fishSpecies: string | null };
type Device = { id: string; externalId: string; deviceType: string; isActive: boolean };
type Item = { id: string; name: string; unit: string };
type User = { id: string; name: string };
const input = "mt-1 h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-700 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100";
const btn = "inline-flex items-center justify-center rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50";
const uid = () => Math.random().toString(36).slice(2) + Date.now().toString(36);
const newCondition = (): Fr2Condition => ({ id: uid(), parameter: "TDS", operator: "GT", value: 50, unit: "mg/L", label: "TDS" });
const newGroup = (): Fr2ConditionGroup => ({ id: uid(), operator: "AND", conditions: [newCondition()] });

export default function Fr2CreateForm({ ponds, devices, items, users }: { ponds: Pond[]; devices: Device[]; items: Item[]; users: User[] }) {
  const [title, setTitle] = useState("");
  const [pondId, setPondId] = useState(ponds[0]?.id ?? "");
  const [mode, setMode] = useState<"SCHEDULE" | "SENSOR" | "STOCK" | "COMBINED">("SENSOR");
  const [nextRunAt, setNextRunAt] = useState("");
  const [intervalMinutes, setIntervalMinutes] = useState("");
  const [groups, setGroups] = useState<Fr2ConditionGroup[]>([newGroup()]);
  const [groupOperator, setGroupOperator] = useState<Fr2Logic>("AND");
  const [instruction, setInstruction] = useState("");
  const [assignedToId, setAssignedToId] = useState("");
  const [iterationCount, setIterationCount] = useState(1);
  const [inventory, setInventory] = useState<Fr2InventoryLine[]>([]);
  const [error, setError] = useState("");

  function patchCondition(groupId: string, conditionId: string, patch: Partial<Fr2Condition>) {
    setGroups((old) => old.map((g) => g.id !== groupId ? g : {
      ...g, conditions: g.conditions.map((c) => {
        if (c.id !== conditionId) return c;
        const next = { ...c, ...patch };
        if (patch.parameter) {
          const meta = FR2_PARAMETERS.find((x) => x.value === patch.parameter)!;
          next.label = meta.label; next.unit = meta.unit;
        }
        return next;
      }),
    }));
  }
  function addInventory() {
    if (!items.length) return;
    setInventory((old) => [...old, { id: uid(), movement: "OUT", itemId: items[0].id, quantity: 1 }]);
  }
  function validate() {
    if (title.trim().length < 3) return "Nama jadwal/pengingat minimal 3 karakter.";
    if (!pondId) return "Pilih kolam sasaran.";
    if ((mode === "SCHEDULE" || mode === "COMBINED") && !nextRunAt) return "Tanggal dan waktu wajib diisi.";
    if (["SENSOR", "STOCK", "COMBINED"].includes(mode) && (!groups.length || groups.some((g) => !g.conditions.length))) return "Setiap grup trigger harus memiliki minimal satu indikator.";
    if (groups.some((g) => g.conditions.some((c) => !Number.isFinite(c.value)))) return "Nilai ambang harus berupa angka.";
    if (inventory.some((x) => !x.itemId || !Number.isFinite(x.quantity) || x.quantity <= 0)) return "Jumlah barang harus lebih dari 0.";
    if (!Number.isInteger(iterationCount) || iterationCount < 1 || iterationCount > 100) return "Jumlah iterasi harus 1 sampai 100.";
    return "";
  }

  return <form action={createFr2ScheduleAction} onSubmit={(e) => { const message = validate(); if (message) { e.preventDefault(); setError(message); } }} className="space-y-6">
    <input type="hidden" name="conditionGroups" value={JSON.stringify(groups)} />
    <input type="hidden" name="inventoryPlan" value={JSON.stringify(inventory)} />
    <input type="hidden" name="groupOperator" value={groupOperator} />
    <input type="hidden" name="scheduleMode" value={mode} />
    <input type="hidden" name="assignedToId" value={assignedToId} />
    <input type="hidden" name="iterationCount" value={String(iterationCount)} />
    <input type="hidden" name="instruction" value={instruction} />
    <div><label className="text-sm font-semibold">Nama Jadwal / Pengingat <b className="text-red-500">*</b><input name="title" value={title} onChange={(e) => setTitle(e.target.value)} maxLength={191} required className={input} placeholder="Contoh: Penggantian Air Darurat TDS Kolam 1" /></label></div>
    <section className="space-y-3">
      <h2 className="font-semibold"><span className="mr-2 inline-flex h-6 w-6 items-center justify-center rounded-full bg-blue-100 text-xs text-blue-700">1</span>Pilih Kolam Sasaran</h2>
      <label className="block max-w-xs text-sm font-semibold">Kolam <b className="text-red-500">*</b><select name="pondId" value={pondId} onChange={(e) => setPondId(e.target.value)} className={input}>{ponds.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}</select></label>
      <p className="text-xs text-slate-500">Komoditas: {ponds.find((p) => p.id === pondId)?.fishSpecies ?? "Belum ditentukan"}</p>
    </section>

    <section className="space-y-3">
      <h2 className="font-semibold"><span className="mr-2 inline-flex h-6 w-6 items-center justify-center rounded-full bg-blue-100 text-xs text-blue-700">2</span>Konfigurasi Trigger</h2>
      <label className="block max-w-sm text-sm font-semibold">Jenis pemicu<select value={mode} onChange={(e) => setMode(e.target.value as typeof mode)} className={input}><option value="SENSOR">Kondisi Sensor & Alat IoT</option><option value="SCHEDULE">Jadwal waktu</option><option value="STOCK">Stok / feeder</option><option value="COMBINED">Jadwal dan kondisi</option></select></label>
      {(mode === "SCHEDULE" || mode === "COMBINED") && <div className="grid gap-3 sm:grid-cols-2">
        <label className="text-sm font-semibold">Tanggal & waktu (WIB)<input name="nextRunAt" type="datetime-local" value={nextRunAt} onChange={(e) => setNextRunAt(e.target.value)} className={input} /></label>
        <label className="text-sm font-semibold">Interval berulang (menit)<input name="intervalMinutes" type="number" min="1" max="525600" value={intervalMinutes} onChange={(e) => setIntervalMinutes(e.target.value)} className={input} placeholder="Opsional" /></label>
      </div>}
      {["SENSOR", "STOCK", "COMBINED"].includes(mode) && <div className="space-y-4">
        {groups.map((group, gi) => <div key={group.id} className="rounded-xl border border-slate-300 bg-stone-50 p-4">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-300 pb-3"><h3 className="font-semibold"><span className="mr-2 rounded bg-blue-700 px-2 py-1 text-xs text-white">Grup {gi + 1}</span>Kondisi Parameter Sensor & Alat IoT</h3><span className="rounded border bg-white px-2 py-1 text-xs text-slate-600">● Sensor/IoT perlu online</span></div>
          {group.conditions.map((c, ci) => <div key={c.id} className="mt-3 rounded-lg border border-slate-300 bg-white p-3">
            <div className="grid gap-3 md:grid-cols-[1.3fr_.8fr_.8fr_auto]">
              <label className="text-xs font-semibold">Indikator Parameter *<select value={c.parameter} onChange={(e) => patchCondition(group.id, c.id, { parameter: e.target.value as Fr2Condition["parameter"] })} className={input}>{FR2_PARAMETERS.map((p) => <option key={p.value} value={p.value}>{p.label}</option>)}</select></label>
              <label className="text-xs font-semibold">Operator *<select value={c.operator} onChange={(e) => patchCondition(group.id, c.id, { operator: e.target.value as Fr2Condition["operator"] })} className={input}>{FR2_OPERATORS.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}</select></label>
              <label className="text-xs font-semibold">Nilai Ambang Batas *<div className="relative"><input type="number" step="0.001" value={c.value} onChange={(e) => patchCondition(group.id, c.id, { value: Number(e.target.value) })} className={`${input} pr-14`} /><span className="absolute right-2 top-3 rounded bg-slate-100 px-2 text-[10px] text-slate-600">{c.unit || "—"}</span></div></label>
              <button type="button" aria-label="Hapus indikator" disabled={group.conditions.length === 1} onClick={() => setGroups((old) => old.map((g) => g.id === group.id ? { ...g, conditions: g.conditions.filter((x) => x.id !== c.id) } : g))} className="mt-5 px-2 text-slate-500 hover:text-red-600">▤</button>
            </div>
            <p className="mt-2 text-xs text-slate-500">ⓘ {FR2_PARAMETERS.find((p) => p.value === c.parameter)?.hint}</p>
            {c.parameter === "FEEDER_REMAINING" && <label className="mt-2 block max-w-sm text-xs font-semibold">Perangkat Auto Feeder<select value={c.deviceId ?? ""} onChange={(e) => patchCondition(group.id, c.id, { deviceId: e.target.value })} className={input}><option value="">Pilih perangkat feeder</option>{devices.filter((d) => d.deviceType === "FEEDER" && d.isActive).map((d) => <option key={d.id} value={d.id}>{d.externalId}</option>)}</select></label>}
          </div>)}

          {group.conditions.length > 1 && (
            <div className="flex w-full justify-center items-center py-3">
              <div className="inline-flex items-center rounded-xl border border-slate-300 bg-white p-0.5 shadow-sm">

                <button
                  type="button"
                  onClick={() =>
                    setGroups((old) =>
                      old.map((g) =>
                        g.id === group.id
                          ? { ...g, operator: "AND" }
                          : g
                      )
                    )
                  }
                  className={`min-w-[54px] rounded-lg px-4 py-1.5 text-xs font-bold transition-all ${group.operator === "AND"
                      ? "bg-blue-700 text-white shadow-sm"
                      : "bg-white text-gray-700 hover:bg-slate-100"
                    }`}
                >
                  DAN
                </button>

                <button
                  type="button"
                  onClick={() =>
                    setGroups((old) =>
                      old.map((g) =>
                        g.id === group.id
                          ? { ...g, operator: "OR" }
                          : g
                      )
                    )
                  }
                  className={`min-w-[54px] rounded-lg px-4 py-1.5 text-xs font-bold transition-all ${group.operator === "OR"
                      ? "bg-blue-700 text-white shadow-sm"
                      : "bg-white text-gray-700 hover:bg-slate-100"
                    }`}
                >
                  ATAU
                </button>

              </div>
            </div>
          )}
          <button type="button" onClick={() => setGroups((old) => old.map((g) => g.id === group.id ? { ...g, conditions: [...g.conditions, newCondition()] } : g))} className={`${btn} mt-3 text-blue-700`}>＋ Tambah Indikator</button>
          {groups.length > 1 && <button type="button" onClick={() => setGroups((old) => old.filter((g) => g.id !== group.id))} className="ml-2 text-xs text-red-600">Hapus grup</button>}
        </div>)}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <label className="text-sm text-slate-600">Logika Antar Grup: <select value={groupOperator} onChange={(e) => setGroupOperator(e.target.value as Fr2Logic)} className="ml-2 rounded border px-3 py-2 font-semibold"><option value="AND">DAN</option><option value="OR">ATAU</option></select></label>
          <button type="button" onClick={() => setGroups((old) => [...old, newGroup()])} className={`${btn} border-dashed border-blue-500 text-blue-700`}>☷ ＋ Tambah Grup Parameter</button>
        </div>
      </div>}
    </section>

    <section className="space-y-3">
      <label className="block text-sm font-semibold">Catatan / Instruksi Prosedur Standar <b className="text-red-500">*</b><textarea required value={instruction} onChange={(e) => setInstruction(e.target.value)} className={`${input} min-h-24 py-3`} placeholder="Tuliskan langkah tindakan sesuai SOP..." /></label>
      <div className="grid gap-3 md:grid-cols-2">
        <label className="text-sm font-semibold">Pelaksana Tugas / Dikerjakan Oleh *<select value={assignedToId} onChange={(e) => setAssignedToId(e.target.value)} className={input}><option value="">Pengelola Tambak (umum)</option>{users.map((u) => <option key={u.id} value={u.id}>{u.name}</option>)}</select></label>
        <label className="text-sm font-semibold">Jumlah Iterasi Pelaksanaan *<div className="relative"><input type="number" min="1" max="100" value={iterationCount} onChange={(e) => setIterationCount(Number(e.target.value))} className={`${input} pr-24`} /><span className="absolute right-2 top-3 rounded bg-slate-100 px-2 text-[10px]">Kali Siklus</span></div></label>
      </div>
    </section>

    <section className="space-y-3">
      <h2 className="font-semibold"><span className="mr-2 inline-flex h-6 w-6 items-center justify-center rounded-full bg-blue-100 text-xs text-blue-700">3</span>Pengeluaran & Pemasukan Barang</h2>
      <div className="space-y-3 rounded-xl border border-slate-300 bg-stone-50 p-4">
        {inventory.map((line) => <div key={line.id} className="grid gap-3 rounded-lg border border-slate-300 bg-white p-3 md:grid-cols-[1fr_1.5fr_.5fr_.7fr_auto]">
          <label className="text-xs font-semibold">Jenis Alokasi<select value={line.movement} onChange={(e) => setInventory((old) => old.map((x) => x.id === line.id ? { ...x, movement: e.target.value as "IN" | "OUT" } : x))} className={input}><option value="OUT">Pengeluaran (Pemakaian)</option><option value="IN">Pemasukan</option></select></label>
          <label className="text-xs font-semibold">Nama Barang<select value={line.itemId} onChange={(e) => setInventory((old) => old.map((x) => x.id === line.id ? { ...x, itemId: e.target.value } : x))} className={input}>{items.map((i) => <option key={i.id} value={i.id}>{i.name}</option>)}</select></label>
          <label className="text-xs font-semibold">Satuan<div className={`${input} flex items-center bg-slate-50`}>{items.find((i) => i.id === line.itemId)?.unit ?? "—"}</div></label>
          <label className="text-xs font-semibold">Jumlah<input type="number" min="0.001" step="0.001" value={line.quantity} onChange={(e) => setInventory((old) => old.map((x) => x.id === line.id ? { ...x, quantity: Number(e.target.value) } : x))} className={input} /></label>
          <button type="button" aria-label="Hapus barang" onClick={() => setInventory((old) => old.filter((x) => x.id !== line.id))} className="mt-5 px-2 text-slate-500 hover:text-red-600">▤</button>
        </div>)}
        <button type="button" disabled={!items.length} onClick={addInventory} className={`${btn} text-blue-700`}>＋ Tambah Barang</button>
        {!items.length && <p className="text-xs text-amber-700">Belum ada master barang aktif. Tambahkan barang melalui menu Kelola Stok.</p>}
      </div>
    </section>
    {error && <p role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-700">{error}</p>}
    <div className="sticky bottom-0 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white/95 p-4 shadow-lg backdrop-blur">
      <Link href="/schedules" className="text-sm text-slate-500 hover:text-slate-800">← Batal</Link>
      <button type="submit" className="rounded-lg bg-blue-700 px-5 py-3 text-sm font-semibold text-white hover:bg-blue-800">✓ Simpan Jadwal & Pengingat</button>
    </div>
  </form>;
}
