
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
  ArrowDownToLine,
  ArrowLeft,
  ArrowUpFromLine,
  Archive,
  AlertTriangle,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Download,
  Edit3,
  History,
  Package,
  Search,
  X,
  LoaderCircle,
} from "lucide-react";

import {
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
  createdAt: string;
  updatedAt: string;
};

type InventoryMovement = {
  id: string;

  type: "IN" | "OUT";

  source: "MANUAL" | "FEEDER";

  quantity: number;

  unitSnapshot: string;

  note: string | null;

  occurredAt: string;

  actor: {
    id: string;
    name: string;
    role: string;
  };

  pond: {
    id: string;
    code: string;
    name: string;
  } | null;

  activity: {
    id: string;
    type: string;
    description: string;
    activityAt: string;

    pond: {
      id: string;
      code: string;
      name: string;
    } | null;
  } | null;
};

type Props = {
  item: InventoryItem;

  movements: InventoryMovement[];

  canManageMaster: boolean;

  defaultDate: string;

  defaultTime: string;
};

type MovementFilter =
  | "ALL"
  | "IN"
  | "OUT";

type DateFilter =
  | "30"
  | "MONTH"
  | "ALL";

const initialActionState: InventoryActionState = {
  error: null,
  success: null,
};

// =============================================
// FORMATTERS
// =============================================

function formatNumber(value: number) {
  return new Intl.NumberFormat("id-ID", {
    maximumFractionDigits: 3,
  }).format(value);
}

function formatDate(value: string) {
  return new Intl.DateTimeFormat("id-ID", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    timeZone: "Asia/Jakarta",
  }).format(new Date(value));
}

function formatDateTime(value: string) {
  return new Intl.DateTimeFormat("id-ID", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
    timeZone: "Asia/Jakarta",
  }).format(new Date(value));
}

function formatTime(value: string) {
  return new Intl.DateTimeFormat("id-ID", {
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
    timeZone: "Asia/Jakarta",
  }).format(new Date(value));
}

// =============================================
// LABELS
// =============================================

function getRoleLabel(role: string) {
  if (role === "ADMIN") {
    return "Admin";
  }

  if (role === "MANAGER") {
    return "Pengelola Tambak";
  }

  if (role === "OPERATOR") {
    return "Petugas Operasional";
  }

  return role;
}

function getActivityLabel(type: string) {
  const labels: Record<string, string> = {
    FEEDING: "Pemberian Pakan",
    WATER_CHANGE: "Pergantian Air",
    WATER_ADDITION: "Penambahan Air",
    AERATOR: "Pemeriksaan Aerator",
    CLEANING: "Pembersihan Kolam",
    FOLLOW_UP: "Tindak Lanjut",
    OTHER: "Aktivitas Lainnya",
  };

  return labels[type] ?? type;
}

// =============================================
// STOCK STATUS
// =============================================

