
"use client";

import Link from "next/link";

import {
  useActionState,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";

import { useRouter } from "next/navigation";

import {
  Search,
  Plus,
  Package,
  Pencil,
  Eye,
  X,
  Boxes,
  AlertTriangle,
  CheckCircle2,
  Ban,
  LoaderCircle,
} from "lucide-react";

import {
  addInventoryItemAction,
  updateInventoryItemAction,
  type InventoryActionState,
} from "@/app/(protected)/inventory/actions";

// =============================================
// TYPES
// =============================================

type InventoryItem = {
  id: string;
  name: string;
  unit: string;
  currentStock: number;
  minimumStock: number;
  updatedAt: string;
};

type InventoryOverviewProps = {
  items: InventoryItem[];
  role: string;
};

type FilterType =
  | "ALL"
  | "SAFE"
  | "LOW"
  | "EMPTY";

const initialState: InventoryActionState = {
  error: null,
  success: null,
};

const fieldClass =
  "h-10 w-full rounded-lg border border-[#D5DCE8] bg-white px-3 text-sm text-slate-700 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100";

// =============================================
// FORMAT NUMBER
// =============================================

function formatNumber(value: number) {
  return new Intl.NumberFormat("id-ID", {
    maximumFractionDigits: 3,
  }).format(value);
}

// =============================================
// STOCK STATUS
// =============================================

function getStatus(item: InventoryItem) {
  if (item.currentStock <= 0) {
    return "EMPTY";
  }

  if (
    item.currentStock <= item.minimumStock
  ) {
    return "LOW";
  }

  return "SAFE";
}

function StatusBadge({
  status,
}: {
  status: string;
}) {
  if (status === "EMPTY") {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-full bg-red-50 px-3 py-1 text-[11px] font-semibold text-red-600">
        <Ban size={12} />
        Habis
      </span>
    );
  }

  if (status === "LOW") {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-50 px-3 py-1 text-[11px] font-semibold text-amber-700">
        <AlertTriangle size={12} />
        Stok Rendah
      </span>
    );
  }

  return (
    <span className="inline-flex items-center gap-1.5 rounded-full bg-green-50 px-3 py-1 text-[11px] font-semibold text-green-700">
      <CheckCircle2 size={12} />
      Aman
    </span>
  );
}

// =============================================
// MODAL
// =============================================

