"use client";

import { useMemo, useState } from "react";
import type { ReactNode } from "react";
import Link from "next/link";
import {
  Plus,
  Trash2,
  Info,
  Check,
  ListPlus,
} from "lucide-react";

type Parameter = "PH" | "TEMPERATURE" | "TDS" | "DO" | "FEEDER_REMAINING";
type Operator = "GT" | "GTE" | "LT" | "LTE" | "EQ";
type Logic = "AND" | "OR";

type Condition = {
  id: string;
  parameter: Parameter;
  operator: Operator;
  value: string;
  deviceId: string;
};

type ConditionGroup = {
  id: string;
  operator: Logic;
  conditions: Condition[];
};

type PondOption = {
  id: string;
  code: string;
  name: string;
  fishSpecies: string | null;
  thresholds: {
    parameter: string;
    minValue: string | null;
    maxValue: string | null;
  }[];
};

type DeviceOption = {
  id: string;
  pondId: string;
  externalId: string;
  deviceType: string;
  lastSeenAt: string | null;
};

type InventoryOption = {
  id: string;
  name: string;
  unit: string;
  currentStock: string;
  minimumStock: string;
};

type Allocation = {
  id: string;
  itemId: string;
  type: "OUT" | "IN";
  quantity: string;
};

type Props = {
  action: (formData: FormData) => void | Promise<void>;
  ponds: PondOption[];
  devices: DeviceOption[];
  inventoryItems: InventoryOption[];
  currentUserName: string;
  initialNextRunAt: string;
};

const parameterOptions: { value: Parameter; label: string; unit: string; hint: string }[] = [
  { value: "PH", label: "pH Air", unit: "", hint: "Rentang pH mengikuti ambang aman yang dikonfigurasi untuk kolam." },
  { value: "TEMPERATURE", label: "Suhu Air", unit: "°C", hint: "Suhu air dibandingkan dengan batas minimum atau maksimum kolam." },
  { value: "TDS", label: "TDS (Total Dissolved Solids)", unit: "mg/L", hint: "TDS menunjukkan total padatan terlarut dalam air." },
  { value: "DO", label: "Dissolved Oxygen (DO)", unit: "mg/L", hint: "DO menunjukkan kadar oksigen terlarut dalam air." },
  { value: "FEEDER_REMAINING", label: "Jumlah Sisa Pakan Feeder", unit: "kg", hint: "Pilih perangkat feeder aktif untuk memantau sisa pakan hopper." },
];

const operatorOptions: { value: Operator; label: string }[] = [
  { value: "GT", label: "> (Lebih besar dari)" },
  { value: "GTE", label: "≥ (Lebih besar atau sama dengan)" },
  { value: "LT", label: "< (Kurang dari)" },
  { value: "LTE", label: "≤ (Kurang dari atau sama dengan)" },
  { value: "EQ", label: "= (Sama dengan)" },
];

const inputClass =
  "mt-1.5 h-[35px] w-full rounded-lg border border-[#c8d0df] bg-white px-3 text-[11px] font-normal text-[#202124] outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-100";
const labelClass = "block min-w-0 text-[11px] font-semibold text-[#202124]";

