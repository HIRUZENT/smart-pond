export type Fr2Operator = "LT" | "LTE" | "GT" | "GTE" | "EQ";
export type Fr2Parameter = "PH" | "TEMPERATURE" | "TDS" | "FEEDER_REMAINING";
export type Fr2Logic = "AND" | "OR";
export type Fr2Movement = "IN" | "OUT";

export type Fr2Condition = {
  id: string;
  parameter: Fr2Parameter;
  operator: Fr2Operator;
  value: number;
  unit: string;
  label: string;
  deviceId?: string;
};
export type Fr2ConditionGroup = {
  id: string;
  operator: Fr2Logic;
  conditions: Fr2Condition[];
};
export type Fr2InventoryLine = {
  id: string;
  movement: Fr2Movement;
  itemId: string;
  quantity: number;
};
export const FR2_PARAMETERS = [
  { value: "PH", label: "pH", unit: "", hint: "Rentang aman mengikuti ambang kolam." },
  { value: "TEMPERATURE", label: "Suhu", unit: "°C", hint: "Rentang aman mengikuti ambang kolam." },
  { value: "TDS", label: "TDS (Total Dissolved Solids)", unit: "mg/L", hint: "Rentang aman mengikuti ambang kolam." },
  { value: "FEEDER_REMAINING", label: "Jumlah Sisa Pakan Feeder (Auto-Feeder)", unit: "kg", hint: "Contoh: 2,5 kg dari kapasitas hopper 25 kg." },
] as const;
export const FR2_OPERATORS = [
  { value: "LT", label: "< (Kurang dari)" },
  { value: "LTE", label: "≤ (Kurang dari atau sama dengan)" },
  { value: "GT", label: "> (Lebih besar dari)" },
  { value: "GTE", label: "≥ (Lebih besar dari atau sama dengan)" },
  { value: "EQ", label: "= (Sama dengan)" },
] as const;
