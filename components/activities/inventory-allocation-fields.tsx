
"use client";

import { useState } from "react";
import {
  Plus,
  Trash2,
  Package,
  ArrowDownToLine,
  ArrowUpFromLine,
} from "lucide-react";

export type InventoryAllocation = {
  itemId: string;
  type: "IN" | "OUT";
  quantity: string;
  note: string;
};

type InventoryOption = {
  id: string;
  name: string;
  unit: string;
  currentStock: number;
};

type Props = {
  items: InventoryOption[];
  defaultValue?: InventoryAllocation[];
};

const emptyRow = (): InventoryAllocation => ({
  itemId: "",
  type: "OUT",
  quantity: "",
  note: "",
});

export function InventoryAllocationFields({
  items,
  defaultValue = [],
}: Props) {
  const [rows, setRows] = useState<InventoryAllocation[]>(
    defaultValue.length ? defaultValue : []
  );

  function updateRow(
    index: number,
    field: keyof InventoryAllocation,
    value: string
  ) {
    setRows((current) =>
      current.map((row, i) =>
        i === index ? { ...row, [field]: value } : row
      )
    );
  }

  function removeRow(index: number) {
    setRows((current) => current.filter((_, i) => i !== index));
  }

  const selectedItems = rows
    .map((row) => row.itemId)
    .filter(Boolean);

  const serializedRows = rows.filter(
    (row) => row.itemId && row.quantity.trim()
  );

  return (
    <section className="rounded-xl border border-[#DCE2EC] bg-white p-4 sm:p-5">
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <div>
          <div className="flex items-center gap-2">
            <Package size={18} className="text-blue-600" />

            <h3 className="text-sm font-bold text-slate-800">
              Pengeluaran & Pemasukan Barang Operasional
            </h3>
          </div>

          <p className="mt-1 text-xs text-slate-500">
            Catat barang yang digunakan atau diterima dalam aktivitas ini.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setRows((current) => [...current, emptyRow()])}
          className="inline-flex h-9 items-center justify-center gap-2 rounded-lg border border-blue-200 px-3 text-xs font-semibold text-blue-700 hover:bg-blue-50"
        >
          <Plus size={15} />
          Tambah Barang
        </button>
      </div>

      <input
        type="hidden"
        name="inventoryMovements"
        value={JSON.stringify(serializedRows)}
      />

      {rows.length === 0 ? (
        <div className="mt-5 rounded-xl border border-dashed border-slate-200 px-4 py-9 text-center">
          <Package
            size={27}
            className="mx-auto text-slate-300"
          />

          <p className="mt-3 text-xs font-semibold text-slate-600">
            Belum ada alokasi barang
          </p>

          <p className="mt-1 text-[11px] text-slate-400">
            Klik Tambah Barang untuk mencatat pemakaian atau pemasukan.
          </p>
        </div>
      ) : (
        <div className="mt-5 space-y-3">
          {rows.map((row, index) => {
            const item = items.find(
              (option) => option.id === row.itemId
            );

            return (
              <div
                key={index}
                className="rounded-xl border border-slate-200 bg-slate-50/60 p-3 sm:p-4"
              >
                <div className="mb-3 flex items-center justify-between">
                  <span className="text-xs font-bold text-slate-700">
                    Barang #{index + 1}
                  </span>

                  <button
                    type="button"
                    onClick={() => removeRow(index)}
                    aria-label={`Hapus barang ${index + 1}`}
                    className="rounded-lg p-2 text-red-500 hover:bg-red-50"
                  >
                    <Trash2 size={15} />
                  </button>
                </div>

                <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                  <div>
                    <label className="mb-1.5 block text-[11px] font-semibold text-slate-600">
                      Jenis Alokasi
                    </label>

                    <select
                      value={row.type}
                      onChange={(e) =>
                        updateRow(index, "type", e.target.value)
                      }
                      className="h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-xs outline-none focus:border-blue-500"
                    >
                      <option value="OUT">
                        Pengeluaran (Pemakaian)
                      </option>

                      <option value="IN">
                        Pemasukan (Barang Masuk)
                      </option>
                    </select>
                  </div>

                  <div>
                    <label className="mb-1.5 block text-[11px] font-semibold text-slate-600">
                      Nama Barang
                    </label>

                    <select
                      value={row.itemId}
                      required
                      onChange={(e) =>
                        updateRow(index, "itemId", e.target.value)
                      }
                      className="h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-xs outline-none focus:border-blue-500"
                    >
                      <option value="">
                        Pilih barang persediaan
                      </option>

                      {items.map((option) => {
                        const usedElsewhere = rows.some(
                          (other, otherIndex) =>
                            otherIndex !== index &&
                            other.itemId === option.id
                        );

                        return (
                          <option
                            key={option.id}
                            value={option.id}
                            disabled={usedElsewhere}
                          >
                            {option.name}
                          </option>
                        );
                      })}
                    </select>
                  </div>

                  <div>
                    <label className="mb-1.5 block text-[11px] font-semibold text-slate-600">
                      Jumlah
                    </label>

                    <div className="flex gap-2">
                      <input
                        type="number"
                        min="0.001"
                        step="0.001"
                        required
                        value={row.quantity}
                        onChange={(e) =>
                          updateRow(index, "quantity", e.target.value)
                        }
                        placeholder="0"
                        className="h-10 min-w-0 flex-1 rounded-lg border border-slate-200 bg-white px-3 text-xs outline-none focus:border-blue-500"
                      />

                      <div className="flex h-10 min-w-[76px] items-center justify-center rounded-lg border border-slate-200 bg-white px-2 text-xs text-slate-500">
                        {item?.unit ?? "Satuan"}
                      </div>
                    </div>
                  </div>

                  <div>
                    <label className="mb-1.5 block text-[11px] font-semibold text-slate-600">
                      Keterangan
                    </label>

                    <input
                      value={row.note}
                      onChange={(e) =>
                        updateRow(index, "note", e.target.value)
                      }
                      maxLength={500}
                      placeholder="Contoh: Pakan pagi kolam"
                      className="h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-xs outline-none focus:border-blue-500"
                    />
                  </div>
                </div>

                {item && (
                  <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-lg bg-white px-3 py-2 text-[11px]">
                    <span className="text-slate-500">
                      Sisa stok saat ini
                    </span>

                    <span className="font-bold text-slate-700">
                      {new Intl.NumberFormat("id-ID", {
                        maximumFractionDigits: 3,
                      }).format(item.currentStock)}{" "}
                      {item.unit}
                    </span>
                  </div>
                )}

                <div className="mt-3 flex items-center gap-2 text-[10px] text-slate-500">
                  {row.type === "OUT" ? (
                    <>
                      <ArrowUpFromLine size={13} className="text-red-500" />
                      Stok akan berkurang ketika aktivitas disubmit.
                    </>
                  ) : (
                    <>
                      <ArrowDownToLine size={13} className="text-green-600" />
                      Stok akan bertambah ketika aktivitas disubmit.
                    </>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      <div className="mt-4 rounded-lg border border-blue-100 bg-blue-50 p-3 text-[11px] leading-5 text-blue-800">
        Mutasi barang akan terhubung otomatis dengan aktivitas dan kolam
        sasaran. Penyimpanan draft tidak mengubah stok persediaan.
      </div>
    </section>
  );
}