function makeId() {
  return `${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
}

function newCondition(): Condition {
  return {
    id: makeId(),
    parameter: "TDS",
    operator: "GT",
    value: "",
    deviceId: "",
  };
}

function newGroup(): ConditionGroup {
  return {
    id: makeId(),
    operator: "AND",
    conditions: [newCondition()],
  };
}

function StepTitle({ number, children }: { number: number; children: ReactNode }) {
  return (
    <h2 className="flex items-center gap-2 text-[14px] font-semibold text-[#202124]">
      <span className="inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#dce8ff] text-[11px] font-bold text-[#0756cf]">
        {number}
      </span>
      {children}
    </h2>
  );
}

export function ScheduleDesignForm({
  action,
  ponds,
  devices,
  inventoryItems,
  currentUserName,
  initialNextRunAt,
}: Props) {
  const [pondId, setPondId] = useState(ponds[0]?.id ?? "");
  const [groups, setGroups] = useState<ConditionGroup[]>([{
    id: makeId(),
    operator: "AND",
    conditions: [
      { ...newCondition(), parameter: "TDS", operator: "GT", value: "50" },
      { ...newCondition(), parameter: "FEEDER_REMAINING", operator: "LT", value: "2.5" },
    ],
  }]);
  const [groupOperator, setGroupOperator] = useState<Logic>("AND");
  const [allocations, setAllocations] = useState<Allocation[]>([
    { id: makeId(), itemId: inventoryItems[0]?.id ?? "", type: "OUT", quantity: "" },
  ]);
  // Mode pemicu ditetapkan ke SENSOR; pilihan jenis pemicu tidak ditampilkan di UI.
  const triggerMode = "SENSOR" as const;
  const [nextRunAt, setNextRunAt] = useState(initialNextRunAt);
  const [intervalMinutes, setIntervalMinutes] = useState("");

  const selectedPond = ponds.find((pond) => pond.id === pondId);
  const pondDevices = useMemo(
    () => devices.filter((device) => device.pondId === pondId),
    [devices, pondId],
  );
  const feederDevices = pondDevices.filter(
    (device) => device.deviceType.toUpperCase().includes("FEEDER"),
  );
  const sensorSynced = pondDevices.some(
    (device) =>
      !device.deviceType.toUpperCase().includes("FEEDER") &&
      device.lastSeenAt !== null,
  );

  function patchCondition(groupId: string, conditionId: string, patch: Partial<Condition>) {
    setGroups((current) =>
      current.map((group) =>
        group.id === groupId
          ? {
              ...group,
              conditions: group.conditions.map((condition) =>
                condition.id === conditionId ? { ...condition, ...patch } : condition,
              ),
            }
          : group,
      ),
    );
  }

  function patchAllocation(id: string, patch: Partial<Allocation>) {
    setAllocations((current) =>
      current.map((allocation) =>
        allocation.id === id ? { ...allocation, ...patch } : allocation,
      ),
    );
  }

  const triggerConfig = {
    mode: triggerMode,
    groupOperator,
    groups: groups.map((group) => ({
      operator: group.operator,
      conditions: group.conditions.map(({ parameter, operator, value, deviceId }) => ({
        parameter,
        operator,
        value: Number(value),
        deviceId: deviceId || null,
      })),
    })),
  };

  const allocationPayload = allocations
    .filter((allocation) => allocation.itemId && allocation.quantity.trim() !== "")
    .map(({ itemId, type, quantity }) => ({
      itemId,
      type,
      quantity: Number(quantity),
    }));

  return (
    <form action={action} className="space-y-5 pb-2">
      <input type="hidden" name="nextRunAt" value={nextRunAt} />
      <input type="hidden" name="intervalMinutes" value="" />
      <input type="hidden" name="triggerMode" value={triggerMode} />
      <input type="hidden" name="triggerConfig" value={JSON.stringify(triggerConfig)} />
      <input type="hidden" name="allocations" value={JSON.stringify(allocationPayload)} />

      {/* Name */}
      <label className="block text-[12px] font-semibold text-[#202124]">
        Nama Jadwal / Pengingat <span className="text-red-600">*</span>
        <input
          name="title"
          required
          minLength={3}
          maxLength={191}
          placeholder="Contoh: Penggantian Air Darurat TDS Kolam 1"
          className="mt-1.5 h-[38px] w-full rounded-lg border border-[#c8d0df] bg-white px-3 text-[12px] font-normal text-[#202124] outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
        />
      </label>

      {/* Pond */}
      <section className="space-y-2">
        <StepTitle number={1}>Pilih Kolam Sasaran</StepTitle>
        <label className="block max-w-[215px] text-[12px] font-semibold text-[#202124]">
          Kolam <span className="text-red-600">*</span>
          <select
            name="pondId"
            required
            value={pondId}
            onChange={(event) => {
              setPondId(event.target.value);
              setGroups((current) =>
                current.map((group) => ({
                  ...group,
                  conditions: group.conditions.map((condition) => ({
                    ...condition,
                    deviceId: "",
                  })),
                })),
              );
            }}
            className={inputClass}
          >
            {ponds.map((pond) => (
              <option key={pond.id} value={pond.id}>
                {pond.name}
              </option>
            ))}
          </select>
          {selectedPond?.fishSpecies && (
            <span className="mt-1.5 block text-[11px] font-normal text-[#64748b]">
              Komoditas: {selectedPond.fishSpecies}
            </span>
          )}
        </label>
      </section>

      {/* Trigger configuration */}
      <section className="space-y-3">
        <StepTitle number={2}>Konfigurasi Trigger</StepTitle>

        <div className="space-y-4">
            {groups.map((group, groupIndex) => (
              <div key={group.id} className="rounded-xl border border-[#c8d0df] bg-[#f7f5f4] p-4">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#cbd2df] pb-3">
                  <h3 className="flex items-center gap-2 text-[12px] font-semibold text-[#202124]">
                    <span className="rounded bg-[#0756cf] px-2 py-1 text-[10px] font-bold text-white">
                      Grup {groupIndex + 1}
                    </span>
                    Kondisi Parameter Sensor &amp; Alat IoT
                  </h3>
                  <span className="rounded border border-[#cbd2df] bg-white px-2 py-1 text-[10px] text-[#475569]">
                    <span className={`mr-1.5 ${sensorSynced ? "text-green-700" : "text-amber-600"}`}>●</span>
                    {sensorSynced ? "Sensor Sinkron" : "Sensor Belum Sinkron"}
                  </span>
                </div>

                {group.conditions.map((condition, conditionIndex) => {
                  const parameter = parameterOptions.find(
                    (option) => option.value === condition.parameter,
                  )!;
                  const threshold = selectedPond?.thresholds.find(
                    (item) => item.parameter === condition.parameter,
                  );
                  const isFeeder = condition.parameter === "FEEDER_REMAINING";

                  return (
                    <div key={condition.id}>
                      <div className="mt-3 rounded-lg border border-[#c8d0df] bg-white p-3">
                        <div className="grid items-end gap-3 md:grid-cols-[1.3fr_.8fr_.8fr_24px]">
                          <label className={labelClass}>
                            Indikator Parameter <span className="text-red-600">*</span>
                            <select
                              value={condition.parameter}
                              onChange={(event) =>
                                patchCondition(group.id, condition.id, {
                                  parameter: event.target.value as Parameter,
                                  deviceId: "",
                                })
                              }
                              className={inputClass}
                            >
                              {parameterOptions.map((option) => (
                                <option key={option.value} value={option.value}>
                                  {option.label}
                                </option>
                              ))}
                            </select>
                          </label>

                          <label className={labelClass}>
                            Operator <span className="text-red-600">*</span>
                            <select
                              value={condition.operator}
                              onChange={(event) =>
                                patchCondition(group.id, condition.id, {
                                  operator: event.target.value as Operator,
                                })
                              }
                              className={inputClass}
                            >
                              {operatorOptions.map((option) => (
                                <option key={option.value} value={option.value}>
                                  {option.label}
                                </option>
                              ))}
                            </select>
                          </label>

                          <label className={labelClass}>
                            Nilai Ambang Batas <span className="text-red-600">*</span>
                            <span className="relative block">
                              <input
                                type="number"
                                step="0.001"
                                required
                                value={condition.value}
                                onChange={(event) =>
                                  patchCondition(group.id, condition.id, {
                                    value: event.target.value,
                                  })
                                }
                                className={`${inputClass} pr-14`}
                                placeholder="Masukkan nilai"
                              />
                              <span className="absolute right-2 top-[11px] rounded bg-[#f1f1f1] px-2 py-1 text-[9px] text-[#475569]">
                                {parameter.unit || "—"}
                              </span>
                            </span>
                          </label>

                          <button
                            type="button"
                            aria-label="Hapus indikator"
                            disabled={group.conditions.length === 1}
                            onClick={() =>
                              setGroups((current) =>
                                current.map((item) =>
                                  item.id === group.id
                                    ? {
                                        ...item,
                                        conditions: item.conditions.filter(
                                          (entry) => entry.id !== condition.id,
                                        ),
                                      }
                                    : item,
                                ),
                              )
                            }
                            className="mb-1 flex h-8 w-6 items-center justify-center text-slate-500 hover:text-red-600 disabled:opacity-30"
                          >
                            <Trash2 size={14} />
                          </button>
                        </div>

                        <p className="mt-2 flex items-start gap-1.5 text-[10px] text-[#475569]">
                          <Info size={12} className="mt-0.5 shrink-0 text-blue-600" />
                          {isFeeder
                            ? "Ambang sisa minimum hopper feeder. Pastikan perangkat feeder aktif dan tersinkron."
                            : threshold
                              ? `Ambang kolam tersimpan: ${threshold.minValue ?? "—"} sampai ${threshold.maxValue ?? "—"} ${parameter.unit}`
                              : parameter.hint}
                        </p>

                        {isFeeder && (
                          <label className="mt-2 block max-w-sm text-[10px] font-semibold text-[#202124]">
                            Perangkat Auto Feeder
                            <select
                              required
                              value={condition.deviceId}
                              onChange={(event) =>
                                patchCondition(group.id, condition.id, {
                                  deviceId: event.target.value,
                                })
                              }
                              className={inputClass}
                            >
                              <option value="">Pilih perangkat feeder</option>
                              {feederDevices.map((device) => (
                                <option key={device.id} value={device.id}>
                                  {device.externalId}
                                </option>
                              ))}
                            </select>
                            {feederDevices.length === 0 && (
                              <span className="mt-1 block font-normal text-amber-700">
                                Belum ada feeder aktif pada kolam ini.
                              </span>
                            )}
                          </label>
                        )}
                      </div>

                      {conditionIndex < group.conditions.length - 1 && (
                        <div className="flex justify-center py-2">
                          <div className="inline-flex rounded-lg border border-[#c8d0df] bg-[#f1efee] p-0.5">
                            <button
                              type="button"
                              onClick={() =>
                                setGroups((current) =>
                                  current.map((item) =>
                                    item.id === group.id ? { ...item, operator: "AND" } : item,
                                  ),
                                )
                              }
                              className={`rounded-md px-3 py-1 text-[10px] font-bold ${
                                group.operator === "AND"
                                  ? "bg-[#0756cf] text-white"
                                  : "text-[#475569]"
                              }`}
                            >
                              DAN
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                setGroups((current) =>
                                  current.map((item) =>
                                    item.id === group.id ? { ...item, operator: "OR" } : item,
                                  ),
                                )
                              }
                              className={`rounded-md px-3 py-1 text-[10px] font-bold ${
                                group.operator === "OR"
                                  ? "bg-[#0756cf] text-white"
                                  : "text-[#475569]"
                              }`}
                            >
                              ATAU
                            </button>
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })}

                <button
                  type="button"
                  onClick={() =>
                    setGroups((current) =>
                      current.map((item) =>
                        item.id === group.id
                          ? { ...item, conditions: [...item.conditions, newCondition()] }
                          : item,
                      ),
                    )
                  }
                  className="mt-3 inline-flex h-8 items-center gap-1.5 rounded-lg border border-[#c8d0df] bg-white px-3 text-[10px] font-semibold text-[#0756cf] hover:bg-blue-50"
                >
                  <Plus size={13} />
                  Tambah Indikator
                </button>

                {groups.length > 1 && (
                  <button
                    type="button"
                    onClick={() =>
                      setGroups((current) => current.filter((item) => item.id !== group.id))
                    }
                    className="ml-3 text-[10px] font-semibold text-red-600 hover:underline"
                  >
                    Hapus grup
                  </button>
                )}
              </div>
            ))}

            <div className="flex flex-wrap items-center justify-between gap-3 px-1">
              <div className="flex items-center gap-2 text-[10px] text-[#475569]">
                <span>Logika Antar Grup:</span>
                <div className="inline-flex rounded-lg border border-[#c8d0df] bg-[#f1efee] p-0.5">
                  {(["AND", "OR"] as Logic[]).map((logic) => (
                    <button
                      key={logic}
                      type="button"
                      onClick={() => setGroupOperator(logic)}
                      className={`rounded-md px-3 py-1 font-bold ${
                        groupOperator === logic
                          ? "bg-[#0756cf] text-white"
                          : "text-[#475569]"
                      }`}
                    >
                      {logic === "AND" ? "DAN" : "ATAU"}
                    </button>
                  ))}
                </div>
              </div>

              <button
                type="button"
                onClick={() => setGroups((current) => [...current, newGroup()])}
                className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-dashed border-blue-500 bg-white px-3 text-[10px] font-semibold text-[#0756cf] hover:bg-blue-50"
              >
                <ListPlus size={13} />
                Tambah Grup Parameter
              </button>
            </div>
          </div>
      </section>

      {/* Procedure and performer */}
      <section className="space-y-3">
        <label className="block text-[12px] font-semibold text-[#202124]">
          Catatan / Instruksi Prosedur Standar <span className="text-red-600">*</span>
          <textarea
            name="procedureNote"
            required
            rows={3}
            placeholder="Tuliskan langkah-langkah prosedur pemeliharaan..."
            className="mt-1.5 w-full resize-y rounded-lg border border-[#c8d0df] bg-white px-3 py-3 text-[12px] font-normal leading-5 text-[#202124] outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
          />
        </label>

        <div className="grid gap-3 md:grid-cols-2">
          <label className="block text-[12px] font-semibold text-[#202124]">
            Pelaksana Tugas / Dikerjakan Oleh <span className="text-red-600">*</span>
            <select
              name="performerName"
              defaultValue="Pengelola Tambak"
              className={inputClass}
            >
              <option value="Pengelola Tambak">Pengelola Tambak</option>
              <option value={currentUserName}>{currentUserName}</option>
            </select>
          </label>

          <label className="block text-[12px] font-semibold text-[#202124]">
            Jumlah Iterasi Pelaksanaan <span className="text-red-600">*</span>
            <span className="relative block">
              <input
                type="number"
                name="iterationCount"
                min="1"
                max="1000"
                required
                defaultValue="1"
                className={`${inputClass} pr-24`}
              />
              <span className="absolute right-2 top-[11px] rounded border border-[#c8d0df] bg-[#f1efee] px-2 py-1 text-[9px] text-[#475569]">
                Kali Siklus
              </span>
            </span>
          </label>
        </div>
      </section>

      {/* Inventory allocations */}
      <section className="space-y-3">
        <StepTitle number={3}>Pengeluaran &amp; Pemasukan Barang</StepTitle>
        <div className="rounded-xl border border-[#c8d0df] bg-[#f7f5f4] p-4">
          {allocations.map((allocation) => {
            const selectedItem = inventoryItems.find(
              (item) => item.id === allocation.itemId,
            );

            return (
              <div
                key={allocation.id}
                className="mb-3 grid items-end gap-3 rounded-lg border border-[#c8d0df] bg-white p-3 md:grid-cols-[1.2fr_1.2fr_.3fr_.55fr_24px]"
              >
                <label className={labelClass}>
                  Jenis Alokasi
                  <select
                    value={allocation.type}
                    onChange={(event) =>
                      patchAllocation(allocation.id, {
                        type: event.target.value as Allocation["type"],
                      })
                    }
                    className={inputClass}
                  >
                    <option value="OUT">Pengeluaran (Pemakaian)</option>
                    <option value="IN">Pemasukan (Penambahan)</option>
                  </select>
                </label>

                <label className={labelClass}>
                  Nama Barang
                  <select
                    value={allocation.itemId}
                    onChange={(event) =>
                      patchAllocation(allocation.id, { itemId: event.target.value })
                    }
                    className={inputClass}
                  >
                    <option value="">Pilih barang</option>
                    {inventoryItems.map((item) => (
                      <option key={item.id} value={item.id}>
                        {item.name}
                      </option>
                    ))}
                  </select>
                </label>

                <div className="pb-2">
                  <p className="text-[10px] font-semibold text-[#475569]">Satuan</p>
                  <span className="mt-1.5 inline-flex rounded bg-[#f1efee] px-2 py-1 text-[10px] font-semibold text-[#475569]">
                    {selectedItem?.unit ?? "—"}
                  </span>
                </div>

                <label className={labelClass}>
                  Jumlah
                  <input
                    type="number"
                    min="0.001"
                    step="0.001"
                    value={allocation.quantity}
                    required={Boolean(allocation.itemId)}
                    onChange={(event) =>
                      patchAllocation(allocation.id, { quantity: event.target.value })
                    }
                    placeholder="0"
                    className={inputClass}
                  />
                  {selectedItem && (
                    <span className="mt-1 block text-[9px] font-normal text-slate-500">
                      Stok saat ini: {selectedItem.currentStock} {selectedItem.unit}
                    </span>
                  )}
                </label>

                <button
                  type="button"
                  aria-label="Hapus alokasi barang"
                  disabled={allocations.length === 1}
                  onClick={() =>
                    setAllocations((current) =>
                      current.filter((item) => item.id !== allocation.id),
                    )
                  }
                  className="mb-1 flex h-8 items-center justify-center text-slate-500 hover:text-red-600 disabled:opacity-30"
                >
                  <Trash2 size={14} />
                </button>
              </div>
            );
          })}

          <button
            type="button"
            onClick={() =>
              setAllocations((current) => [
                ...current,
                {
                  id: makeId(),
                  itemId: inventoryItems[0]?.id ?? "",
                  type: "OUT",
                  quantity: "",
                },
              ])
            }
            className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-[#c8d0df] bg-white px-3 text-[10px] font-semibold text-[#0756cf] hover:bg-blue-50"
          >
            <Plus size={13} />
            Tambah Barang
          </button>

          {inventoryItems.length === 0 && (
            <p className="mt-2 text-[10px] text-amber-700">
              Belum ada barang aktif di persediaan. Tambahkan barang melalui menu Kelola Stok.
            </p>
          )}
        </div>
      </section>

      {/* Fixed form footer */}
      <div className="fixed bottom-0 left-0 right-0 z-30 border-t border-[#d4dbea] bg-white/95 px-4 py-3 shadow-[0_-4px_14px_rgba(15,23,42,0.05)] backdrop-blur md:left-[223px]">
        <div className="mx-auto flex max-w-[1120px] items-center justify-between gap-3">
          <Link
            href="/schedules"
            className="inline-flex items-center gap-1 text-[12px] font-medium text-[#64748b] hover:text-slate-900"
          >
            ← Batal
          </Link>

          <button
            type="submit"
            className="inline-flex h-[42px] items-center gap-2 rounded-lg bg-[#0756cf] px-5 text-[12px] font-semibold text-white shadow-sm transition hover:bg-blue-800 focus:outline-none focus:ring-2 focus:ring-blue-300 focus:ring-offset-2"
          >
            <Check size={15} />
            Simpan Jadwal &amp; Pengingat
          </button>
        </div>
      </div>
    </form>
  );
}
