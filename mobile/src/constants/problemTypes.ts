import type { RepairType } from "../types/api";

export interface ProblemOption {
  value: RepairType;
  label: string;
}

export const MVP_PROBLEM_OPTIONS: ProblemOption[] = [
  { value: "brake_grinding", label: "Brake Grinding/Squeal" },
  { value: "squealing_belt", label: "Squealing Belt" },
  { value: "battery_starter_click", label: "Battery/Starter Click" },
  { value: "check_engine_light", label: "Check-Engine Light" },
  { value: "oil_leak", label: "Oil Leak" },
];

export const ALL_PROBLEM_OPTIONS: ProblemOption[] = [
  ...MVP_PROBLEM_OPTIONS,
  { value: "other", label: "Other / Not Sure" },
];

export function isRepairType(value: unknown): value is RepairType {
  return (
    typeof value === "string" &&
    ALL_PROBLEM_OPTIONS.some((option) => option.value === value)
  );
}
