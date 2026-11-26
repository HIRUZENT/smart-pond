
"use client";

import {
  Package,
  Plus,
  Trash2,
  ArrowDownToLine,
  ArrowUpFromLine,
  AlertTriangle,
  Boxes,
} from "lucide-react";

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
};

type InventoryAllocationFieldsProps = {
  inventoryItems: InventoryItemOption[];
  value: InventoryAllocationValue[];
  onChange: (value: InventoryAllocationValue[]) => void;
  disabled?: boolean;
};

const inputClass =
  "h-11 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm text-slate-700 outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-100 disabled:bg-slate-50";

const labelClass =
  "mb-2 block text-xs font-semibold text-slate-600";

function formatNumber(value: number) {
  return new Intl.NumberFormat("id-ID", {
    maximumFractionDigits: 3,
  }).format(value);
}

export function InventoryAllocationFields({
  inventoryItems,
  value,
  onChange,
  disabled = false,
}: InventoryAllocationFieldsProps) {
  function addAllocation() {
    if (value.length >= 30) return;

    onChange([
      ...value,
      {
        itemId: "",
        type: "OUT",
        quantity: "",
        note: "",
      },
    ]);
  }

  function updateAllocation(
    index: number,
    changes: Partial<InventoryAllocationValue>
  ) {
    onChange(
      value.map((allocation, i) =>
        i === index
          ? { ...allocation, ...changes }
          : allocation
      )
    );
  }

  function removeAllocation(index: number) {
    onChange(value.filter((_, i) => i !== index));
  }

  const incomingCount = value.filter(
    (item) => item.type === "IN"
  ).length;

  const outgoingCount = value.filter(
    (item) => item.type === "OUT"
  ).length;

  // Hanya kirim baris yang sudah lengkap.
  // Ini juga memungkinkan penyimpanan draft tanpa
  // membawa baris alokasi yang masih kosong.
  const submittedAllocations = value.filter(
    (item) =>
      item.itemId !== "" &&
      item.quantity.trim() !== "" &&
      Number(item.quantity) > 0
  );

  return (
    <section className="overflow-hidden rounded-xl border border-slate-200 bg-white">
      {/* HEADER */}
      <div className="flex flex-col gap-3 border-b border-slate-100 px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-blue-50 text-blue-600">
            <Package size={20} />
          </div>

          <div>
            <h3 className="text-sm font-bold text-slate-800">
              Persediaan Terkait Aktivitas
            </h3>

            <p className="mt-1 text-xs text-slate-500">
              Catat barang masuk atau pemakaian barang.
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={addAllocation}
          disabled={
            disabled ||
            inventoryItems.length === 0 ||
            value.length >= 30
          }
          className="inline-flex h-10 items-center justify-center gap-2 rounded-lg bg-[#0754CC] px-4 text-xs font-semibold text-white transition hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-50"
        >
          <Plus size={16} />
          Tambah Barang
        </button>
      </div>

      <div className="space-y-4 p-5">
        {/* SUMMARY */}
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
          <div className="rounded-lg border border-slate-100 bg-slate-50 p-3">
            <p className="text-[11px] text-slate-500">
              Total Barang
            </p>

            <p className="mt-1 text-lg font-bold text-slate-800">
              {value.length}
            </p>
          </div>

          <div className="rounded-lg border border-green-100 bg-green-50 p-3">
            <div className="flex items-center gap-1.5 text-green-700">
              <ArrowDownToLine size={13} />
              <p className="text-[11px]">
                Barang Masuk
              </p>
            </div>

            <p className="mt-1 text-lg font-bold text-green-700">
              {incomingCount}
            </p>
          </div>

          <div className="col-span-2 rounded-lg border border-red-100 bg-red-50 p-3 sm:col-span-1">
            <div className="flex items-center gap-1.5 text-red-700">
              <ArrowUpFromLine size={13} />
              <p className="text-[11px]">
                Barang Keluar
              </p>
            </div>

            <p className="mt-1 text-lg font-bold text-red-700">
              {outgoingCount}
            </p>
          </div>
        </div>

        {/* EMPTY INVENTORY */}
        {inventoryItems.length === 0 && (
          <div className="rounded-lg border border-dashed border-slate-300 bg-slate-50 px-4 py-8 text-center">
            <Boxes
              size={30}
              className="mx-auto text-slate-400"
            />

            <p className="mt-3 text-sm font-semibold text-slate-700">
              Belum ada barang persediaan
            </p>

            <p className="mt-1 text-xs text-slate-500">
              Tambahkan barang terlebih dahulu melalui
              halaman Kelola Stok.
            </p>

            <a
              href="/inventory"
              className="mt-3 inline-flex text-xs font-semibold text-blue-600 hover:underline"
            >
              Buka Kelola Stok
            </a>
          </div>
        )}

        {/* EMPTY ALLOCATION */}
        {inventoryItems.length > 0 && value.length === 0 && (
          <div className="rounded-lg border border-dashed border-slate-300 px-4 py-8 text-center">
            <Package
              size={30}
              className="mx-auto text-slate-400"
            />

            <p className="mt-3 text-sm font-semibold text-slate-700">
              Belum ada persediaan yang dicatat
            </p>

            <p className="mt-1 text-xs text-slate-500">
              Tambahkan barang jika aktivitas ini melibatkan
              perubahan stok.
            </p>

            <button
              type="button"
              onClick={addAllocation}
              disabled={disabled}
              className="mt-4 inline-flex items-center gap-2 text-xs font-semibold text-blue-600 hover:text-blue-800"
            >
              <Plus size={15} />
              Tambahkan Barang
            </button>
          </div>
        )}

        {/* ALLOCATION ROWS */}
        {value.map((allocation, index) => {
          const selectedItem = inventoryItems.find(
            (item) => item.id === allocation.itemId
          );

          const isIncoming = allocation.type === "IN";

          const insufficientStock =
            !isIncoming &&
            selectedItem !== undefined &&
            allocation.quantity !== "" &&
            Number(allocation.quantity) >
              selectedItem.currentStock;

          const lowStock =
            selectedItem !== undefined &&
            selectedItem.currentStock <=
              selectedItem.minimumStock;

          const duplicateItem = value.some(
            (item, i) =>
              i !== index &&
              item.itemId !== "" &&
              item.itemId === allocation.itemId
          );

          return (
            <div
              key={index}
              className="rounded-xl border border-slate-200 bg-white p-4"
            >
              {/* ROW HEADER */}
              <div className="mb-4 flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-blue-50 text-xs font-bold text-blue-700">
                    {index + 1}
                  </span>

                  <span className="text-xs font-bold text-slate-700">
                    Barang {index + 1}
                  </span>
                </div>

                <button
                  type="button"
                  onClick={() => removeAllocation(index)}
                  disabled={disabled}
                  aria-label={`Hapus barang ${index + 1}`}
                  className="rounded-lg p-2 text-slate-400 transition hover:bg-red-50 hover:text-red-600 disabled:opacity-50"
                >
                  <Trash2 size={16} />
                </button>
              </div>

              <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                {/* ITEM */}
                <div className="md:col-span-2">
                  <label className={labelClass}>
                    Nama Barang
                    <span className="ml-1 text-red-500">*</span>
                  </label>

                  <select
                    value={allocation.itemId}
                    onChange={(e) =>
                      updateAllocation(index, {
                        itemId: e.target.value,
                      })
                    }
                    disabled={disabled}
                    required
                    className={inputClass}
                  >
                    <option value="">
                      Pilih barang persediaan
                    </option>

                    {inventoryItems.map((item) => {
                      const alreadySelected = value.some(
                        (row, i) =>
                          i !== index &&
                          row.itemId === item.id
                      );

                      return (
                        <option
                          key={item.id}
                          value={item.id}
                          disabled={alreadySelected}
                        >
                          {item.name} — Stok:{" "}
                          {formatNumber(item.currentStock)}{" "}
                          {item.unit}
                        </option>
                      );
                    })}
                  </select>

                  {duplicateItem && (
                    <p className="mt-1 text-xs text-red-600">
                      Barang ini sudah dipilih pada baris lain.
                    </p>
                  )}
                </div>

                {/* MOVEMENT TYPE */}
                <div>
                  <label className={labelClass}>
                    Jenis Mutasi
                    <span className="ml-1 text-red-500">*</span>
                  </label>

                  <select
                    value={allocation.type}
                    onChange={(e) =>
                      updateAllocation(index, {
                        type: e.target.value as "IN" | "OUT",
                      })
                    }
                    disabled={disabled}
                    className={inputClass}
                  >
                    <option value="OUT">
                      Barang Keluar
                    </option>

                    <option value="IN">
                      Barang Masuk
                    </option>
                  </select>
                </div>

                {/* QUANTITY */}
                <div>
                  <label className={labelClass}>
                    Jumlah
                    <span className="ml-1 text-red-500">*</span>
                  </label>

                  <div className="relative">
                    <input
                      type="number"
                      min="0.001"
                      step="0.001"
                      max={
                        !isIncoming && selectedItem
                          ? selectedItem.currentStock
                          : undefined
                      }
                      value={allocation.quantity}
                      onChange={(e) =>
                        updateAllocation(index, {
                          quantity: e.target.value,
                        })
                      }
                      disabled={disabled}
                      required
                      placeholder="Contoh: 10"
                      className={`${inputClass} pr-16`}
                    />

                    {selectedItem && (
                      <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-xs text-slate-400">
                        {selectedItem.unit}
                      </span>
                    )}
                  </div>
                </div>

                {/* STOCK INFORMATION */}
                {selectedItem && (
                  <div className="md:col-span-2">
                    <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-slate-50 px-3 py-3">
                      <div>
                        <p className="text-[11px] text-slate-500">
                          Stok tersedia saat ini
                        </p>

                        <p className="mt-1 text-sm font-bold text-slate-800">
                          {formatNumber(
                            selectedItem.currentStock
                          )}{" "}
                          <span className="text-xs font-normal text-slate-500">
                            {selectedItem.unit}
                          </span>
                        </p>
                      </div>

                      <div className="text-right">
                        <p className="text-[11px] text-slate-500">
                          Batas minimum
                        </p>

                        <p className="mt-1 text-sm font-semibold text-slate-700">
                          {formatNumber(
                            selectedItem.minimumStock
                          )}{" "}
                          {selectedItem.unit}
                        </p>
                      </div>
                    </div>

                    {lowStock && (
                      <div className="mt-2 flex items-start gap-2 rounded-lg bg-amber-50 p-3 text-xs text-amber-700">
                        <AlertTriangle
                          size={15}
                          className="mt-0.5 shrink-0"
                        />

                        <p>
                          Stok barang sudah mencapai atau
                          berada di bawah batas minimum.
                        </p>
                      </div>
                    )}

                    {insufficientStock && (
                      <div className="mt-2 flex items-start gap-2 rounded-lg bg-red-50 p-3 text-xs text-red-700">
                        <AlertTriangle
                          size={15}
                          className="mt-0.5 shrink-0"
                        />

                        <p>
                          Jumlah barang keluar melebihi
                          stok tersedia. Stok saat ini hanya{" "}
                          {formatNumber(
                            selectedItem.currentStock
                          )}{" "}
                          {selectedItem.unit}.
                        </p>
                      </div>
                    )}
                  </div>
                )}

                {/* NOTE */}
                <div className="md:col-span-2">
                  <label className={labelClass}>
                    Keterangan
                    <span className="ml-1 font-normal text-slate-400">
                      (Opsional)
                    </span>
                  </label>

                  <textarea
                    value={allocation.note}
                    onChange={(e) =>
                      updateAllocation(index, {
                        note: e.target.value,
                      })
                    }
                    disabled={disabled}
                    maxLength={500}
                    rows={2}
                    placeholder="Contoh: Pemakaian pakan untuk kolam..."
                    className="w-full resize-y rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-sm text-slate-700 outline-none transition placeholder:text-slate-400 focus:border-blue-500 focus:ring-2 focus:ring-blue-100 disabled:bg-slate-50"
                  />
                </div>
              </div>
            </div>
          );
        })}

        {/* MAXIMUM INFO */}
        {value.length >= 30 && (
          <p className="text-xs text-amber-600">
            Maksimal 30 barang dalam satu aktivitas.
          </p>
        )}

        {/* FOOTER INFO */}
        {value.length > 0 && (
          <div className="rounded-lg border border-blue-100 bg-blue-50 p-3">
            <p className="text-xs leading-relaxed text-blue-800">
              <strong>Informasi:</strong> Mutasi persediaan
              akan dicatat bersama aktivitas. Barang keluar
              hanya dapat diproses apabila stok mencukupi.
              Satuan mengikuti satuan barang yang terdaftar
              pada katalog persediaan.
            </p>
          </div>
        )}

        {/* SERVER ACTION PAYLOAD */}
        <input
          type="hidden"
          name="inventoryAllocations"
          value={JSON.stringify(submittedAllocations)}
        />
      </div>
    </section>
  );
}
