"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";

type Parameter = "PH" | "TEMPERATURE" | "TDS";
export type PondReadingPoint = {
  id: string;
  parameter: string;
  value: number;
  unit: string;
  observedAt: string;
  deviceName: string | null;
};
type Threshold = {
  parameter: string;
  minValue: number | null;
  maxValue: number | null;
};
type Device = { id: string; name: string; lastSeenAt: string | null };
type Props = {
  pondName: string;
  readings: PondReadingPoint[];
  thresholds: Threshold[];
  devices: Device[];
};

const specs: Record<Parameter, { label: string; unit: string; color: string; digits: number }> = {
  PH: { label: "pH Air", unit: "pH", color: "#2563eb", digits: 2 },
  TEMPERATURE: { label: "Suhu Air", unit: "°C", color: "#ea580c", digits: 1 },
  TDS: { label: "TDS Air", unit: "mg/L", color: "#0891b2", digits: 1 },
};

function dateLabel(value: string, withDate = false) {
  return new Intl.DateTimeFormat("id-ID", {
    ...(withDate ? { day: "2-digit", month: "short", year: "numeric" } : {}),
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
    timeZone: "Asia/Jakarta",
  }).format(new Date(value));
}
function valueLabel(value: number | null, parameter: Parameter) {
  if (value === null || !Number.isFinite(value)) return "—";
  return `${new Intl.NumberFormat("id-ID", { maximumFractionDigits: specs[parameter].digits }).format(value)}${parameter === "PH" ? "" : ` ${specs[parameter].unit}`}`;
}

