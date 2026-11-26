import Link from "next/link";
import { notFound } from "next/navigation";

import { requireRole } from "@/src/lib/auth";
import { prisma } from "@/src/lib/prisma";
import {
  createDeviceAction,
  saveThresholdAction,
  toggleDeviceAction,
} from "./actions";

type Props = {
  params: Promise<{ id: string }>;
  searchParams: Promise<{
    error?: string;
    deviceAdded?: string;
    deviceUpdated?: string;
    thresholdSaved?: string;
  }>;
};

const parameterLabels: Record<string, string> = {
  PH: "pH",
  TEMPERATURE: "Suhu",
  TDS: "TDS",
  DO: "Oksigen terlarut (DO)",
};

function formatDate(value: Date | null) {
  if (!value) return "Belum ada data";
  return new Intl.DateTimeFormat("id-ID", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "Asia/Jakarta",
  }).format(value);
}

export default async function PondDetailPage({ params, searchParams }: Props) {
  await requireRole("ADMIN");
  const { id } = await params;
  const query = await searchParams;

  const pond = await prisma.pond.findUnique({
    where: { id },
    include: {
      members: {
        include: {
          user: { select: { id: true, name: true, loginId: true, isActive: true } },
        },
      },
      devices: {
        orderBy: { createdAt: "desc" },
        include: {
          _count: { select: { readings: true } },
        },
      },
      thresholds: { orderBy: { parameter: "asc" } },
    },
  });

  if (!pond) notFound();

  const readings = await prisma.waterReading.findMany({
    where: { pondId: id },
    orderBy: { observedAt: "desc" },
    take: 30,
    select: {
      id: true,
      parameter: true,
      value: true,
      unit: true,
      observedAt: true,
      device: { select: { externalId: true } },
    },
  });

  return (
    <main className="mx-auto w-full max-w-6xl space-y-6">
      <Link href="/ponds" className="text-sm font-medium text-slate-500 hover:text-blue-700">← Kembali ke daftar kolam</Link>

      <header className="flex flex-col justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-6 sm:flex-row sm:items-center">
        <div>
          <p className="text-sm font-semibold text-blue-600">{pond.code} · {pond.type === "TABUNG" ? "Kolam Tabung" : "Kolam Parit Sekat"}</p>
          <h1 className="mt-1 text-2xl font-bold text-slate-900">{pond.name}</h1>
          <p className="mt-1 text-sm text-slate-500">Jenis ikan: {pond.fishSpecies || "Belum ditentukan"}</p>
        </div>
        <span className={`w-fit rounded-full px-3 py-1.5 text-xs font-semibold ${pond.isActive ? "bg-green-50 text-green-700" : "bg-slate-100 text-slate-600"}`}>{pond.isActive ? "Kolam Aktif" : "Kolam Nonaktif"}</span>
      </header>

      {query.error && <p role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-700">{query.error}</p>}
      {query.deviceAdded && <p role="status" className="rounded-lg bg-green-50 p-3 text-sm text-green-700">Perangkat berhasil ditambahkan.</p>}
      {query.deviceUpdated && <p role="status" className="rounded-lg bg-green-50 p-3 text-sm text-green-700">Status perangkat berhasil diperbarui.</p>}
      {query.thresholdSaved && <p role="status" className="rounded-lg bg-green-50 p-3 text-sm text-green-700">Ambang kualitas air berhasil disimpan.</p>}

      <section className="grid gap-4 md:grid-cols-3">
        <Summary label="Perangkat terdaftar" value={pond.devices.length} />
        <Summary label="Perangkat aktif" value={pond.devices.filter((device) => device.isActive).length} />
        <Summary label="Pengelola ditugaskan" value={pond.members.length} />
      </section>

      <section className="grid gap-6 xl:grid-cols-2">
        <div className="rounded-2xl border border-slate-200 bg-white p-5">
          <h2 className="text-lg font-bold text-slate-900">Perangkat IoT</h2>
          <p className="mt-1 text-sm text-slate-500">Daftarkan identitas perangkat dan lokasi data Firebase.</p>
          <form action={createDeviceAction} className="mt-5 grid gap-3">
            <input type="hidden" name="pondId" value={pond.id} />
            <Field label="ID perangkat"><input name="externalId" required maxLength={100} placeholder="Contoh: SMARTPOND-01" className={inputClass} /></Field>
            <Field label="Firebase path"><input name="firebasePath" required maxLength={191} placeholder="Contoh: ponds/pond-01/sensors" className={inputClass} /></Field>
            <button className="h-10 rounded-lg bg-blue-700 px-4 text-sm font-semibold text-white hover:bg-blue-800">Tambah Perangkat</button>
          </form>
          <div className="mt-5 divide-y divide-slate-100 border-t border-slate-100">
            {pond.devices.length === 0 ? <p className="py-6 text-center text-sm text-slate-500">Belum ada perangkat terdaftar.</p> : pond.devices.map((device) => (
              <div key={device.id} className="flex flex-col justify-between gap-3 py-4 sm:flex-row sm:items-center">
                <div className="min-w-0">
                  <p className="font-semibold text-slate-800">{device.externalId}</p>
                  <p className="mt-1 break-all text-xs text-slate-500">{device.firebasePath}</p>
                  <p className="mt-1 text-xs text-slate-400">Data: {device._count.readings} · Terakhir aktif: {formatDate(device.lastSeenAt)}</p>
                </div>
                <form action={toggleDeviceAction}>
                  <input type="hidden" name="deviceId" value={device.id} />
                  <input type="hidden" name="pondId" value={pond.id} />
                  <input type="hidden" name="isActive" value={String(!device.isActive)} />
                  <button className={`rounded-lg border px-3 py-2 text-xs font-semibold ${device.isActive ? "border-amber-200 text-amber-700" : "border-green-200 text-green-700"}`}>{device.isActive ? "Nonaktifkan" : "Aktifkan"}</button>
                </form>
              </div>
            ))}
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5">
          <h2 className="text-lg font-bold text-slate-900">Ambang Kualitas Air</h2>
          <p className="mt-1 text-sm text-slate-500">Atur batas minimum dan maksimum untuk penanda kondisi.</p>
          <div className="mt-4 space-y-3">
            {(["PH", "TEMPERATURE", "TDS", "DO"] as const).map((parameter) => {
              const threshold = pond.thresholds.find((item) => item.parameter === parameter);
              return (
                <form key={parameter} action={saveThresholdAction} className="rounded-xl border border-slate-100 p-3">
                  <input type="hidden" name="pondId" value={pond.id} />
                  <input type="hidden" name="parameter" value={parameter} />
                  <p className="mb-2 text-sm font-semibold text-slate-800">{parameterLabels[parameter]}</p>
                  <div className="grid grid-cols-2 gap-2">
                    <Field label="Minimum"><input name="minValue" type="number" step="0.001" defaultValue={threshold?.minValue?.toString() ?? ""} placeholder="Min" className={inputClass} /></Field>
                    <Field label="Maksimum"><input name="maxValue" type="number" step="0.001" defaultValue={threshold?.maxValue?.toString() ?? ""} placeholder="Max" className={inputClass} /></Field>
                  </div>
                  <button className="mt-3 h-9 rounded-lg border border-blue-200 px-3 text-xs font-semibold text-blue-700 hover:bg-blue-50">Simpan ambang</button>
                </form>
              );
            })}
          </div>
        </div>
      </section>

      <section className="rounded-2xl border border-slate-200 bg-white">
        <div className="border-b border-slate-100 px-5 py-4">
          <h2 className="font-bold text-slate-900">Pembacaan Sensor Terbaru</h2>
          <p className="mt-1 text-xs text-slate-500">30 pembacaan terakhir yang tersimpan untuk kolam ini.</p>
        </div>
        {readings.length === 0 ? <p className="px-5 py-10 text-center text-sm text-slate-500">Belum ada data sensor.</p> : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[620px] text-left text-sm">
              <thead className="bg-slate-50 text-xs text-slate-500"><tr><th className="px-5 py-3">Parameter</th><th className="px-5 py-3">Nilai</th><th className="px-5 py-3">Perangkat</th><th className="px-5 py-3">Waktu</th></tr></thead>
              <tbody className="divide-y divide-slate-100">
                {readings.map((reading) => <tr key={reading.id}><td className="px-5 py-3 font-medium text-slate-700">{parameterLabels[reading.parameter] ?? reading.parameter}</td><td className="px-5 py-3 tabular-nums text-slate-800">{reading.value.toString()} {reading.unit}</td><td className="px-5 py-3 text-slate-500">{reading.device?.externalId ?? "Tidak diketahui"}</td><td className="px-5 py-3 text-slate-500">{formatDate(reading.observedAt)}</td></tr>)}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <section className="rounded-2xl border border-slate-200 bg-white p-5">
        <h2 className="font-bold text-slate-900">Pengelola Kolam</h2>
        {pond.members.length === 0 ? <p className="mt-3 text-sm text-slate-500">Belum ada pengelola yang ditugaskan.</p> : <div className="mt-3 flex flex-wrap gap-2">{pond.members.map((member) => <span key={member.user.id} className="rounded-lg bg-slate-50 px-3 py-2 text-sm text-slate-700">{member.user.name}{!member.user.isActive ? " (Nonaktif)" : ""}</span>)}</div>}
      </section>
    </main>
  );
}

function Summary({ label, value }: { label: string; value: number }) {
  return <div className="rounded-xl border border-slate-200 bg-white p-5"><p className="text-sm text-slate-500">{label}</p><p className="mt-2 text-3xl font-bold text-slate-900">{value}</p></div>;
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return <label className="block text-xs font-semibold text-slate-600">{label}{children}</label>;
}

const inputClass = "mt-1.5 h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm text-slate-700 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100";