function getStockStatus(item: InventoryItem) {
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

// =============================================
// EDIT MODAL
// =============================================

function EditItemModal({
  item,
  onClose,
}: {
  item: InventoryItem;
  onClose: () => void;
}) {
  const router = useRouter();

  const [state, formAction, pending] =
    useActionState(
      updateInventoryItemAction,
      initialActionState
    );

  const [unit, setUnit] = useState(item.unit);

  const unitChanged =
    unit.trim() !== item.unit;

  useEffect(() => {
    if (state.success) {
      onClose();
      router.refresh();
    }
  }, [state.success, onClose, router]);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">

      {/* OVERLAY */}

      <button
        type="button"
        aria-label="Tutup modal"
        onClick={onClose}
        className="absolute inset-0 bg-slate-950/40 backdrop-blur-[2px]"
      />

      {/* MODAL */}

      <div
        role="dialog"
        aria-modal="true"
        className="relative z-10 max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-2xl bg-white p-6 shadow-2xl"
      >
        {/* HEADER */}

        <div className="mb-5 flex items-start justify-between">
          <div>
            <h3 className="text-lg font-bold text-slate-800">
              Edit Barang
            </h3>

            <p className="mt-1 text-xs text-slate-500">
              Perbarui identitas dan batas minimum
              persediaan.
            </p>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-2 text-slate-400 hover:bg-slate-100"
            aria-label="Tutup"
          >
            <X size={18} />
          </button>
        </div>

        {/* FORM */}

        <form
          action={formAction}
          className="space-y-4"
        >
          <input
            type="hidden"
            name="id"
            value={item.id}
          />

          {/* NAME */}

          <div>
            <label className="mb-1.5 block text-xs font-semibold text-slate-700">
              Nama Barang *
            </label>

            <input
              name="name"
              defaultValue={item.name}
              required
              minLength={2}
              maxLength={120}
              className="w-full rounded-lg border border-slate-200 px-3 py-2.5 text-sm outline-none focus:border-blue-500"
            />
          </div>

          {/* UNIT */}

          <div>
            <label className="mb-1.5 block text-xs font-semibold text-slate-700">
              Satuan *
            </label>

            <input
              name="unit"
              value={unit}
              onChange={(event) =>
                setUnit(event.target.value)
              }
              required
              maxLength={30}
              className="w-full rounded-lg border border-slate-200 px-3 py-2.5 text-sm outline-none focus:border-blue-500"
            />
          </div>

          {/* MINIMUM STOCK */}

          <div>
            <label className="mb-1.5 block text-xs font-semibold text-slate-700">
              Batas Minimum Stok *
            </label>

            <input
              name="minimumStock"
              type="number"
              min="0"
              step="0.001"
              defaultValue={item.minimumStock}
              required
              className="w-full rounded-lg border border-slate-200 px-3 py-2.5 text-sm outline-none focus:border-blue-500"
            />
          </div>

          {/* UNIT CONFIRMATION */}

          {unitChanged && (
            <label className="flex items-start gap-2 rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs leading-5 text-amber-800">
              <input
                type="checkbox"
                name="confirmUnitChange"
                required
                className="mt-1"
              />

              <span>
                Saya menyetujui perubahan satuan.
                Tidak ada konversi otomatis.
                Kuantitas stok saat ini akan
                menggunakan satuan baru, sedangkan
                histori lama tetap mempertahankan
                satuan sebelumnya.
              </span>
            </label>
          )}

          {/* STOCK INFORMATION */}

          <div className="rounded-lg bg-blue-50 p-3 text-xs leading-relaxed text-blue-700">
            Stok saat ini tidak diubah melalui
            formulir edit barang. Gunakan
            pencatatan aktivitas operasional
            untuk menambah atau mengurangi stok.
          </div>

          {/* ERROR */}

          {state.error && (
            <div
              role="alert"
              className="rounded-lg border border-red-100 bg-red-50 p-3 text-xs text-red-600"
            >
              {state.error}
            </div>
          )}

          {/* BUTTONS */}

          <div className="flex justify-end gap-2 border-t border-slate-100 pt-4">
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg border border-slate-200 px-4 py-2.5 text-sm font-semibold text-slate-600 hover:bg-slate-50"
            >
              Batal
            </button>

            <button
              type="submit"
              disabled={pending}
              className="inline-flex items-center gap-2 rounded-lg bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-50"
            >
              {pending && (
                <LoaderCircle
                  size={14}
                  className="animate-spin"
                />
              )}

              {pending
                ? "Menyimpan..."
                : "Simpan Perubahan"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

// =============================================
// MAIN COMPONENT
// =============================================

export function InventoryDetail({
  item,
  movements,
  canManageMaster,
}: Props) {
  // ===========================================
  // STATES
  // ===========================================

  const [filter, setFilter] =
    useState<MovementFilter>("ALL");

  const [dateFilter, setDateFilter] =
    useState<DateFilter>("30");

  const [search, setSearch] = useState("");

  const [currentPage, setCurrentPage] =
    useState(1);

  const [editOpen, setEditOpen] =
    useState(false);

  const pageSize = 7;

  // ===========================================
  // STOCK STATUS
  // ===========================================

  const status = getStockStatus(item);

  const isOutOfStock = status === "EMPTY";

  const isLowStock = status === "LOW";

  const stockStatus =
    isOutOfStock
      ? "Habis"
      : isLowStock
        ? "Stok Rendah"
        : "Aman";

  const stockColor =
    isOutOfStock
      ? "bg-red-50 text-red-700 border-red-200"
      : isLowStock
        ? "bg-amber-50 text-amber-700 border-amber-200"
        : "bg-green-50 text-green-700 border-green-200";

  // ===========================================
  // FILTER MOVEMENTS
  // ===========================================

  const filteredMovements = useMemo(() => {
    const now = new Date();

    const searchValue =
      search.toLowerCase().trim();

    return movements.filter((movement) => {

      // ---------------------------------------
      // FILTER IN / OUT
      // ---------------------------------------

      if (
        filter !== "ALL" &&
        movement.type !== filter
      ) {
        return false;
      }

      // ---------------------------------------
      // FILTER DATE
      // ---------------------------------------

      const movementDate = new Date(
        movement.occurredAt
      );

      if (dateFilter === "30") {
        const thirtyDaysAgo =
          now.getTime() -
          30 * 24 * 60 * 60 * 1000;

        if (
          movementDate.getTime() <
          thirtyDaysAgo
        ) {
          return false;
        }
      }

      if (dateFilter === "MONTH") {
        const currentMonth =
          now.toLocaleString("en-US", {
            month: "2-digit",
            timeZone: "Asia/Jakarta",
          });

        const currentYear =
          now.toLocaleString("en-US", {
            year: "numeric",
            timeZone: "Asia/Jakarta",
          });

        const movementMonth =
          movementDate.toLocaleString(
            "en-US",
            {
              month: "2-digit",
              timeZone: "Asia/Jakarta",
            }
          );

        const movementYear =
          movementDate.toLocaleString(
            "en-US",
            {
              year: "numeric",
              timeZone: "Asia/Jakarta",
            }
          );

        if (
          movementMonth !== currentMonth ||
          movementYear !== currentYear
        ) {
          return false;
        }
      }

      // ---------------------------------------
      // SEARCH
      // ---------------------------------------

      if (searchValue) {
        const searchableText = [
          movement.activity?.description ?? "",

          movement.activity
            ? getActivityLabel(
                movement.activity.type
              )
            : "",

          movement.pond?.name ?? "",
          movement.pond?.code ?? "",

          movement.activity?.pond?.name ?? "",
          movement.activity?.pond?.code ?? "",

          movement.actor.name,

          movement.note ?? "",

          movement.source,
        ]
          .join(" ")
          .toLowerCase();

        if (
          !searchableText.includes(searchValue)
        ) {
          return false;
        }
      }

      return true;
    });
  }, [
    movements,
    filter,
    dateFilter,
    search,
  ]);

  // ===========================================
  // PAGINATION
  // ===========================================

  const totalPages = Math.max(
    1,
    Math.ceil(
      filteredMovements.length / pageSize
    )
  );

  const safePage = Math.min(
    currentPage,
    totalPages
  );

  const paginatedMovements =
    filteredMovements.slice(
      (safePage - 1) * pageSize,
      safePage * pageSize
    );

  useEffect(() => {
    setCurrentPage(1);
  }, [filter, dateFilter, search]);

  // ===========================================
  // CSV EXPORT
  // ===========================================

  function exportCsv() {
    const headers = [
      "Tanggal",
      "Jenis Mutasi",
      "Jumlah",
      "Satuan",
      "Barang",
      "Kolam",
      "Aktivitas",
      "Petugas",
      "Sumber",
      "Catatan",
    ];

    const rows = filteredMovements.map(
      (movement) => {
        const pondName =
          movement.pond?.name ??
          movement.activity?.pond?.name ??
          "-";

        const activityName =
          movement.activity?.description ??
          movement.note ??
          "-";

        return [
          formatDateTime(
            movement.occurredAt
          ),

          movement.type === "IN"
            ? "Masuk"
            : "Keluar",

          movement.type === "IN"
            ? movement.quantity
            : -movement.quantity,

          movement.unitSnapshot,

          item.name,

          pondName,

          activityName,

          movement.actor.name,

          movement.source,

          movement.note ?? "",
        ];
      }
    );

    const csv = [
      headers,
      ...rows,
    ]
      .map((row) =>
        row
          .map(
            (value) =>
              `"${String(value).replace(
                /"/g,
                '""'
              )}"`
          )
          .join(",")
      )
      .join("\r\n");

    const blob = new Blob(
      ["\uFEFF", csv],
      {
        type: "text/csv;charset=utf-8;",
      }
    );

    const url = URL.createObjectURL(blob);

    const anchor =
      document.createElement("a");

    anchor.href = url;

    anchor.download =
      `mutasi-${item.name
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-")}.csv`;

    anchor.click();

    URL.revokeObjectURL(url);
  }

  // ===========================================
  // RENDER
  // ===========================================

  return (
    <div className="w-full space-y-6 pb-10">

      {/* ===================================== */}
      {/* BREADCRUMB */}
      {/* ===================================== */}

      <div className="space-y-2">
        <div className="flex items-center gap-2 text-xs text-slate-400">
          <Link
            href="/inventory"
            className="hover:text-blue-600"
          >
            Persediaan
          </Link>

          <span>/</span>

          <span className="font-medium text-slate-600">
            {item.name}
          </span>
        </div>

        <Link
          href="/inventory"
          className="inline-flex items-center gap-2 text-sm font-medium text-blue-600 hover:text-blue-700"
        >
          <ArrowLeft size={15} />
          Kembali ke Daftar Persediaan
        </Link>
      </div>

      {/* ===================================== */}
      {/* INVENTORY SUMMARY */}
      {/* ===================================== */}

      <section className="rounded-xl border border-slate-200 bg-white p-5">

        <div className="mb-5 flex flex-col justify-between gap-4 sm:flex-row sm:items-center">

          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-xl font-bold text-slate-800">
              {item.name}
            </h1>

            <span
              className={`rounded-full border px-2.5 py-1 text-xs font-semibold ${stockColor}`}
            >
              {stockStatus}
            </span>
          </div>

          {canManageMaster && (
            <button
              type="button"
              onClick={() => setEditOpen(true)}
              className="inline-flex items-center justify-center gap-2 rounded-lg border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 transition hover:bg-slate-50"
            >
              <Edit3 size={15} />
              Edit Barang
            </button>
          )}
        </div>

        {/* SUMMARY CARDS */}

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">

          {/* UNIT */}

          <div className="rounded-xl border border-slate-100 bg-slate-50 p-4">
            <div className="flex items-center justify-between">
              <p className="text-xs font-medium text-slate-500">
                Satuan Pemakaian
              </p>

              <Package
                size={17}
                className="text-slate-400"
              />
            </div>

            <p className="mt-2 text-xl font-bold text-slate-800">
              {item.unit}
            </p>
          </div>

          {/* CURRENT STOCK */}

          <div
            className={`rounded-xl border p-4 ${
              isOutOfStock
                ? "border-red-100 bg-red-50"
                : isLowStock
                  ? "border-amber-100 bg-amber-50"
                  : "border-green-100 bg-green-50"
            }`}
          >
            <div className="flex items-center justify-between">
              <p
                className={`text-xs font-semibold ${
                  isOutOfStock
                    ? "text-red-700"
                    : isLowStock
                      ? "text-amber-700"
                      : "text-green-700"
                }`}
              >
                Sisa Stok Saat Ini
              </p>

              {isOutOfStock || isLowStock ? (
                <AlertTriangle
                  size={17}
                  className="text-amber-600"
                />
              ) : (
                <CheckCircle2
                  size={17}
                  className="text-green-600"
                />
              )}
            </div>

            <p
              className={`mt-2 text-2xl font-bold ${
                isOutOfStock
                  ? "text-red-600"
                  : isLowStock
                    ? "text-amber-600"
                    : "text-green-700"
              }`}
            >
              {formatNumber(item.currentStock)}

              <span className="ml-1 text-sm font-medium">
                {item.unit}
              </span>
            </p>
          </div>

          {/* MINIMUM STOCK */}

          <div className="rounded-xl border border-slate-100 bg-slate-50 p-4">
            <div className="flex items-center justify-between">
              <p className="text-xs font-medium text-slate-500">
                Batas Minimum Stok
              </p>

              <History
                size={17}
                className="text-slate-400"
              />
            </div>

            <p className="mt-2 text-xl font-bold text-slate-800">
              {formatNumber(item.minimumStock)}

              <span className="ml-1 text-sm font-medium text-slate-500">
                {item.unit}
              </span>
            </p>
          </div>
        </div>
      </section>

      {/* ===================================== */}
      {/* MOVEMENT HISTORY */}
      {/* ===================================== */}

      <section className="space-y-4">

        {/* HEADER */}

        <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
          <div>
            <h2 className="text-lg font-bold text-slate-800">
              Riwayat Perubahan Stok
            </h2>

            <p className="mt-1 text-xs text-slate-500">
              Catatan audit barang masuk dan
              pemakaian operasional tambak.
            </p>
          </div>

          <button
            type="button"
            onClick={exportCsv}
            disabled={
              filteredMovements.length === 0
            }
            className="inline-flex items-center justify-center gap-2 rounded-lg border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-600 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40"
          >
            <Download size={15} />
            Ekspor Log (CSV)
          </button>
        </div>

        {/* FILTER PANEL */}

        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">

            {/* TYPE FILTER */}

            <div className="flex flex-wrap items-center gap-2">
              {(
                [
                  [
                    "ALL",
                    `Semua (${movements.length})`,
                  ],
                  ["IN", "Masuk (+)"],
                  ["OUT", "Keluar (-)"],
                ] as const
              ).map(([value, label]) => (
                <button
                  key={value}
                  type="button"
                  onClick={() =>
                    setFilter(value)
                  }
                  className={`rounded-lg px-3 py-2 text-xs font-semibold transition ${
                    filter === value
                      ? "bg-blue-600 text-white"
                      : "border border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>

            {/* DATE AND SEARCH */}

            <div className="flex flex-col gap-2 sm:flex-row">
              <select
                value={dateFilter}
                onChange={(event) =>
                  setDateFilter(
                    event.target.value as DateFilter
                  )
                }
                className="rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-xs text-slate-600 outline-none focus:border-blue-500"
              >
                <option value="30">
                  30 Hari Terakhir
                </option>

                <option value="MONTH">
                  Bulan Ini
                </option>

                <option value="ALL">
                  Semua Waktu
                </option>
              </select>

              <div className="relative">
                <Search
                  size={15}
                  className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
                />

                <input
                  type="search"
                  value={search}
                  onChange={(event) =>
                    setSearch(event.target.value)
                  }
                  placeholder="Cari aktivitas atau kolam..."
                  className="w-full rounded-lg border border-slate-200 py-2.5 pl-9 pr-3 text-xs outline-none transition placeholder:text-slate-400 focus:border-blue-500 sm:w-64"
                />
              </div>
            </div>
          </div>
        </div>

        {/* ================================= */}
        {/* HISTORY TABLE */}
        {/* ================================= */}

        <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">

          {filteredMovements.length === 0 ? (
            /* EMPTY STATE */

            <div className="flex min-h-[350px] flex-col items-center justify-center px-5 py-12 text-center">
              <div className="mb-5 flex h-16 w-16 items-center justify-center rounded-full bg-blue-50">
                <Archive
                  size={28}
                  className="text-blue-600"
                />
              </div>

              <h3 className="text-base font-bold text-slate-800">
                {movements.length === 0
                  ? "Belum ada riwayat perubahan stok"
                  : "Tidak ada mutasi yang sesuai"}
              </h3>

              <p className="mt-2 max-w-md text-sm leading-relaxed text-slate-500">
                {movements.length === 0
                  ? "Barang ini belum memiliki catatan perubahan stok. Pencatatan dilakukan melalui aktivitas operasional."
                  : "Coba ubah filter atau kata kunci pencarian untuk melihat riwayat mutasi lainnya."}
              </p>

              {(search ||
                filter !== "ALL" ||
                dateFilter !== "30") && (
                <button
                  type="button"
                  onClick={() => {
                    setSearch("");
                    setFilter("ALL");
                    setDateFilter("30");
                  }}
                  className="mt-4 text-xs font-semibold text-blue-600 hover:underline"
                >
                  Reset Filter
                </button>
              )}
            </div>
          ) : (
            <>
              {/* DESKTOP TABLE */}

              <div className="hidden overflow-x-auto md:block">
                <table className="w-full min-w-[850px] border-collapse text-left">
                  <thead className="bg-blue-50 text-[10px] font-bold uppercase tracking-wide text-slate-500">
                    <tr>
                      <th className="px-4 py-4">
                        Waktu
                      </th>

                      <th className="px-4 py-4">
                        Arah Mutasi
                      </th>

                      <th className="px-4 py-4">
                        Kuantitas
                      </th>

                      <th className="px-4 py-4">
                        Aktivitas Operasional Terkait
                      </th>

                      <th className="px-4 py-4">
                        Petugas
                      </th>
                    </tr>
                  </thead>

                  <tbody className="divide-y divide-slate-100">
                    {paginatedMovements.map(
                      (movement) => {
                        const isIncoming =
                          movement.type === "IN";

                        const pondName =
                          movement.pond?.name ??
                          movement.activity?.pond?.name ??
                          null;

                        const pondCode =
                          movement.pond?.code ??
                          movement.activity?.pond?.code ??
                          null;

                        const activityDescription =
                          movement.activity?.description ??
                          movement.note ??
                          (
                            movement.source === "FEEDER"
                              ? "Pemakaian pakan otomatis"
                              : "Mutasi persediaan manual"
                          );

                        return (
                          <tr
                            key={movement.id}
                            className="text-xs text-slate-700 transition hover:bg-slate-50"
                          >
                            {/* DATE */}

                            <td className="whitespace-nowrap px-4 py-4">
                              <p className="font-semibold text-slate-700">
                                {formatDate(
                                  movement.occurredAt
                                )}
                              </p>

                              <p className="mt-1 text-[10px] text-slate-400">
                                {formatTime(
                                  movement.occurredAt
                                )} WIB
                              </p>
                            </td>

                            {/* TYPE */}

                            <td className="whitespace-nowrap px-4 py-4">
                              <span
                                className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[10px] font-semibold ${
                                  isIncoming
                                    ? "border-green-100 bg-green-50 text-green-700"
                                    : "border-red-100 bg-red-50 text-red-600"
                                }`}
                              >
                                {isIncoming ? (
                                  <ArrowDownToLine size={12} />
                                ) : (
                                  <ArrowUpFromLine size={12} />
                                )}

                                {isIncoming
                                  ? "Masuk"
                                  : "Keluar"}
                              </span>
                            </td>

                            {/* QUANTITY */}

                            <td className="whitespace-nowrap px-4 py-4">
                              <span
                                className={`font-bold tabular-nums ${
                                  isIncoming
                                    ? "text-green-600"
                                    : "text-red-600"
                                }`}
                              >
                                {isIncoming ? "+" : "-"}
                                {formatNumber(
                                  movement.quantity
                                )}
                              </span>

                              <span className="ml-1 text-slate-400">
                                {movement.unitSnapshot}
                              </span>
                            </td>

                            {/* ACTIVITY */}

                            <td className="max-w-[300px] px-4 py-4">
                              <p className="line-clamp-2 font-semibold text-blue-700">
                                {activityDescription}
                              </p>

                              {movement.activity && (
                                <p className="mt-1 text-[10px] text-slate-400">
                                  {getActivityLabel(
                                    movement.activity.type
                                  )}
                                </p>
                              )}

                              {pondName && (
                                <p className="mt-1 text-[10px] text-slate-400">
                                  {pondCode
                                    ? `${pondCode} – `
                                    : ""}
                                  {pondName}
                                </p>
                              )}

                              <p className="mt-1 text-[10px] text-slate-400">
                                {movement.source === "FEEDER"
                                  ? "Otomatis • Feeder"
                                  : "Manual"}
                              </p>
                            </td>

                            {/* ACTOR */}

                            <td className="whitespace-nowrap px-4 py-4">
                              <div className="flex items-center gap-2">
                                <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-blue-600 text-[10px] font-bold text-white">
                                  {movement.actor.name
                                    .slice(0, 2)
                                    .toUpperCase()}
                                </div>

                                <div>
                                  <p className="font-semibold text-slate-700">
                                    {movement.actor.name}
                                  </p>

                                  <p className="mt-0.5 text-[10px] text-slate-400">
                                    {getRoleLabel(
                                      movement.actor.role
                                    )}
                                  </p>
                                </div>
                              </div>
                            </td>
                          </tr>
                        );
                      }
                    )}
                  </tbody>
                </table>
              </div>

              {/* MOBILE HISTORY */}

              <div className="divide-y divide-slate-100 md:hidden">
                {paginatedMovements.map(
                  (movement) => {
                    const isIncoming =
                      movement.type === "IN";

                    const pondName =
                      movement.pond?.name ??
                      movement.activity?.pond?.name;

                    const description =
                      movement.activity?.description ??
                      movement.note ??
                      "Mutasi persediaan";

                    return (
                      <div
                        key={movement.id}
                        className="space-y-3 p-4"
                      >
                        {/* HEADER */}

                        <div className="flex items-center justify-between gap-3">
                          <span className="text-xs font-semibold text-slate-600">
                            {formatDateTime(
                              movement.occurredAt
                            )} WIB
                          </span>

                          <span
                            className={`rounded-full px-2.5 py-1 text-[10px] font-semibold ${
                              isIncoming
                                ? "bg-green-50 text-green-700"
                                : "bg-red-50 text-red-600"
                            }`}
                          >
                            {isIncoming
                              ? "Barang Masuk"
                              : "Barang Keluar"}
                          </span>
                        </div>

                        {/* QUANTITY */}

                        <div className="flex items-center justify-between">
                          <div>
                            <p className="text-xs text-slate-500">
                              Kuantitas
                            </p>

                            <p
                              className={`mt-1 text-lg font-bold ${
                                isIncoming
                                  ? "text-green-600"
                                  : "text-red-600"
                              }`}
                            >
                              {isIncoming ? "+" : "-"}
                              {formatNumber(
                                movement.quantity
                              )}{" "}
                              {movement.unitSnapshot}
                            </p>
                          </div>

                          <div className="text-right">
                            <p className="text-xs text-slate-500">
                              Sumber
                            </p>

                            <p className="mt-1 text-xs font-semibold text-slate-700">
                              {movement.source === "FEEDER"
                                ? "Otomatis • Feeder"
                                : "Manual"}
                            </p>
                          </div>
                        </div>

                        {/* ACTIVITY */}

                        <div className="rounded-lg bg-slate-50 p-3">
                          <p className="text-xs font-semibold text-blue-700">
                            {description}
                          </p>

                          {movement.activity && (
                            <p className="mt-1 text-[10px] text-slate-400">
                              {getActivityLabel(
                                movement.activity.type
                              )}
                            </p>
                          )}

                          {pondName && (
                            <p className="mt-1 text-[11px] text-slate-500">
                              {pondName}
                            </p>
                          )}
                        </div>

                        {/* ACTOR */}

                        <div className="flex items-center gap-2">
                          <div className="flex h-7 w-7 items-center justify-center rounded-full bg-blue-600 text-[9px] font-bold text-white">
                            {movement.actor.name
                              .slice(0, 2)
                              .toUpperCase()}
                          </div>

                          <div>
                            <p className="text-xs font-semibold text-slate-700">
                              {movement.actor.name}
                            </p>

                            <p className="text-[10px] text-slate-400">
                              {getRoleLabel(
                                movement.actor.role
                              )}
                            </p>
                          </div>
                        </div>
                      </div>
                    );
                  }
                )}
              </div>

              {/* PAGINATION */}

              <div className="flex flex-col justify-between gap-3 border-t border-slate-100 bg-slate-50 px-4 py-3 sm:flex-row sm:items-center">
                <p className="text-xs text-slate-500">
                  Menampilkan{" "}
                  <span className="font-semibold text-slate-700">
                    {paginatedMovements.length}
                  </span>{" "}
                  dari{" "}
                  <span className="font-semibold text-slate-700">
                    {filteredMovements.length}
                  </span>{" "}
                  mutasi
                </p>

                <div className="flex items-center justify-end gap-2">
                  <button
                    type="button"
                    disabled={safePage <= 1}
                    onClick={() =>
                      setCurrentPage(
                        (page) => page - 1
                      )
                    }
                    className="rounded-lg border border-slate-200 bg-white p-2 text-slate-600 hover:bg-slate-100 disabled:opacity-40"
                    aria-label="Halaman sebelumnya"
                  >
                    <ChevronLeft size={15} />
                  </button>

                  <span className="min-w-8 rounded-lg bg-blue-600 px-3 py-2 text-center text-xs font-semibold text-white">
                    {safePage}
                  </span>

                  <span className="text-xs text-slate-400">
                    dari {totalPages}
                  </span>

                  <button
                    type="button"
                    disabled={
                      safePage >= totalPages
                    }
                    onClick={() =>
                      setCurrentPage(
                        (page) => page + 1
                      )
                    }
                    className="rounded-lg border border-slate-200 bg-white p-2 text-slate-600 hover:bg-slate-100 disabled:opacity-40"
                    aria-label="Halaman berikutnya"
                  >
                    <ChevronRight size={15} />
                  </button>
                </div>
              </div>
            </>
          )}
        </div>
      </section>

      {/* ===================================== */}
      {/* EDIT MODAL */}
      {/* ===================================== */}

      {editOpen && canManageMaster && (
        <EditItemModal
          item={item}
          onClose={() => setEditOpen(false)}
        />
      )}
    </div>
  );
}