function Modal({
  title,
  subtitle,
  onClose,
  children,
}: {
  title: string;
  subtitle: string;
  onClose: () => void;
  children: ReactNode;
}) {
  return (
    <div
      className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-950/40 p-4"
      onMouseDown={(event) => {
        if (
          event.target === event.currentTarget
        ) {
          onClose();
        }
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        className="w-full max-w-[480px] overflow-hidden rounded-2xl bg-white shadow-2xl"
      >
        <div className="flex items-start justify-between border-b border-slate-100 px-6 py-5">
          <div>
            <h2 className="text-base font-bold text-slate-800">
              {title}
            </h2>

            <p className="mt-1 text-xs text-slate-500">
              {subtitle}
            </p>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup modal"
            className="rounded-lg p-2 text-slate-400 hover:bg-slate-100"
          >
            <X size={18} />
          </button>
        </div>

        <div className="px-6 py-5">
          {children}
        </div>
      </div>
    </div>
  );
}

// =============================================
// ITEM FORM
// =============================================

function ItemForm({
  item,
  onClose,
}: {
  item: InventoryItem | null;
  onClose: () => void;
}) {
  const router = useRouter();

  const action = item
    ? updateInventoryItemAction
    : addInventoryItemAction;

  const [state, formAction, pending] =
    useActionState(action, initialState);

  const [unit, setUnit] = useState(
    item?.unit ?? ""
  );

  const unitChanged =
    !!item && unit.trim() !== item.unit;

  useEffect(() => {
    if (state.success) {
      router.refresh();
    }
  }, [state.success, router]);

  return (
    <Modal
      title={
        item ? "Edit Barang" : "Tambah Barang"
      }
      subtitle="Tetapkan identitas barang persediaan."
      onClose={onClose}
    >
      <form
        action={formAction}
        className="space-y-4"
      >
        {item && (
          <input
            type="hidden"
            name="id"
            value={item.id}
          />
        )}

        {/* NAMA BARANG */}

        <div>
          <label className="mb-1.5 block text-xs font-semibold text-slate-700">
            Nama Barang
            <span className="text-red-500">
              {" "}*
            </span>
          </label>

          <input
            name="name"
            required
            minLength={2}
            maxLength={120}
            defaultValue={item?.name ?? ""}
            placeholder="Contoh: Pakan Pelet"
            className={fieldClass}
          />
        </div>

        {/* SATUAN */}

        <div>
          <label className="mb-1.5 block text-xs font-semibold text-slate-700">
            Satuan
            <span className="text-red-500">
              {" "}*
            </span>
          </label>

          <input
            name="unit"
            required
            maxLength={30}
            value={unit}
            onChange={(event) =>
              setUnit(event.target.value)
            }
            placeholder="Contoh: Kg, Liter, Botol"
            className={fieldClass}
          />
        </div>

        {/* MINIMUM STOCK */}

        <div>
          <label className="mb-1.5 block text-xs font-semibold text-slate-700">
            Batas Minimum Stok
          </label>

          <input
            name="minimumStock"
            type="number"
            min="0"
            step="0.001"
            required
            defaultValue={
              item?.minimumStock ?? "0"
            }
            className={fieldClass}
          />

          <p className="mt-1.5 text-[11px] text-slate-400">
            Sistem akan menandai barang ketika
            stok mencapai atau berada di bawah
            batas minimum.
          </p>
        </div>

        {/* UNIT CHANGE CONFIRMATION */}

        {unitChanged && (
          <label className="flex items-start gap-2 rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs leading-5 text-amber-800">
            <input
              type="checkbox"
              name="confirmUnitChange"
              required
              className="mt-1"
            />

            <span>
              Saya memahami bahwa perubahan
              satuan tidak melakukan konversi
              otomatis. Angka stok saat ini akan
              menggunakan satuan baru, sedangkan
              histori lama tetap menggunakan
              satuan yang tersimpan pada saat
              mutasi.
            </span>
          </label>
        )}

        {/* NEW ITEM INFORMATION */}

        {!item && (
          <div className="rounded-lg border border-blue-100 bg-blue-50 p-3 text-xs leading-5 text-blue-800">
            Barang baru akan dimulai dengan stok
            0.000. Penambahan stok awal dilakukan
            melalui pencatatan aktivitas
            operasional.
          </div>
        )}

        {/* ERROR */}

        {state.error && (
          <div
            role="alert"
            className="rounded-lg bg-red-50 p-3 text-xs text-red-700"
          >
            {state.error}
          </div>
        )}

        {/* SUCCESS */}

        {state.success && (
          <div
            role="status"
            className="rounded-lg bg-green-50 p-3 text-xs text-green-700"
          >
            {state.success}
          </div>
        )}

        {/* BUTTONS */}

        <div className="flex justify-end gap-2 border-t border-slate-100 pt-4">
          <button
            type="button"
            onClick={onClose}
            className="h-10 rounded-lg border border-slate-200 px-4 text-xs font-semibold text-slate-600 hover:bg-slate-50"
          >
            Batal
          </button>

          <button
            type="submit"
            disabled={pending}
            className="inline-flex h-10 items-center gap-2 rounded-lg bg-[#0754CC] px-5 text-xs font-semibold text-white hover:bg-blue-700 disabled:opacity-50"
          >
            {pending && (
              <LoaderCircle
                size={14}
                className="animate-spin"
              />
            )}

            {pending
              ? "Menyimpan..."
              : "Simpan Barang"}
          </button>
        </div>
      </form>
    </Modal>
  );
}

// =============================================
// MAIN COMPONENT
// =============================================

export function InventoryOverview({
  items,
  role,
}: InventoryOverviewProps) {
  const isManager =
    role === "ADMIN" ||
    role === "PENGELOLA";

  const [search, setSearch] = useState("");

  const [filter, setFilter] =
    useState<FilterType>("ALL");

  const [modal, setModal] = useState<
    "ADD" | "EDIT" | null
  >(null);

  const [selectedItem, setSelectedItem] =
    useState<InventoryItem | null>(null);

  // ===========================================
  // SUMMARY
  // ===========================================

  const safeCount = items.filter(
    (item) => getStatus(item) === "SAFE"
  ).length;

  const lowCount = items.filter(
    (item) => getStatus(item) === "LOW"
  ).length;

  const emptyCount = items.filter(
    (item) => getStatus(item) === "EMPTY"
  ).length;

  // ===========================================
  // FILTER
  // ===========================================

  const filteredItems = useMemo(() => {
    return items.filter((item) => {
      const matchesSearch = item.name
        .toLowerCase()
        .includes(search.toLowerCase());

      const status = getStatus(item);

      const matchesFilter =
        filter === "ALL" ||
        (filter === "SAFE" &&
          status === "SAFE") ||
        (filter === "LOW" &&
          status === "LOW") ||
        (filter === "EMPTY" &&
          status === "EMPTY");

      return matchesSearch && matchesFilter;
    });
  }, [items, search, filter]);

  // ===========================================
  // RENDER
  // ===========================================

  return (
    <div className="mx-auto w-full max-w-[1400px] space-y-6">

      {/* HEADER */}

      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-xl font-bold text-[#252525]">
            Daftar Persediaan
          </h1>

          <p className="mt-1 text-xs text-slate-500">
            Kelola dan pantau ketersediaan barang
            operasional tambak.
          </p>
        </div>

        {isManager && (
          <button
            type="button"
            onClick={() => {
              setSelectedItem(null);
              setModal("ADD");
            }}
            className="inline-flex h-10 items-center gap-2 rounded-lg bg-[#0754CC] px-4 text-xs font-semibold text-white shadow-sm hover:bg-blue-700"
          >
            <Plus size={16} />
            Tambah Barang
          </button>
        )}
      </div>

      {/* STOCK MOVEMENT INFORMATION */}

      <div className="flex items-start gap-3 rounded-xl border border-blue-100 bg-blue-50 p-4">
        <Package
          size={18}
          className="mt-0.5 shrink-0 text-blue-600"
        />

        <div>
          <p className="text-xs font-semibold text-blue-800">
            Pencatatan perubahan persediaan
          </p>

          <p className="mt-1 text-xs leading-5 text-blue-700">
            Barang masuk dan keluar dicatat
            melalui menu Pencatatan Aktivitas
            Operasional. Riwayat perubahan stok
            akan ditampilkan pada detail barang.
          </p>
        </div>
      </div>

      {/* SUMMARY */}

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <SummaryCard
          title="Total Barang"
          value={items.length}
          icon={<Boxes size={19} />}
          description="Barang terdaftar"
          color="blue"
        />

        <SummaryCard
          title="Stok Aman"
          value={safeCount}
          icon={<CheckCircle2 size={19} />}
          description="Persediaan mencukupi"
          color="green"
        />

        <SummaryCard
          title="Stok Rendah"
          value={lowCount}
          icon={<AlertTriangle size={19} />}
          description="Perlu pengisian"
          color="amber"
        />

        <SummaryCard
          title="Stok Habis"
          value={emptyCount}
          icon={<Ban size={19} />}
          description="Tidak tersedia"
          color="red"
        />
      </div>

      {/* INVENTORY TABLE */}

      <section className="overflow-hidden rounded-xl border border-[#DCE2EC] bg-white">

        {/* SEARCH AND FILTER */}

        <div className="flex flex-col gap-3 border-b border-slate-100 p-4 lg:flex-row lg:items-center lg:justify-between">

          <div className="relative w-full lg:max-w-[330px]">
            <Search
              size={16}
              className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
            />

            <input
              value={search}
              onChange={(event) =>
                setSearch(event.target.value)
              }
              placeholder="Cari nama barang..."
              className="h-10 w-full rounded-lg border border-[#D5DCE8] bg-white pl-9 pr-3 text-xs outline-none focus:border-blue-500"
            />
          </div>

          <div className="flex flex-wrap gap-2">
            {[
              {
                value: "ALL",
                label: "Semua",
                count: items.length,
              },
              {
                value: "SAFE",
                label: "Aman",
                count: safeCount,
              },
              {
                value: "LOW",
                label: "Stok Rendah",
                count: lowCount,
              },
              {
                value: "EMPTY",
                label: "Habis",
                count: emptyCount,
              },
            ].map((tab) => (
              <button
                key={tab.value}
                type="button"
                onClick={() =>
                  setFilter(
                    tab.value as FilterType
                  )
                }
                className={`inline-flex items-center gap-2 rounded-lg border px-3 py-2 text-[11px] font-semibold transition ${
                  filter === tab.value
                    ? "border-blue-200 bg-blue-50 text-blue-700"
                    : "border-slate-200 bg-white text-slate-500 hover:bg-slate-50"
                }`}
              >
                {tab.label}

                <span className="rounded-full bg-white px-1.5 py-0.5 text-[10px]">
                  {tab.count}
                </span>
              </button>
            ))}
          </div>
        </div>

        {/* EMPTY STATE */}

        {filteredItems.length === 0 ? (
          <div className="flex min-h-[300px] flex-col items-center justify-center px-6 py-12 text-center">
            <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-blue-50 text-blue-500">
              <Package size={28} />
            </div>

            <h3 className="text-sm font-semibold text-slate-700">
              {items.length === 0
                ? "Belum ada barang persediaan"
                : "Barang tidak ditemukan"}
            </h3>

            <p className="mt-2 max-w-sm text-xs leading-5 text-slate-500">
              {items.length === 0
                ? "Belum terdapat barang persediaan yang terdaftar."
                : "Coba gunakan kata kunci atau filter status yang berbeda."}
            </p>

            {items.length === 0 &&
              isManager && (
                <button
                  type="button"
                  onClick={() => {
                    setSelectedItem(null);
                    setModal("ADD");
                  }}
                  className="mt-5 inline-flex h-10 items-center gap-2 rounded-lg bg-[#0754CC] px-4 text-xs font-semibold text-white"
                >
                  <Plus size={15} />
                  Tambah Barang Pertama
                </button>
              )}
          </div>
        ) : (
          /* TABLE */

          <div className="overflow-x-auto">
            <table className="w-full min-w-[760px] text-left">
              <thead className="bg-[#F4F7FC]">
                <tr className="text-[11px] font-semibold text-slate-600">
                  <th className="px-5 py-4">
                    Nama Barang
                  </th>

                  <th className="px-5 py-4">
                    Sisa Stok
                  </th>

                  <th className="px-5 py-4">
                    Batas Minimum
                  </th>

                  <th className="px-5 py-4">
                    Satuan
                  </th>

                  <th className="px-5 py-4">
                    Status
                  </th>

                  <th className="px-5 py-4 text-center">
                    Aksi
                  </th>
                </tr>
              </thead>

              <tbody className="divide-y divide-slate-100">
                {filteredItems.map((item) => {
                  const status = getStatus(item);

                  return (
                    <tr
                      key={item.id}
                      className="text-xs text-slate-700 transition hover:bg-slate-50/80"
                    >
                      <td className="px-5 py-4">
                        <div className="flex items-center gap-3">
                          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-blue-50 text-blue-600">
                            <Package size={17} />
                          </div>

                          <span className="font-semibold text-slate-800">
                            {item.name}
                          </span>
                        </div>
                      </td>

                      <td className="px-5 py-4 font-semibold tabular-nums">
                        {formatNumber(
                          item.currentStock
                        )}
                      </td>

                      <td className="px-5 py-4 tabular-nums">
                        {formatNumber(
                          item.minimumStock
                        )}
                      </td>

                      <td className="px-5 py-4">
                        {item.unit}
                      </td>

                      <td className="px-5 py-4">
                        <StatusBadge
                          status={status}
                        />
                      </td>

                      <td className="px-5 py-4">
                        <div className="flex items-center justify-center gap-2">
                          <Link
                            href={`/inventory/${item.id}`}
                            title="Lihat detail"
                            className="rounded-lg p-2 text-blue-600 hover:bg-blue-50"
                          >
                            <Eye size={16} />
                          </Link>

                          {isManager && (
                            <button
                              type="button"
                              title="Edit barang"
                              onClick={() => {
                                setSelectedItem(item);
                                setModal("EDIT");
                              }}
                              className="rounded-lg p-2 text-slate-500 hover:bg-slate-100"
                            >
                              <Pencil size={15} />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        {/* FOOTER */}

        <div className="border-t border-slate-100 px-5 py-4 text-[11px] text-slate-500">
          Menampilkan {filteredItems.length} dari{" "}
          {items.length} barang persediaan.
        </div>
      </section>

      {/* MODALS */}

      {modal === "ADD" && (
        <ItemForm
          key="add"
          item={null}
          onClose={() => setModal(null)}
        />
      )}

      {modal === "EDIT" && selectedItem && (
        <ItemForm
          key={selectedItem.id}
          item={selectedItem}
          onClose={() => setModal(null)}
        />
      )}
    </div>
  );
}

// =============================================
// SUMMARY CARD
// =============================================

function SummaryCard({
  title,
  value,
  icon,
  description,
  color,
}: {
  title: string;
  value: number;
  icon: ReactNode;
  description: string;
  color: "blue" | "green" | "amber" | "red";
}) {
  const colors = {
    blue: "bg-blue-50 text-blue-600",
    green: "bg-green-50 text-green-700",
    amber: "bg-amber-50 text-amber-700",
    red: "bg-red-50 text-red-600",
  };

  return (
    <div className="rounded-xl border border-[#DCE2EC] bg-white p-4 sm:p-5">
      <div className="flex items-center justify-between gap-2">
        <p className="text-[11px] font-medium text-slate-500">
          {title}
        </p>

        <div
          className={`flex h-9 w-9 items-center justify-center rounded-lg ${colors[color]}`}
        >
          {icon}
        </div>
      </div>

      <p className="mt-3 text-2xl font-bold text-slate-800">
        {value}
      </p>

      <p className="mt-1 text-[10px] text-slate-400">
        {description}
      </p>
    </div>
  );
}
