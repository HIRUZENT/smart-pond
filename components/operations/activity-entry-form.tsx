"use client";

import { useActionState, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useFormStatus } from "react-dom";
import {
  ArrowLeft,
  CalendarDays,
  CheckCircle2,
  ClipboardList,
  Clock3,
  FileCheck,
  FileUp,
  Loader2,
  Package,
  Save,
  UserRound,
  Wallet,
  Waves,
} from "lucide-react";
import {
  InventoryAllocationFields,
  type InventoryAllocationValue,
  type InventoryItemOption,
} from "@/components/operations/inventory-allocation-fields";
import {
  saveActivityAction,
  type ActivityFormState,
} from "@/app/(protected)/operations/actions";
import type { TelemetryByPond } from "@/app/(protected)/operations/new/page";

type PondOption = { id: string; code: string; name: string };
type StaffOption = {
  id: string;
  name: string;
  role: "PENGELOLA";
  pondIds: string[];
};
type EquipmentOption = { id: string; code: string; name: string; category: string | null; pondId: string };
type AlertContext = { id: string; message: string; occurredAt: string } | null;
type Props = {
  ponds: PondOption[];
  staff: StaffOption[];
  equipment: EquipmentOption[];
  telemetryByPond: TelemetryByPond;
  inventoryItems: InventoryItemOption[];
  initialPondId: string;
  alert: AlertContext;
  role: "PENGELOLA";
  currentUserId: string;
};

type WorkStatus = "PENDING" | "IN_PROGRESS" | "COMPLETED";
type ActivityType = "FEEDING" | "WATER_CHANGE" | "WATER_ADDITION" | "AERATOR" | "CLEANING" | "FOLLOW_UP" | "OTHER";

const initialState: ActivityFormState = { error: null, success: null };
const inputClass = "h-11 w-full rounded-lg border border-[#CBD3E7] bg-white px-3.5 text-sm font-medium text-[#1F2937] outline-none transition placeholder:text-[#94A3B8] focus:border-blue-500 focus:ring-2 focus:ring-blue-100 disabled:bg-slate-50";
const labelClass = "mb-2 block text-[12px] font-semibold text-[#334155]";
const textareaClass = "min-h-[94px] w-full resize-y rounded-lg border border-[#CBD3E7] bg-white px-3.5 py-3 text-sm leading-relaxed text-[#1F2937] outline-none placeholder:text-[#94A3B8] focus:border-blue-500 focus:ring-2 focus:ring-blue-100";

function getWibNow() {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Asia/Jakarta", year: "numeric", month: "2-digit", day: "2-digit",
    hour: "2-digit", minute: "2-digit", hourCycle: "h23",
  }).formatToParts(new Date());
  const values: Record<string, string> = {};
  for (const part of parts) if (part.type !== "literal") values[part.type] = part.value;
  return { date: `${values.year}-${values.month}-${values.day}`, time: `${values.hour}:${values.minute}` };
}

