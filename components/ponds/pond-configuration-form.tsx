"use client";

import { useMemo, useState } from "react";
import { Plus, Check, LoaderCircle, Wifi, Waves, Save, ArrowLeft } from "lucide-react";
import Link from "next/link";
import { savePondConfigurationAction, testDeviceConnectionAction } from "@/app/(protected)/ponds/[id]/actions";

type Device = {
  id: string;
  externalId: string;
  deviceType: string;
  mqttTopic: string;
  mqttEndpoint: string;
  token: string;
  hasToken: boolean;
  isActive: boolean;
};

type PondData = {
  id: string;
  code: string;
  name: string;
  description: string;
  isActive: boolean;
  isDraft: boolean;
  devices: Array<Omit<Device, "token"> & { isDraft: boolean }>;
};

const inputClass = "h-10 w-full min-w-0 rounded-md border border-slate-300 bg-white px-3 text-xs font-medium text-slate-900 outline-none transition placeholder:text-slate-400 focus:border-blue-500 focus:ring-2 focus:ring-blue-100";
const labelClass = "mb-1.5 block text-[11px] font-semibold text-slate-700";

function newDevice(): Device {
  return { id: "", externalId: "", deviceType: "FEEDER", mqttTopic: "", mqttEndpoint: "", token: "", hasToken: false, isActive: true };
}