export function PondMonitoringDetail({ pondName, readings, thresholds, devices }: Props) {
  const router = useRouter();
  const [parameter, setParameter] = useState<Parameter>("PH");

  // FR-1.7: detail ikut memperbarui nilai dan tren saat pembacaan baru masuk.
  useEffect(() => {
    const timer = window.setInterval(() => router.refresh(), 30_000);
    return () => window.clearInterval(timer);
  }, [router]);
  const [page, setPage] = useState(0);
  const spec = specs[parameter];

  const selectedReadings = useMemo(
    () => readings.filter((item) => item.parameter === parameter).sort((a, b) => b.observedAt.localeCompare(a.observedAt)),
    [readings, parameter]
  );
  const threshold = thresholds.find((item) => item.parameter === parameter);
  const latest = selectedReadings[0] ?? null;
  const isOutside = latest !== null && (
    (threshold?.minValue !== null && threshold?.minValue !== undefined && latest.value < threshold.minValue) ||
    (threshold?.maxValue !== null && threshold?.maxValue !== undefined && latest.value > threshold.maxValue)
  );
  const hasThreshold = threshold && (threshold.minValue !== null || threshold.maxValue !== null);

  const rows = useMemo(() => {
    const grouped = new Map<string, { at: string; PH: number | null; TEMPERATURE: number | null; TDS: number | null }>();
    for (const reading of readings) {
      const key = reading.observedAt.slice(0, 16);
      const row = grouped.get(key) ?? { at: reading.observedAt, PH: null, TEMPERATURE: null, TDS: null };
      if (reading.parameter === "PH" || reading.parameter === "TEMPERATURE" || reading.parameter === "TDS") {
        row[reading.parameter] = reading.value;
      }
      grouped.set(key, row);
    }
    return [...grouped.values()].sort((a, b) => b.at.localeCompare(a.at));
  }, [readings]);

  const pageSize = 5;
  const pageCount = Math.max(1, Math.ceil(rows.length / pageSize));
  const visibleRows = rows.slice(page * pageSize, (page + 1) * pageSize);

  const chart = [...selectedReadings].reverse().slice(-12);
  const values = chart.map((item) => item.value);
  const lower = Math.min(...values, threshold?.minValue ?? Infinity);
  const upper = Math.max(...values, threshold?.maxValue ?? -Infinity);
  const spread = Math.max(upper - lower, 1);
  const y = (value: number) => 120 - ((value - (lower - spread * 0.12)) / (spread * 1.24)) * 100;
  const points = chart.map((item, index) => `${chart.length <= 1 ? 220 : 12 + (index / (chart.length - 1)) * 416},${y(item.value)}`).join(" ");

  return (
    <div className="space-y-5">
      <section className="grid gap-3 sm:grid-cols-3">
        {(["PH", "TEMPERATURE", "TDS"] as Parameter[]).map((key) => {
          const item = readings.find((entry) => entry.parameter === key);
          const cfg = specs[key];
          const t = thresholds.find((entry) => entry.parameter === key);
          const warning = item && (
            (t?.minValue !== null && t?.minValue !== undefined && item.value < t.minValue) ||
            (t?.maxValue !== null && t?.maxValue !== undefined && item.value > t.maxValue)
          );
          return (
            <button key={key} type="button" onClick={() => { setParameter(key); setPage(0); }}
              className={`rounded-xl border bg-white p-4 text-left shadow-sm transition ${parameter === key ? "border-blue-400 ring-2 ring-blue-100" : "border-slate-200 hover:border-slate-300"}`}>
              <p className="text-xs text-slate-500">{cfg.label}</p>
              <p className={`mt-2 text-2xl font-bold ${warning ? "text-red-600" : "text-slate-900"}`}>
                {item ? valueLabel(item.value, key) : "—"}
              </p>
              <p className={`mt-1 text-xs font-medium ${!item ? "text-slate-400" : warning ? "text-red-600" : t ? "text-emerald-700" : "text-amber-700"}`}>
                {!item ? "Belum ada data" : warning ? "Perlu tindakan" : t ? "Dalam rentang normal" : "Ambang belum diatur"}
              </p>
            </button>
          );
        })}
      </section>

      <section className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="text-base font-semibold text-slate-900">Grafik Tren {spec.label}</h2>
            <p className="mt-1 text-xs text-slate-500">Maksimal 12 pembacaan sensor terbaru untuk {pondName}</p>
          </div>
          <span className={`rounded-full px-3 py-1 text-xs font-semibold ${isOutside ? "bg-red-50 text-red-700" : hasThreshold ? "bg-emerald-50 text-emerald-700" : "bg-amber-50 text-amber-700"}`}>
            {!latest ? "Belum ada data" : isOutside ? "Perlu tindakan" : hasThreshold ? "Normal" : "Ambang belum diatur"}
          </span>
        </div>

        {latest ? (
          <>
            <div className="mt-4 flex flex-wrap items-end justify-between gap-3">
              <div>
                <p className="text-xs text-slate-500">Pembacaan terakhir</p>
                <p className="mt-1 text-3xl font-bold text-slate-900">{valueLabel(latest.value, parameter)}</p>
                <p className="mt-1 text-xs text-slate-500">{dateLabel(latest.observedAt, true)} WIB</p>
              </div>
              <div className="text-right text-xs text-slate-500">
                {threshold?.minValue !== null && threshold?.minValue !== undefined ? <p>Minimum: {threshold.minValue}</p> : null}
                {threshold?.maxValue !== null && threshold?.maxValue !== undefined ? <p>Maksimum: {threshold.maxValue}</p> : null}
                {!hasThreshold ? <p>Rentang normal belum dikonfigurasi</p> : null}
              </div>
            </div>
            <div className="mt-5 overflow-hidden">
              <svg viewBox="0 0 440 140" role="img" aria-label={`Grafik tren ${spec.label}`} className="h-44 w-full">
                {[20, 45, 70, 95, 120].map((line) => <line key={line} x1="8" x2="432" y1={line} y2={line} stroke="#e2e8f0" strokeDasharray="4 5" />)}
                {points && <polyline points={points} fill="none" stroke={spec.color} strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />}
                {chart.map((item, index) => {
                  const cx = chart.length <= 1 ? 220 : 12 + (index / (chart.length - 1)) * 416;
                  return <circle key={item.id} cx={cx} cy={y(item.value)} r="4" fill="white" stroke={spec.color} strokeWidth="2" />;
                })}
              </svg>
              <div className="flex justify-between text-[10px] text-slate-400">
                <span>{chart[0] ? dateLabel(chart[0].observedAt) : ""}</span>
                <span>{chart.at(-1) ? dateLabel(chart.at(-1)!.observedAt) : ""}</span>
              </div>
            </div>
          </>
        ) : (
          <div className="mt-5 rounded-lg border border-dashed border-slate-300 py-12 text-center text-sm text-slate-500">
            Belum ada pembacaan sensor untuk parameter ini.
          </div>
        )}
      </section>

      <section className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 p-4">
          <div>
            <h2 className="font-semibold text-slate-900">Tabel Periode Pembacaan</h2>
            <p className="mt-1 text-xs text-slate-500">Riwayat pembacaan pH, suhu, dan TDS yang tersimpan</p>
          </div>
          <span className="text-xs text-slate-500">{rows.length} waktu pembacaan</span>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[560px] text-left text-sm">
            <thead className="bg-slate-50 text-xs text-slate-500">
              <tr>
                <th className="px-4 py-3 font-semibold">Waktu (WIB)</th>
                <th className="px-4 py-3 font-semibold">pH Air</th>
                <th className="px-4 py-3 font-semibold">Suhu Air</th>
                <th className="px-4 py-3 font-semibold">TDS Air</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {visibleRows.map((row) => (
                <tr key={row.at} className="text-slate-700">
                  <td className="whitespace-nowrap px-4 py-3">{dateLabel(row.at, true)}</td>
                  <td className="px-4 py-3">{valueLabel(row.PH, "PH")}</td>
                  <td className="px-4 py-3">{valueLabel(row.TEMPERATURE, "TEMPERATURE")}</td>
                  <td className="px-4 py-3">{valueLabel(row.TDS, "TDS")}</td>
                </tr>
              ))}
              {rows.length === 0 && <tr><td colSpan={4} className="px-4 py-12 text-center text-slate-500">Belum ada histori pembacaan sensor.</td></tr>}
            </tbody>
          </table>
        </div>
        <div className="flex items-center justify-between border-t border-slate-100 px-4 py-3 text-xs text-slate-500">
          <span>Menampilkan {rows.length ? page * pageSize + 1 : 0}–{Math.min((page + 1) * pageSize, rows.length)} dari {rows.length} data</span>
          <div className="flex items-center gap-2">
            <button type="button" disabled={page === 0} onClick={() => setPage((value) => Math.max(0, value - 1))} className="rounded-md border border-slate-200 px-3 py-1.5 disabled:opacity-40">Sebelumnya</button>
            <span>{page + 1} / {pageCount}</span>
            <button type="button" disabled={page + 1 >= pageCount} onClick={() => setPage((value) => Math.min(pageCount - 1, value + 1))} className="rounded-md border border-slate-200 px-3 py-1.5 disabled:opacity-40">Selanjutnya</button>
          </div>
        </div>
      </section>

      <section className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
        <h2 className="font-semibold text-slate-900">Perangkat Sensor</h2>
        {devices.length ? <div className="mt-3 grid gap-3 sm:grid-cols-2">
          {devices.map((device) => <div key={device.id} className="rounded-lg bg-slate-50 p-3">
            <p className="text-sm font-semibold text-slate-800">{device.name}</p>
            <p className="mt-1 text-xs text-slate-500">Terakhir terdeteksi: {device.lastSeenAt ? `${dateLabel(device.lastSeenAt, true)} WIB` : "Belum pernah terdeteksi"}</p>
          </div>)}
        </div> : <p className="mt-2 text-sm text-slate-500">Belum ada perangkat sensor aktif yang terdaftar.</p>}
      </section>
      <div className="text-right"><Link href="/dashboard" className="text-sm font-medium text-blue-600 hover:underline">Kembali ke ringkasan monitoring</Link></div>
    </div>
  );
}
