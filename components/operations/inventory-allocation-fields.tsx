"use client";

import { useMemo } from "react";
import { ArrowDownToLine, ArrowUpFromLine, Plus, Trash2, AlertTriangle } from "lucide-react";

export type InventoryItemOption = {
  id: string;
  name: string;
  unit: string;
  currentStock: number;
  minimumStock: number;
};

export type InventoryAllocationValue = {
  itemId: string;
  type: "IN" | "OUT";
  quantity: string;
  note: string;
  receiptName?: string;
  receiptKey: string;
};

type Props = {
  inventoryItems: InventoryItemOption[];
  value: InventoryAllocationValue[];
  onChange: (value: InventoryAllocationValue[]) => void;
  disabled?: boolean;
};

const inputClass = "h-10 w-full min-w-0 rounded-md border border-slate-200 bg-white px-2.5 text-xs text-slate-700 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100 disabled:bg-slate-50";
const labelClass = "mb-1.5 block text-[10px] font-semibold text-slate-500";
const number = (value: number) => new Intl.NumberFormat("id-ID", { maximumFractionDigits: 3 }).format(value);

function FileUploadIcon() {
  return <span aria-hidden="true" className="text-[12px]">↑</span>;
}

export function InventoryAllocationFields({ inventoryItems, value, onChange, disabled = false }: Props) {
  const submitted = useMemo(() => value
    .map((row, sourceIndex) => ({
      itemId: row.itemId,
      type: row.type,
      quantity: row.quantity,
      note: row.note,
      sourceIndex,
      receiptKey: row.receiptKey,
    }))
    .filter((row) => row.itemId && row.quantity.trim() && Number(row.quantity) > 0), [value]);

  function addRow() {
    if (value.length >= 30) return;
    onChange([...value, { itemId: "", type: "OUT", quantity: "", note: "", receiptName: "", receiptKey: crypto.randomUUID() }]);
  }

  function updateRow(index: number, changes: Partial<InventoryAllocationValue>) {
    onChange(value.map((row, rowIndex) => rowIndex === index ? { ...row, ...changes } : row));
  }

  function removeRow(index: number) {
    onChange(value.filter((_, rowIndex) => rowIndex !== index));
  }

  return <div className="rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] p-3 sm:p-4">
    <div className="mb-3 hidden grid-cols-[1.15fr_1.5fr_.55fr_.7fr_1.2fr_36px] gap-2 px-2 lg:grid">
      {["Jenis Alokasi", "Nama Barang", "Satuan", "Jumlah", "Bukti / Lampiran", ""].map((label, index) => <span key={index} className="text-[10px] font-semibold text-slate-500">{label}</span>)}
    </div>

    {inventoryItems.length === 0 && <div className="mb-3 rounded-lg border border-dashed border-slate-300 bg-white p-6 text-center"><p className="text-sm font-semibold text-slate-700">Belum ada barang persediaan</p><p className="mt-1 text-xs text-slate-500">Tambahkan barang melalui halaman Kelola Stok terlebih dahulu.</p><a href="/inventory" className="mt-2 inline-block text-xs font-semibold text-blue-600 hover:underline">Buka Kelola Stok</a></div>}

    <div className="space-y-2.5">
      {value.map((row, index) => {
        const item = inventoryItems.find((option) => option.id === row.itemId);
        const outgoing = row.type === "OUT";
        const insufficient = Boolean(outgoing && item && row.quantity && Number(row.quantity) > item.currentStock);
        const duplicate = Boolean(row.itemId && value.some((other, otherIndex) => otherIndex !== index && other.itemId === row.itemId));
        return <div key={index} className="rounded-lg border border-[#CBD3E7] bg-white p-3">
          <div className="mb-2 flex items-center justify-between lg:hidden"><span className="text-xs font-bold text-slate-700">Barang {index + 1}</span><button type="button" onClick={() => removeRow(index)} disabled={disabled} aria-label={`Hapus barang ${index + 1}`} className="rounded p-1.5 text-slate-400 hover:bg-red-50 hover:text-red-600 disabled:opacity-40"><Trash2 size={15} /></button></div>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-[1.15fr_1.5fr_.55fr_.7fr_1.2fr_36px] lg:items-end">
            <div><label className={`${labelClass} lg:hidden`}>Jenis Alokasi</label><select value={row.type} onChange={(event) => updateRow(index, { type: event.target.value as "IN" | "OUT" })} disabled={disabled} className={inputClass}><option value="OUT">Pengeluaran (Pemakaian)</option><option value="IN">Pemasukan (Barang Masuk)</option></select></div>
            <div><label className={`${labelClass} lg:hidden`}>Nama Barang</label><select value={row.itemId} onChange={(event) => updateRow(index, { itemId: event.target.value })} disabled={disabled || inventoryItems.length === 0} className={inputClass}><option value="">Pilih barang...</option>{inventoryItems.map((option) => <option key={option.id} value={option.id}>{option.name}</option>)}</select>{duplicate && <p className="mt-1 text-[10px] text-red-600">Barang sudah dipilih pada baris lain.</p>}</div>
            <div><label className={`${labelClass} lg:hidden`}>Satuan</label><div className="flex h-10 items-center rounded-md bg-slate-100 px-2.5 text-xs font-semibold text-slate-600">{item?.unit ?? "-"}</div></div>
            <div><label className={`${labelClass} lg:hidden`}>Jumlah</label><input type="number" min="0.001" step="0.001" value={row.quantity} onChange={(event) => updateRow(index, { quantity: event.target.value })} disabled={disabled} placeholder="0" className={inputClass} /></div>
            <div><label className={`${labelClass} lg:hidden`}>Bukti / Lampiran</label><label className="flex h-10 cursor-pointer items-center justify-center gap-1.5 rounded-md border border-dashed border-blue-200 bg-blue-50/50 px-2 text-center text-[10px] font-semibold text-blue-700 hover:bg-blue-50"><FileUploadIcon />{row.receiptName ? <span className="max-w-[130px] truncate">{row.receiptName}</span> : "Unggah Bukti / Struk"}<input type="file" name={`allocationReceipt_${row.receiptKey}`} accept="image/jpeg,image/png,application/pdf" disabled={disabled} className="sr-only" onChange={(event) => updateRow(index, { receiptName: event.target.files?.[0]?.name ?? "" })} /></label></div>
            <div className="hidden justify-center lg:flex"><button type="button" onClick={() => removeRow(index)} disabled={disabled} aria-label={`Hapus barang ${index + 1}`} className="inline-flex h-10 w-9 items-center justify-center rounded-md text-slate-400 hover:bg-red-50 hover:text-red-600 disabled:opacity-40"><Trash2 size={15} /></button></div>
          </div>
          <div className="mt-2"><label className={`${labelClass} lg:hidden`}>Keterangan (opsional)</label><input value={row.note} onChange={(event) => updateRow(index, { note: event.target.value })} disabled={disabled} maxLength={500} placeholder="Keterangan penggunaan / penerimaan barang (opsional)" className="h-9 w-full rounded-md border border-slate-200 px-2.5 text-[11px] text-slate-700 outline-none focus:border-blue-500" /></div>
          {item && <div className="mt-2 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-2 text-[10px] text-slate-500"><span>Stok tersedia: <strong className="text-slate-700">{number(item.currentStock)} {item.unit}</strong> · Batas minimum: {number(item.minimumStock)} {item.unit}</span>{insufficient && <span className="inline-flex items-center gap-1 font-semibold text-red-600"><AlertTriangle size={12} />Stok tidak mencukupi</span>}</div>}
        </div>;
      })}
    </div>

    <div className="mt-3 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
      <button type="button" onClick={addRow} disabled={disabled || inventoryItems.length === 0 || value.length >= 30} className="inline-flex h-9 items-center justify-center gap-1.5 self-start rounded-md border border-blue-200 bg-white px-3 text-xs font-semibold text-blue-700 hover:bg-blue-50 disabled:opacity-40"><Plus size={14} />Tambah Barang</button>
      <div className="flex flex-wrap gap-3 text-[10px] text-slate-500"><span className="inline-flex items-center gap-1"><ArrowUpFromLine size={12} className="text-red-500" />Keluar: {value.filter((row) => row.type === "OUT").length}</span><span className="inline-flex items-center gap-1"><ArrowDownToLine size={12} className="text-emerald-600" />Masuk: {value.filter((row) => row.type === "IN").length}</span><span>{value.length}/30 baris</span></div>
    </div>
    {value.length > 0 && <p className="mt-3 rounded-md border border-blue-100 bg-blue-50 p-2.5 text-[10px] leading-relaxed text-blue-800">Mutasi stok diproses dalam transaksi yang sama dengan penyimpanan aktivitas. Barang keluar hanya dapat disimpan jika stok mencukupi. Bukti per barang disimpan saat aktivitas dikirim; pada mode draf, rancangan jumlah dan jenis alokasi disimpan tanpa memutasi stok atau melampirkan file.</p>}
    <input type="hidden" name="inventoryAllocations" value={JSON.stringify(submitted)} />
  </div>;
}
