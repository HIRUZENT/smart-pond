
"use client";

import { useMemo, useState } from "react";
import Link from "next/link";

import {
  toggleFr2ScheduleAction,
  deleteFr2ScheduleAction,
} from "@/app/(protected)/schedules/fr2-actions";

export type ScheduleRow = {
  id: string;
  title: string;

  pond: {
    id: string;
    code: string;
    name: string;
    fishSpecies: string | null;
    isActive: boolean;
  };

  triggerMode: string;
  triggerConfig: unknown;
  nextRunAt: string;
  intervalMinutes: number | null;
  procedureNote: string | null;
  performerName: string;
  iterationCount: number;
  isEnabled: boolean;
};

type SortKey =
  | "title"
  | "pond"
  | "trigger"
  | "activity"
  | "status";

const PAGE_SIZE = 6;

const parameterLabels: Record<string, string> = {
  PH: "pH",
  TEMPERATURE: "Suhu",
  TDS: "TDS",
  FEEDER_REMAINING: "Sisa Pakan",
};

const operatorLabels: Record<string, string> = {
  LT: "<",
  LTE: "≤",
  GT: ">",
  GTE: "≥",
  EQ: "=",
};

function formatDate(value: string) {
  return new Intl.DateTimeFormat("id-ID", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    timeZone: "Asia/Jakarta",
  }).format(new Date(value));
}

function formatTime(value: string) {
  return new Intl.DateTimeFormat("id-ID", {
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
    timeZone: "Asia/Jakarta",
  }).format(new Date(value));
}

function getIntervalText(minutes: number | null) {
  if (!minutes) return null;

  if (minutes === 1440) return "Setiap hari";
  if (minutes === 10080) return "Setiap minggu";
  if (minutes === 43200) return "Setiap bulan";

  if (minutes < 60) {
    return `Setiap ${minutes} menit`;
  }

  if (minutes % 60 === 0 && minutes < 1440) {
    return `Setiap ${minutes / 60} jam`;
  }

  return `Interval berkala: Setiap ${minutes} menit`;
}

type TriggerCondition = {
  id?: string;
  parameter: string;
  operator: string;
  value: number;
  unit?: string;
  label?: string;
};

type TriggerGroup = {
  id?: string;
  operator?: "AND" | "OR";
  conditions: TriggerCondition[];
};

function getTriggerGroups(config: unknown): TriggerGroup[] {
  if (!config || typeof config !== "object") {
    return [];
  }

  const data = config as {
    groups?: unknown;
  };

  if (!Array.isArray(data.groups)) {
    return [];
  }

  return data.groups.filter(
    (group): group is TriggerGroup => {
      if (!group || typeof group !== "object") {
        return false;
      }

      const conditions = (group as TriggerGroup).conditions;

      return (
        Array.isArray(conditions) &&
        conditions.length > 0
      );
    }
  );
}