function SectionHeader({ number, title, description, icon }: { number: number; title: string; description?: string; icon: React.ReactNode }) {
  return <div className="mb-5 flex items-center gap-3 border-b border-[#E5EAF3] pb-4">
    <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[#EAF2FF] text-xs font-bold text-[#0754CC]">{number}</span>
    <span className="text-blue-600">{icon}</span>
    <div><h2 className="text-sm font-bold text-[#1F2937]">{title}</h2>{description && <p className="mt-1 text-xs text-slate-500">{description}</p>}</div>
  </div>;
}

function SubmitButtons() {
  const { pending } = useFormStatus();
  return <div className="flex flex-col-reverse gap-2 sm:flex-row sm:items-center">
    <button type="submit" name="recordState" value="DRAFT" formNoValidate disabled={pending} className="inline-flex h-10 items-center justify-center gap-2 rounded-lg border border-[#CBD3E7] bg-white px-4 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50">
      {pending ? <Loader2 size={15} className="animate-spin" /> : <Save size={15} />}Simpan sebagai Draf
    </button>
    <button type="submit" name="recordState" value="SUBMITTED" disabled={pending} className="inline-flex h-10 items-center justify-center gap-2 rounded-lg bg-[#0754CC] px-5 text-xs font-semibold text-white shadow-sm hover:bg-blue-700 disabled:opacity-50">
      {pending ? <Loader2 size={15} className="animate-spin" /> : <CheckCircle2 size={16} />}Simpan Catatan Aktivitas
    </button>
  </div>;
}

export function ActivityEntryForm({
  ponds, staff, equipment, telemetryByPond: _telemetryByPond, inventoryItems,
  initialPondId, alert, role: _role, currentUserId,
}: Props) {
  const [state, formAction] = useActionState(saveActivityAction, initialState);
  const formRef = useRef<HTMLFormElement>(null);
  const [selectedPondId, setSelectedPondId] = useState(initialPondId || ponds[0]?.id || "");
  const [assigneeType, setAssigneeType] = useState<"STAFF" | "EQUIPMENT">("STAFF");
  const [assigneeId, setAssigneeId] = useState(currentUserId);
  const [status, setStatus] = useState<WorkStatus>("PENDING");
  const [activityType, setActivityType] = useState<ActivityType>(alert ? "FOLLOW_UP" : "FEEDING");
  const [activityDate, setActivityDate] = useState("");
  const [activityTime, setActivityTime] = useState("");
  const [performedDate, setPerformedDate] = useState("");
  const [performedTime, setPerformedTime] = useState("");
  const [receiptName, setReceiptName] = useState("");
  const [allocations, setAllocations] = useState<InventoryAllocationValue[]>([]);

  // Pengelola adalah pengguna dengan role PENGELOLA.
  // Pengelola hanya ditampilkan jika sudah terdaftar
  // sebagai anggota pada kolam yang sedang dipilih.
  const availableStaff = useMemo(
    () =>
      staff.filter(
        (member) =>
          member.role === "PENGELOLA" &&
          member.pondIds.includes(selectedPondId)
      ),
    [staff, selectedPondId]
  );

  // Alat operasional hanya ditampilkan jika aktif
  // dan terdaftar pada kolam yang sedang dipilih.
  const availableEquipment = useMemo(
    () =>
      equipment.filter(
        (item) => item.pondId === selectedPondId,
      ),
    [equipment, selectedPondId],
  );

  const assigneeOptions =
    assigneeType === "STAFF"
      ? availableStaff
      : availableEquipment;
  useEffect(() => {
    const now = getWibNow();
    setActivityDate(now.date);
    setActivityTime(now.time);
  }, []);

  useEffect(() => {
    const options = assigneeType === "STAFF" ? availableStaff : availableEquipment;
    if (!options.some((item) => item.id === assigneeId)) {
      setAssigneeId(options[0]?.id ?? "");
    }
  }, [assigneeType, availableStaff, availableEquipment, assigneeId]);

  useEffect(() => {
    if (!state.error && !state.success) return;
    const success = Boolean(state.success);
    void import("sweetalert2").then(({ default: Swal }) => {
      Swal.fire({ toast: true, position: "top", icon: success ? "success" : "error", title: state.success ?? state.error ?? "", showConfirmButton: false, timer: 3500, timerProgressBar: true });
    });
    if (success) {
      formRef.current?.reset();
      const now = getWibNow();
      setSelectedPondId(initialPondId || ponds[0]?.id || "");
      setStatus("PENDING");
      setActivityType(alert ? "FOLLOW_UP" : "FEEDING");
      setAssigneeType("STAFF");
      setAssigneeId(currentUserId);
      setActivityDate(now.date);
      setActivityTime(now.time);
      setPerformedDate("");
      setPerformedTime("");
      setReceiptName("");
      setAllocations([]);
    }
  }, [state, initialPondId, ponds, currentUserId, alert]);

  useEffect(() => {
    if (activityType !== "FOLLOW_UP" || status !== "PENDING") {
      const now = getWibNow();
      setPerformedDate((value) => value || activityDate || now.date);
      setPerformedTime((value) => value || activityTime || now.time);
    }
  }, [activityType, status, activityDate, activityTime]);

  if (ponds.length === 0) {
    return <div className="mx-auto max-w-[1100px] rounded-xl border border-[#CBD3E7] bg-white p-10 text-center shadow-sm">
      <Waves size={38} className="mx-auto text-blue-500" />
      <h1 className="mt-4 text-base font-bold text-[#1F2937]">Belum Ada Kolam Aktif</h1>
      <p className="mt-2 text-sm text-slate-500">Belum ada kolam aktif yang tersedia untuk pencatatan aktivitas.</p>
      <Link href="/ponds" className="mt-5 inline-flex h-10 items-center rounded-lg bg-[#0754CC] px-5 text-sm font-semibold text-white">Kelola Kolam</Link>
    </div>;
  }

  return <form ref={formRef} action={formAction} className="mx-auto w-full max-w-[1180px] space-y-4 pb-24">
    <input type="hidden" name="type" value={activityType} />
    <input type="hidden" name="status" value={status} />
    <input type="hidden" name="alertId" value={alert?.id ?? ""} />
    {alert && <input type="hidden" name="pondId" value={selectedPondId} />}
    <input type="hidden" name="assignedToId" value={assigneeType === "STAFF" ? assigneeId : ""} />
    <input type="hidden" name="assignedEquipmentId" value={assigneeType === "EQUIPMENT" ? assigneeId : ""} />
    <input type="hidden" name="performedById" value={(activityType !== "FOLLOW_UP" || status !== "PENDING") && assigneeType === "STAFF" ? assigneeId : ""} />

    <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
      <div><h1 className="text-xl font-bold tracking-tight text-[#1F2937]">Catat Aktivitas Operasional</h1><p className="mt-1 text-sm text-slate-500">Lengkapi data kegiatan, pengelola, dan mutasi barang operasional kolam.</p></div>
      <Link href="/operations" className="inline-flex items-center gap-2 text-sm font-medium text-slate-500 hover:text-blue-600"><ArrowLeft size={16} />Kembali ke daftar aktivitas</Link>
    </div>

    {alert && <div className="rounded-xl border border-amber-200 bg-amber-50 p-4"><p className="text-sm font-bold text-amber-900">Tindak Lanjut Pengingat</p><p className="mt-1 text-sm text-amber-800">{alert.message}</p><p className="mt-1 text-xs text-amber-700">{new Date(alert.occurredAt).toLocaleString("id-ID", { timeZone: "Asia/Jakarta" })} WIB</p></div>}

    <section className="rounded-xl border border-[#CBD3E7] bg-white p-5 shadow-sm">
      <SectionHeader number={1} title="Data Utama Aktivitas Tambak" icon={<ClipboardList size={17} />} />
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        <div>
          <label className={labelClass}>Jenis Aktivitas <span className="text-red-500">*</span></label>
          <select
            value={activityType}
            onChange={(event) => setActivityType(event.target.value as ActivityType)}
            disabled={Boolean(alert)}
            className={inputClass}
          >
            <option value="FEEDING">Pemberian Pakan</option>
            <option value="WATER_CHANGE">Pergantian Air</option>
            <option value="WATER_ADDITION">Penambahan Air</option>
            <option value="AERATOR">Penggunaan Aerator</option>
            <option value="CLEANING">Pembersihan Kolam</option>
            <option value="FOLLOW_UP">Tindak Lanjut Pengingat</option>
            <option value="OTHER">Aktivitas Lainnya</option>
          </select>
          {alert && <p className="mt-1 text-[11px] text-slate-500">Jenis aktivitas ditetapkan sebagai tindak lanjut dari pengingat.</p>}
        </div>
        <div className="md:col-span-2">
          <label className={labelClass}>Nama Tindakan <span className="text-red-500">*</span></label>
          <input name="description" required minLength={2} maxLength={5000} placeholder="Contoh: Penggantian Air Darurat TDS Kolam 4 & Aerasi Ekstra" className={inputClass} />
        </div>
        <div className="md:col-span-2">
          <label className={labelClass}>Pilih Kolam Sasaran <span className="text-red-500">*</span></label>
          <select name="pondId" value={selectedPondId} onChange={(event) => { setSelectedPondId(event.target.value); setAssigneeId(currentUserId); setStatus("PENDING"); }} required disabled={Boolean(alert)} className={inputClass}>
            {ponds.map((pond) => <option key={pond.id} value={pond.id}>{pond.name} · {pond.code}</option>)}
          </select>
          {alert && <p className="mt-1 text-[11px] text-slate-500">Kolam mengikuti kolam dari pengingat.</p>}
        </div>
        <div>
          <label className={labelClass}>Tanggal Pelaksanaan <span className="text-red-500">*</span></label>
          <div className="relative"><CalendarDays size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" /><input type="date" name="activityDate" value={activityDate} onChange={(event) => setActivityDate(event.target.value)} required className={`${inputClass} pl-9`} /></div>
        </div>
        <div>
          <label className={labelClass}>Waktu / Jam Mulai <span className="text-red-500">*</span></label>
          <div className="relative"><Clock3 size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" /><input type="time" name="activityTime" value={activityTime} onChange={(event) => setActivityTime(event.target.value)} required className={`${inputClass} pl-9`} /></div>
        </div>
        {activityType === "FOLLOW_UP" && <div className="md:col-span-2">
          <label className={labelClass}>Arahan Tindakan / Instruksi SOP <span className="text-red-500">*</span></label>
          <textarea name="instruction" required minLength={2} maxLength={5000} placeholder="Tuliskan instruksi kerja dan SOP yang harus dilakukan pengelola..." className={textareaClass} />
        </div>}
        <div className="md:col-span-2">
          <label className={labelClass}>
            Pengelola Pelaksana / Alat{" "}
            <span className="text-red-500">*</span>
          </label>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">

            {/* JENIS PENUGASAN */}
            <div>
              <label className="mb-1.5 block text-[11px] font-semibold text-slate-500">
                Jenis Penugasan
              </label>

              <select
                value={assigneeType}
                onChange={(event) => {
                  const nextType = event.target.value as
                    | "STAFF"
                    | "EQUIPMENT";

                  setAssigneeType(nextType);

                  const nextOptions =
                    nextType === "STAFF"
                      ? availableStaff
                      : availableEquipment;

                  const preferredId = nextType === "STAFF"
                    ? availableStaff.find((member) => member.id === currentUserId)?.id
                    : undefined;
                  setAssigneeId(preferredId ?? nextOptions[0]?.id ?? "");

                  if (
                    status === "COMPLETED" &&
                    nextType === "EQUIPMENT"
                  ) {
                    setStatus("PENDING");
                  }
                }}
                className={inputClass}
              >
                <option value="STAFF">
                  Pengelola (Pengelola)
                </option>

                <option value="EQUIPMENT">
                  Alat Operasional
                </option>
              </select>
            </div>

            {/* PILIH PENGELOLA / ALAT */}
            <div>
              <label className="mb-1.5 block text-[11px] font-semibold text-slate-500">
                {assigneeType === "STAFF"
                  ? "Pilih Pengelola"
                  : "Pilih Alat"}
              </label>

              <select
                value={assigneeId}
                onChange={(event) =>
                  setAssigneeId(event.target.value)
                }
                className={inputClass}
                required
              >
                <option value="">
                  {assigneeType === "STAFF"
                    ? "Pilih pengelola"
                    : "Pilih alat operasional"}
                </option>

                {assigneeType === "STAFF"
                  ? availableStaff.map((member) => (
                    <option
                      key={member.id}
                      value={member.id}
                    >
                      {member.name}
                    </option>
                  ))
                  : availableEquipment.map((item) => (
                    <option
                      key={item.id}
                      value={item.id}
                    >
                      {item.name} · {item.code}
                      {item.category
                        ? ` · ${item.category}`
                        : ""}
                    </option>
                  ))}
              </select>
            </div>
          </div>

          {/* PESAN JIKA DATA KOSONG */}
          {assigneeOptions.length === 0 && (
            <div className="mt-2 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2.5 text-xs text-amber-700">
              {assigneeType === "STAFF"
                ? "Belum ada akun Pengelola aktif yang dapat dipilih."
                : "Belum ada alat operasional aktif yang terdaftar pada kolam ini. Daftarkan alat operasional terlebih dahulu."}
            </div>
          )}

          <p className="mt-1.5 text-[11px] text-slate-500">
            Hanya satu jenis pelaksana yang dapat dipilih untuk
            setiap aktivitas: satu pengelola atau satu alat
            operasional.
          </p>
        </div>

        {activityType === "FOLLOW_UP" && <div className="md:col-span-2">
          <label className={labelClass}>Status Tindak Lanjut <span className="text-red-500">*</span></label>
          <div className="grid max-w-[680px] grid-cols-1 gap-2 sm:grid-cols-3">
            <button type="button" onClick={() => setStatus("PENDING")} aria-pressed={status === "PENDING"} className={`inline-flex h-11 items-center justify-center gap-2 rounded-lg border text-xs font-semibold transition ${status === "PENDING" ? "border-blue-500 bg-blue-50 text-blue-700 ring-1 ring-blue-100" : "border-slate-200 bg-white text-slate-600 hover:border-blue-300"}`}><Clock3 size={15} />Untuk Dilakukan</button>
            <button type="button" disabled={!assigneeId} onClick={() => setStatus("IN_PROGRESS")} aria-pressed={status === "IN_PROGRESS"} className={`inline-flex h-11 items-center justify-center gap-2 rounded-lg border text-xs font-semibold transition disabled:opacity-40 ${status === "IN_PROGRESS" ? "border-amber-500 bg-amber-50 text-amber-700 ring-1 ring-amber-100" : "border-slate-200 bg-white text-slate-600 hover:border-amber-300"}`}><Clock3 size={15} />Sedang Dilakukan</button>
            <button type="button" disabled={!assigneeId} onClick={() => setStatus("COMPLETED")} aria-pressed={status === "COMPLETED"} className={`inline-flex h-11 items-center justify-center gap-2 rounded-lg border text-xs font-semibold transition disabled:opacity-40 ${status === "COMPLETED" ? "border-emerald-500 bg-emerald-50 text-emerald-700 ring-1 ring-emerald-100" : "border-slate-200 bg-white text-slate-600 hover:border-emerald-300"}`}><CheckCircle2 size={15} />Selesai</button>
          </div>
        </div>}
        {(activityType !== "FOLLOW_UP" || status !== "PENDING") && <div className="md:col-span-2 rounded-lg border border-slate-200 bg-slate-50/70 p-4">
          <p className="mb-3 text-xs font-bold text-slate-800">{activityType === "FOLLOW_UP" ? "Waktu Pelaksanaan Tindak Lanjut" : "Informasi Pelaksanaan Aktivitas"}</p>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div><label className={labelClass}>Tanggal Pelaksanaan <span className="text-red-500">*</span></label><input type="date" name="performedDate" value={performedDate} onChange={(event) => setPerformedDate(event.target.value)} required className={inputClass} /></div>
            <div><label className={labelClass}>Jam Pelaksanaan <span className="text-red-500">*</span></label><input type="time" name="performedTime" value={performedTime} onChange={(event) => setPerformedTime(event.target.value)} required className={inputClass} /></div>
          </div>
          {activityType === "FOLLOW_UP" && status === "COMPLETED" && <div className="mt-3"><label className={labelClass}>Hasil Tindakan <span className="text-red-500">*</span></label><textarea name="result" required minLength={2} maxLength={5000} placeholder="Tuliskan hasil dan kondisi kolam setelah tindakan..." className={textareaClass} /></div>}
        </div>}
      </div>
    </section>

    <section className="rounded-xl border border-[#CBD3E7] bg-white p-5 shadow-sm">
      <SectionHeader number={2} title="Pengeluaran & Pemasukan Barang Operasional" description="Catat barang yang digunakan atau diterima untuk aktivitas ini." icon={<Package size={17} />} />
      <InventoryAllocationFields inventoryItems={inventoryItems} value={allocations} onChange={setAllocations} />
      <p className="mt-3 text-[11px] leading-relaxed text-slate-500">Barang keluar mengurangi stok, sedangkan barang masuk menambah stok. Perubahan stok diproses saat catatan aktivitas disimpan, dan jumlah barang keluar harus sesuai stok tersedia.</p>
    </section>

    <section className="rounded-xl border border-[#CBD3E7] bg-white p-5 shadow-sm">
      <SectionHeader number={3} title="Biaya Tambahan & Bukti Transaksi (Opsional)" description="Gunakan bagian ini jika aktivitas juga menimbulkan biaya operasional di luar mutasi stok." icon={<Wallet size={17} />} />
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        <div><label className={labelClass}>Kategori Pengeluaran</label><input name="expenseCategory" maxLength={100} placeholder="Contoh: BBM Genset / Transportasi" className={inputClass} /></div>
        <div><label className={labelClass}>Nominal Pengeluaran (Rp)</label><input type="number" name="expenseAmount" min="0" step="1" placeholder="0" className={inputClass} /></div>
        <div><label className={labelClass}>Tanggal Pengeluaran</label><input type="date" name="expenseDate" className={inputClass} /></div>
        <div><label className={labelClass}>Waktu Pengeluaran</label><input type="time" name="expenseTime" className={inputClass} /></div>
        <div className="md:col-span-2"><label className={labelClass}>Keterangan Pengeluaran</label><textarea name="expenseDescription" maxLength={5000} rows={2} placeholder="Keterangan biaya tambahan..." className={textareaClass} /></div>
        <div className="md:col-span-2"><label className={labelClass}>Bukti / Lampiran Transaksi</label><label className="flex min-h-20 cursor-pointer flex-col items-center justify-center gap-1 rounded-lg border border-dashed border-slate-300 bg-slate-50 p-4 text-center hover:border-blue-400 hover:bg-blue-50"><FileUp size={19} className="text-blue-600" /><span className="text-xs font-semibold text-slate-700">{receiptName || "Unggah bukti / struk"}</span><span className="text-[10px] text-slate-500">JPG, PNG, atau PDF · maksimal 5 MB</span><input type="file" name="receipt" accept="image/jpeg,image/png,application/pdf" className="sr-only" onChange={(event) => setReceiptName(event.target.files?.[0]?.name ?? "")} /></label>{receiptName && <p className="mt-2 flex items-center gap-1.5 text-xs text-emerald-700"><FileCheck size={14} />{receiptName}</p>}</div>
      </div>
    </section>

    <div className="sticky bottom-0 z-20 -mx-2 rounded-xl border border-[#CBD3E7] bg-white/95 p-3 shadow-[0_-5px_20px_rgba(15,23,42,0.06)] backdrop-blur sm:mx-0 sm:px-4">
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <Link href="/operations" className="inline-flex items-center gap-2 text-sm font-medium text-slate-500 hover:text-blue-600"><ArrowLeft size={16} />Batal</Link>
        <SubmitButtons />
      </div>
    </div>
  </form>;
}