function Toggle({ checked, onChange, label }: { checked: boolean; onChange: (value: boolean) => void; label: string }) {
  return (
    <button type="button" role="switch" aria-checked={checked} aria-label={label} onClick={() => onChange(!checked)} className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition ${checked ? "bg-green-500" : "bg-slate-300"}`}>
      <span className={`inline-block h-4 w-4 rounded-full bg-white shadow transition-transform ${checked ? "translate-x-6" : "translate-x-1"}`} />
    </button>
  );
}

export function PondConfigurationForm({ pond }: { pond: PondData }) {
  const [name, setName] = useState(pond.name);
  const [description, setDescription] = useState(pond.description);
  const [pondActive, setPondActive] = useState(pond.isActive);
  const [devices, setDevices] = useState<Device[]>(pond.devices.map((device) => ({ ...device, token: "" })));
  const [testing, setTesting] = useState<string | null>(null);
  const [testResults, setTestResults] = useState<Record<string, { success: boolean; message: string }>>({});

  const serializedDevices = useMemo(() => JSON.stringify(devices.map(({ token, ...device }) => ({ ...device, token }))), [devices]);

  function updateDevice(index: number, patch: Partial<Device>) {
    setDevices((current) => current.map((device, i) => i === index ? { ...device, ...patch } : device));
  }

  async function testConnection(index: number) {
    const device = devices[index];
    const key = device.id || `new-${index}`;
    setTesting(key);
    setTestResults((current) => ({ ...current, [key]: { success: false, message: "Menghubungkan ke broker MQTT..." } }));
    const result = await testDeviceConnectionAction({
      pondId: pond.id,
      deviceId: device.id || undefined,
      externalId: device.externalId,
      mqttEndpoint: device.mqttEndpoint,
      token: device.token,
    });
    setTestResults((current) => ({ ...current, [key]: result }));
    setTesting(null);
  }

  return (
    <form action={savePondConfigurationAction} className="flex flex-1 flex-col gap-5">
      <input type="hidden" name="pondId" value={pond.id} />
      <input type="hidden" name="devicesJson" value={serializedDevices} readOnly />

      <header className="rounded-xl border border-slate-200 bg-white px-5 py-5 shadow-sm">
        <div className="flex items-center gap-2">
          <Waves size={19} className="text-blue-600" />
          <h1 className="text-lg font-bold tracking-tight text-slate-900">Konfigurasi Kolam &amp; Perangkat</h1>
        </div>
        <p className="mt-1 text-xs text-slate-500">Atur identitas kolam dan konfigurasi perangkat IoT yang terhubung.</p>
      </header>

      <section className="space-y-4">
        <h2 className="flex items-center gap-2 text-sm font-bold text-slate-900"><span className="inline-flex h-5 w-5 items-center justify-center rounded-full bg-blue-100 text-[11px] text-blue-700">1</span> Identitas Kolam</h2>
        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="space-y-4">
            <label className="block"><span className={labelClass}>Nama Kolam</span><input name="name" required minLength={2} maxLength={120} value={name} onChange={(event) => setName(event.target.value)} className={inputClass} placeholder="Contoh: Kolam 1 - Lele" /></label>
            <label className="block"><span className={labelClass}>Deskripsi</span><textarea name="description" rows={2} maxLength={2000} value={description} onChange={(event) => setDescription(event.target.value)} className="min-h-[58px] w-full resize-y rounded-md border border-slate-300 bg-white px-3 py-2.5 text-xs font-medium text-slate-900 outline-none placeholder:text-slate-400 focus:border-blue-500 focus:ring-2 focus:ring-blue-100" placeholder="Jelaskan informasi kolam dan komoditas budidaya..." /></label>
            <div className="flex items-center justify-between rounded-lg bg-slate-50 px-4 py-3">
              <span className="text-xs font-semibold text-slate-700">Status Kolam</span>
              <div className="flex items-center gap-3"><span className={`text-[11px] font-semibold ${pondActive ? "text-green-700" : "text-slate-500"}`}>{pondActive ? "Aktif" : "Tidak Aktif"}</span><Toggle checked={pondActive} onChange={setPondActive} label="Status kolam" /></div>
              <input type="hidden" name="isActive" value={String(pondActive)} />
            </div>
          </div>
        </div>
      </section>

      <section className="space-y-3">
        <h2 className="flex items-center gap-2 text-sm font-bold text-slate-900"><span className="inline-flex h-5 w-5 items-center justify-center rounded-full bg-blue-100 text-[11px] text-blue-700">2</span> Konfigurasi Perangkat</h2>
        <div className="space-y-3 rounded-xl border border-slate-200 bg-[#f8faff] p-3 sm:p-4">
          {devices.map((device, index) => {
            const resultKey = device.id || `new-${index}`;
            const result = testResults[resultKey];
            return (
              <article key={device.id || `new-device-${index}`} className="rounded-lg border border-slate-300 bg-white p-3">
                <input type="hidden" value={device.id} />
                <div className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-5">
                  <label className="block"><span className={labelClass}>Identitas / Serial ID</span><input value={device.externalId} onChange={(event) => updateDevice(index, { externalId: event.target.value })} className={inputClass} placeholder="AF-KLM001-02" maxLength={100} /></label>
                  <label className="block"><span className={labelClass}>Jenis Perangkat</span><select value={device.deviceType} onChange={(event) => updateDevice(index, { deviceType: event.target.value })} className={inputClass}><option value="FEEDER">Auto Feeder</option><option value="SENSOR">Sensor IoT</option><option value="AERATOR">Aerator</option><option value="OTHER">Lainnya</option></select></label>
                  <label className="block"><span className={labelClass}>Topic</span><input value={device.mqttTopic} onChange={(event) => updateDevice(index, { mqttTopic: event.target.value })} className={inputClass} placeholder="smartpond/kolam-01/feeder" maxLength={191} /></label>
                  <label className="block"><span className={labelClass}>Endpoint</span><input value={device.mqttEndpoint} onChange={(event) => updateDevice(index, { mqttEndpoint: event.target.value })} className={inputClass} placeholder="mqtt.smartpond.id:8883" maxLength={255} /></label>
                  <label className="block"><span className={labelClass}>Token ID</span><input type="password" autoComplete="new-password" value={device.token} onChange={(event) => updateDevice(index, { token: event.target.value })} className={inputClass} placeholder={device.hasToken ? "Token tersimpan • isi untuk mengganti" : "Masukkan Token ID"} /></label>
                </div>
                <div className="mt-3 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-3">
                  <div className="flex flex-wrap items-center gap-2">
                    <button type="button" disabled={testing === resultKey} onClick={() => void testConnection(index)} className="inline-flex h-9 items-center gap-2 rounded-md bg-blue-700 px-4 text-xs font-semibold text-white transition hover:bg-blue-800 disabled:cursor-wait disabled:opacity-60">
                      {testing === resultKey ? <LoaderCircle size={14} className="animate-spin" /> : <Wifi size={14} />} Uji Koneksi
                    </button>
                    {result && <span role="status" className={`max-w-full text-[11px] ${result.success ? "text-green-700" : "text-red-600"}`}>{result.message}</span>}
                  </div>
                  <div className="flex items-center gap-3">
                    <span className={`text-[11px] font-semibold ${device.isActive ? "text-green-700" : "text-slate-500"}`}>{device.isActive ? "Aktif" : "Nonaktif"}</span>
                    <Toggle checked={device.isActive} onChange={(value) => updateDevice(index, { isActive: value })} label={`Status perangkat ${device.externalId || index + 1}`} />
                  </div>
                </div>
              </article>
            );
          })}
          <button type="button" onClick={() => setDevices((current) => [...current, newDevice()])} className="inline-flex h-9 items-center gap-2 rounded-md border border-blue-200 bg-white px-4 text-xs font-semibold text-blue-700 transition hover:bg-blue-50"><Plus size={15} /> Tambah Perangkat</button>
          {devices.length === 0 && <p className="text-xs text-slate-500">Belum ada perangkat. Tambahkan perangkat jika kolam menggunakan perangkat IoT.</p>}
        </div>
      </section>

      <footer className="fixed bottom-0 left-0 right-0 z-20 border-t border-slate-200 bg-white/95 px-4 py-3 shadow-[0_-4px_16px_rgba(15,23,42,0.06)] backdrop-blur sm:left-[272px]">
        <div className="mx-auto flex max-w-[1180px] flex-wrap items-center justify-between gap-3">
          <Link href="/ponds" className="inline-flex items-center gap-2 px-2 py-2 text-xs font-medium text-slate-500 hover:text-slate-800"><ArrowLeft size={14} /> Batal</Link>
          <div className="flex flex-wrap justify-end gap-2">
            <button type="submit" name="intent" value="draft" className="inline-flex h-10 items-center gap-2 rounded-md border border-slate-300 bg-slate-100 px-4 text-xs font-semibold text-slate-700 hover:bg-slate-200"><Save size={14} /> Simpan sebagai Draf</button>
            <button type="submit" name="intent" value="publish" className="inline-flex h-10 items-center gap-2 rounded-md bg-blue-700 px-4 text-xs font-semibold text-white shadow-sm hover:bg-blue-800"><Check size={15} /> Simpan Catatan Aktivitas</button>
          </div>
        </div>
      </footer>
    </form>
  );
}