function TriggerDisplay({
  schedule,
}: {
  schedule: ScheduleRow;
}) {
  const groups = getTriggerGroups(schedule.triggerConfig);

  const isSchedule =
    schedule.triggerMode === "SCHEDULE";

  const isCombined =
    schedule.triggerMode === "COMBINED";

  const hasSchedule =
    isSchedule || isCombined;

  if (hasSchedule) {
    const interval = getIntervalText(
      schedule.intervalMinutes
    );

    return (
      <div className="space-y-1 text-xs">
        <p className="text-slate-500">
          {interval || "Sekali"}
        </p>

        <p className="font-semibold text-slate-700">
          {formatDate(schedule.nextRunAt)}
        </p>

        <p className="font-semibold text-slate-700">
          pukul {formatTime(schedule.nextRunAt)} WIB
        </p>

        {isCombined && groups.length > 0 && (
          <div className="mt-2 space-y-1">
            {groups.map((group, groupIndex) => (
              <div key={group.id || groupIndex}>
                <div className="flex flex-wrap gap-1">
                  {group.conditions.map(
                    (condition, index) => (
                      <ConditionBadge
                        key={condition.id || index}
                        condition={condition}
                      />
                    )
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    );
  }

  if (groups.length === 0) {
    return (
      <span className="text-xs text-slate-400">
        Belum ada kondisi trigger
      </span>
    );
  }

  return (
    <div className="space-y-2">
      {groups.map((group, groupIndex) => (
        <div key={group.id || groupIndex}>
          <div className="flex flex-wrap gap-1.5">
            {group.conditions.map((condition, index) => (
              <ConditionBadge
                key={condition.id || index}
                condition={condition}
              />
            ))}
          </div>

          {groupIndex < groups.length - 1 && (
            <p className="my-1 text-[10px] font-bold uppercase text-slate-400">
              {group.operator || "AND"}
            </p>
          )}
        </div>
      ))}
    </div>
  );
}

function ConditionBadge({
  condition,
}: {
  condition: TriggerCondition;
}) {
  return (
    <span className="inline-flex rounded-md border border-red-200 bg-red-50 px-2.5 py-1.5 text-[11px] font-medium text-red-700">
      {parameterLabels[condition.parameter] ||
        condition.label ||
        condition.parameter}

      {" "}
      {operatorLabels[condition.operator] ||
        condition.operator}

      {" "}
      {condition.value}

      {condition.unit ? ` ${condition.unit}` : ""}
    </span>
  );
}

function SortButton({
  label,
  sortKey,
  currentSort,
  direction,
  onSort,
}: {
  label: string;
  sortKey: SortKey;
  currentSort: SortKey;
  direction: "asc" | "desc";
  onSort: (key: SortKey) => void;
}) {
  const active = currentSort === sortKey;

  return (
    <button
      type="button"
      onClick={() => onSort(sortKey)}
      className={`inline-flex items-center gap-2 whitespace-nowrap text-[11px] font-semibold uppercase tracking-wide transition ${
        active
          ? "text-blue-600"
          : "text-slate-600 hover:text-blue-600"
      }`}
    >
      <span className="text-base leading-none">
        ↕
      </span>

      {label}

      {active && (
        <span className="text-[10px]">
          {direction === "asc" ? "↑" : "↓"}
        </span>
      )}
    </button>
  );
}

export default function SchedulesTable({
  schedules,
}: {
  schedules: ScheduleRow[];
}) {
  const [search, setSearch] = useState("");
  const [pondFilter, setPondFilter] = useState("ALL");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [staffFilter, setStaffFilter] = useState("ALL");

  const [page, setPage] = useState(1);

  const [sortKey, setSortKey] =
    useState<SortKey>("title");

  const [direction, setDirection] =
    useState<"asc" | "desc">("asc");

  const ponds = useMemo(
    () =>
      Array.from(
        new Map(
          schedules.map((item) => [
            item.pond.id,
            item.pond,
          ])
        ).values()
      ),
    [schedules]
  );

  const staff = useMemo(
    () =>
      Array.from(
        new Set(
          schedules.map(
            (item) => item.performerName
          )
        )
      ),
    [schedules]
  );

  const filtered = useMemo(() => {
    const query = search.toLowerCase().trim();

    const result = schedules.filter((item) => {
      const matchesSearch =
        !query ||
        item.title.toLowerCase().includes(query) ||
        (item.procedureNote || "")
          .toLowerCase()
          .includes(query) ||
        item.id.toLowerCase().includes(query) ||
        item.pond.name.toLowerCase().includes(query) ||
        item.pond.code.toLowerCase().includes(query) ||
        (item.pond.fishSpecies || "")
          .toLowerCase()
          .includes(query);

      const matchesPond =
        pondFilter === "ALL" ||
        item.pond.id === pondFilter;

      const matchesStatus =
        statusFilter === "ALL" ||
        (
          statusFilter === "ACTIVE" &&
          item.isEnabled &&
          item.pond.isActive
        ) ||
        (
          statusFilter === "INACTIVE" &&
          (!item.isEnabled || !item.pond.isActive)
        );

      const matchesStaff =
        staffFilter === "ALL" ||
        item.performerName === staffFilter;

      return (
        matchesSearch &&
        matchesPond &&
        matchesStatus &&
        matchesStaff
      );
    });

    result.sort((a, b) => {
      let comparison = 0;

      switch (sortKey) {
        case "title":
          comparison = a.title.localeCompare(b.title);
          break;

        case "pond":
          comparison = a.pond.name.localeCompare(
            b.pond.name
          );
          break;

        case "trigger":
          comparison = a.nextRunAt.localeCompare(
            b.nextRunAt
          );
          break;

        case "activity":
          comparison = (
            a.procedureNote || a.title
          ).localeCompare(
            b.procedureNote || b.title
          );
          break;

        case "status":
          comparison =
            Number(a.isEnabled) -
            Number(b.isEnabled);
          break;
      }

      return direction === "asc"
        ? comparison
        : -comparison;
    });

    return result;
  }, [
    schedules,
    search,
    pondFilter,
    statusFilter,
    staffFilter,
    sortKey,
    direction,
  ]);

  const totalPages = Math.max(
    1,
    Math.ceil(filtered.length / PAGE_SIZE)
  );

  const currentPage = Math.min(page, totalPages);

  const paginated = filtered.slice(
    (currentPage - 1) * PAGE_SIZE,
    currentPage * PAGE_SIZE
  );

  function changeSort(key: SortKey) {
    if (sortKey === key) {
      setDirection((current) =>
        current === "asc" ? "desc" : "asc"
      );
    } else {
      setSortKey(key);
      setDirection("asc");
    }

    setPage(1);
  }

  return (
    <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">

      {/* FILTER BAR */}
      <div className="border-b border-slate-100 p-4">
        <div className="grid grid-cols-1 gap-3 md:grid-cols-[minmax(220px,1fr)_170px_170px_170px]">

          {/* SEARCH */}
          <div className="relative">
            <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400">
              <svg
                width="17"
                height="17"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
              >
                <circle cx="11" cy="11" r="7" />
                <path d="m20 20-4-4" />
              </svg>
            </span>

            <input
              type="search"
              value={search}
              onChange={(event) => {
                setSearch(event.target.value);
                setPage(1);
              }}
              placeholder="Cari aktivitas, catatan, atau ID..."
              className="h-10 w-full rounded-lg border border-slate-300 bg-slate-50 pl-10 pr-3 text-xs text-slate-700 outline-none transition placeholder:text-slate-400 focus:border-blue-500 focus:bg-white focus:ring-2 focus:ring-blue-100"
            />
          </div>

          {/* POND FILTER */}
          <select
            value={pondFilter}
            onChange={(event) => {
              setPondFilter(event.target.value);
              setPage(1);
            }}
            className="h-10 rounded-lg border border-slate-300 bg-white px-3 text-xs text-slate-700 outline-none focus:border-blue-500"
          >
            <option value="ALL">Semua Kolam</option>

            {ponds.map((pond) => (
              <option
                key={pond.id}
                value={pond.id}
              >
                {pond.name}
              </option>
            ))}
          </select>

          {/* STATUS FILTER */}
          <select
            value={statusFilter}
            onChange={(event) => {
              setStatusFilter(event.target.value);
              setPage(1);
            }}
            className="h-10 rounded-lg border border-slate-300 bg-white px-3 text-xs text-slate-700 outline-none focus:border-blue-500"
          >
            <option value="ALL">Semua Status</option>
            <option value="ACTIVE">Aktif</option>
            <option value="INACTIVE">Nonaktif</option>
          </select>

          {/* STAFF FILTER */}
          <select
            value={staffFilter}
            onChange={(event) => {
              setStaffFilter(event.target.value);
              setPage(1);
            }}
            className="h-10 rounded-lg border border-slate-300 bg-white px-3 text-xs text-slate-700 outline-none focus:border-blue-500"
          >
            <option value="ALL">Semua Petugas</option>

            {staff.map((name) => (
              <option key={name} value={name}>
                {name}
              </option>
            ))}
          </select>

        </div>
      </div>

      {/* TABLE */}
      <div className="overflow-x-auto">
        <table className="w-full min-w-[950px] table-fixed border-collapse text-sm">

          <colgroup>
            <col className="w-[18%]" />
            <col className="w-[14%]" />
            <col className="w-[17%]" />
            <col className="w-[14%]" />
            <col className="w-[12%]" />
            <col className="w-[13%]" />
          </colgroup>

          <thead>
            <tr className="h-[58px] bg-[#EDF4FF]">

              {(
                [
                  ["title", "NAMA PENGINGAT"],
                  ["pond", "KOLAM"],
                  ["trigger", "KONDISI TRIGGER"],
                  ["activity", "AKTIVITAS"],
                  ["status", "STATUS"],
                ] as [SortKey, string][]
              ).map(([key, label]) => (
                <th
                  key={key}
                  className="border-r border-[#DCE7F5] px-3 text-left"
                >
                  <SortButton
                    label={label}
                    sortKey={key}
                    currentSort={sortKey}
                    direction={direction}
                    onSort={changeSort}
                  />
                </th>
              ))}

              <th className="px-4 text-left">
                <span className="inline-flex items-center gap-2 text-[11px] font-semibold uppercase tracking-wide text-slate-600">
                  <span className="text-base">↕</span>
                  AKSI
                </span>
              </th>

            </tr>
          </thead>

          <tbody className="divide-y divide-slate-100">

            {paginated.map((schedule) => {
              const enabled =
                schedule.isEnabled &&
                schedule.pond.isActive;

              return (
                <tr
                  key={schedule.id}
                  className="transition hover:bg-blue-50/40"
                >

                  {/* NAMA PENGINGAT */}
                  <td className="border-r border-slate-200 px-5 py-4 align-middle">
                    <Link
                      href={`/schedules/${schedule.id}`}
                      className="line-clamp-2 text-sm font-semibold text-slate-800 transition hover:text-blue-700"
                    >
                      {schedule.title}
                    </Link>
                  </td>

                  {/* KOLAM */}
                  <td className="border-r border-slate-200 px-3 py-4 align-middle">
                    <p className="text-sm font-medium text-slate-800">
                      {schedule.pond.name}
                    </p>

                    <p className="mt-0.5 text-sm text-slate-700">
                      ({schedule.pond.fishSpecies || schedule.pond.code})
                    </p>
                  </td>

                  {/* KONDISI TRIGGER */}
                  <td className="border-r border-slate-200 px-3 py-4 align-middle">
                    <TriggerDisplay schedule={schedule} />
                  </td>

                  {/* AKTIVITAS */}
                  <td className="border-r border-slate-200 px-3 py-4 align-middle">
                    <p
                      title={
                        schedule.procedureNote ||
                        schedule.title
                      }
                      className="line-clamp-3 text-sm font-medium leading-5 text-slate-800"
                    >
                      {schedule.procedureNote ||
                        schedule.title}
                    </p>

                    {schedule.iterationCount > 1 && (
                      <p className="mt-1 text-[10px] text-slate-400">
                        {schedule.iterationCount} kali pelaksanaan
                      </p>
                    )}
                  </td>

                  {/* STATUS */}
                  <td className="border-r border-slate-200 px-3 py-4 text-center align-middle">
                    <form action={toggleFr2ScheduleAction}>
                      <input
                        type="hidden"
                        name="id"
                        value={schedule.id}
                      />

                      <input
                        type="hidden"
                        name="enabled"
                        value={
                          enabled ? "false" : "true"
                        }
                      />

                      <button
                        type="submit"
                        disabled={!schedule.pond.isActive}
                        title={
                          !schedule.pond.isActive
                            ? "Kolam nonaktif"
                            : enabled
                              ? "Nonaktifkan pengingat"
                              : "Aktifkan pengingat"
                        }
                        className={`relative inline-flex h-[17px] w-[34px] items-center rounded-full transition ${
                          enabled
                            ? "bg-green-500"
                            : "bg-slate-300"
                        } disabled:cursor-not-allowed disabled:opacity-50`}
                      >
                        <span
                          className={`h-[13px] w-[13px] rounded-full bg-white shadow-sm transition-transform ${
                            enabled
                              ? "translate-x-[18px]"
                              : "translate-x-[3px]"
                          }`}
                        />
                      </button>
                    </form>
                  </td>

                  {/* AKSI */}
                  <td className="px-3 py-4 align-middle">
                    <div className="flex items-center justify-center gap-3">

                      {/* DETAIL */}
                      <Link
                        href={`/schedules/${schedule.id}`}
                        title="Lihat detail"
                        aria-label="Lihat detail pengingat"
                        className="rounded-md p-1 text-slate-500 transition hover:bg-blue-50 hover:text-blue-600"
                      >
                        <svg
                          width="19"
                          height="19"
                          viewBox="0 0 24 24"
                          fill="none"
                          stroke="currentColor"
                          strokeWidth="1.8"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                        >
                          <path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12Z" />
                          <circle cx="12" cy="12" r="3" />
                        </svg>
                      </Link>

                      {/* HAPUS */}
                      <form
                        action={deleteFr2ScheduleAction}
                        onSubmit={(event) => {
                          if (
                            !window.confirm(
                              `Yakin ingin menghapus pengingat "${schedule.title}"?`
                            )
                          ) {
                            event.preventDefault();
                          }
                        }}
                      >
                        <input
                          type="hidden"
                          name="id"
                          value={schedule.id}
                        />

                        <button
                          type="submit"
                          title="Hapus pengingat"
                          aria-label="Hapus pengingat"
                          className="rounded-md p-1 text-slate-500 transition hover:bg-red-50 hover:text-red-600"
                        >
                          <svg
                            width="18"
                            height="18"
                            viewBox="0 0 24 24"
                            fill="none"
                            stroke="currentColor"
                            strokeWidth="1.8"
                            strokeLinecap="round"
                            strokeLinejoin="round"
                          >
                            <path d="M3 6h18" />
                            <path d="M8 6V4h8v2" />
                            <path d="m19 6-1 14H6L5 6" />
                            <path d="M10 11v5M14 11v5" />
                          </svg>
                        </button>
                      </form>

                    </div>
                  </td>

                </tr>
              );
            })}

            {/* EMPTY STATE */}
            {paginated.length === 0 && (
              <tr>
                <td
                  colSpan={6}
                  className="px-6 py-16 text-center"
                >
                  <div className="mx-auto flex max-w-sm flex-col items-center">

                    <span className="text-4xl text-slate-300">
                      ◷
                    </span>

                    <p className="mt-3 font-semibold text-slate-700">
                      {schedules.length === 0
                        ? "Belum ada pengingat"
                        : "Data tidak ditemukan"}
                    </p>

                    <p className="mt-1 text-xs text-slate-400">
                      {schedules.length === 0
                        ? "Tambahkan pengingat pemeliharaan pertama untuk kolam tambak."
                        : "Coba ubah kata pencarian atau filter yang digunakan."}
                    </p>

                    {schedules.length === 0 && (
                      <Link
                        href="/schedules/new"
                        className="mt-4 rounded-lg bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-700"
                      >
                        + Tambah Pengingat
                      </Link>
                    )}

                  </div>
                </td>
              </tr>
            )}

          </tbody>
        </table>
      </div>

      {/* PAGINATION */}
      <div className="flex flex-col justify-between gap-3 border-t border-slate-100 px-5 py-4 sm:flex-row sm:items-center">

        <p className="text-xs text-slate-500">
          Menampilkan{" "}
          <span className="font-medium text-slate-700">
            {filtered.length === 0
              ? 0
              : (currentPage - 1) * PAGE_SIZE + 1}
          </span>
          {" "}sampai{" "}
          <span className="font-medium text-slate-700">
            {Math.min(
              currentPage * PAGE_SIZE,
              filtered.length
            )}
          </span>
          {" "}dari{" "}
          <span className="font-medium text-slate-700">
            {filtered.length}
          </span>
          {" "}data jadwal & pengingat
        </p>

        <div className="flex items-center justify-end gap-2">

          <button
            type="button"
            disabled={currentPage === 1}
            onClick={() =>
              setPage((p) => Math.max(1, p - 1))
            }
            className="h-9 rounded-lg border border-slate-200 px-3 text-xs font-medium text-slate-600 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40"
          >
            Sebelumnya
          </button>

          {Array.from(
            { length: totalPages },
            (_, index) => index + 1
          ).map((number) => (
            <button
              key={number}
              type="button"
              onClick={() => setPage(number)}
              className={`h-9 min-w-9 rounded-lg border px-3 text-xs font-semibold transition ${
                currentPage === number
                  ? "border-blue-600 bg-blue-600 text-white"
                  : "border-slate-200 bg-white text-slate-700 hover:bg-blue-50"
              }`}
            >
              {number}
            </button>
          ))}

          <button
            type="button"
            disabled={currentPage === totalPages}
            onClick={() =>
              setPage((p) =>
                Math.min(totalPages, p + 1)
              )
            }
            className="h-9 rounded-lg border border-slate-200 px-3 text-xs font-medium text-slate-700 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40"
          >
            Selanjutnya
          </button>

        </div>
      </div>

    </section>
  );
}
