import type { OrderStatus, PharmacyStatus } from "./types";

export const ORDER_STATUS_LABEL: Record<OrderStatus, string> = {
  pending: "E re",
  accepted: "E pranuar",
  preparing: "Në përgatitje",
  ready_for_pickup: "Gati për korrierin",
  picked_up: "Në dërgim",
  delivered: "E dorëzuar",
  cancelled: "E anuluar",
  rejected: "E refuzuar",
};

export const ORDER_STATUS_COLOR: Record<OrderStatus, string> = {
  pending: "bg-amber-100 text-amber-800",
  accepted: "bg-sky-100 text-sky-800",
  preparing: "bg-indigo-100 text-indigo-800",
  ready_for_pickup: "bg-violet-100 text-violet-800",
  picked_up: "bg-blue-100 text-blue-800",
  delivered: "bg-emerald-100 text-emerald-800",
  cancelled: "bg-zinc-200 text-zinc-700",
  rejected: "bg-rose-100 text-rose-800",
};

export const PHARMACY_STATUS_LABEL: Record<PharmacyStatus, string> = {
  pending: "Në pritje",
  approved: "E aprovuar",
  rejected: "E refuzuar",
  suspended: "E pezulluar",
};

export function formatLek(value: number | string): string {
  const n = typeof value === "string" ? Number(value) : value;
  return `${new Intl.NumberFormat("sq-AL", { maximumFractionDigits: 0 }).format(n)} L`;
}

export function formatDateTime(iso: string): string {
  return new Intl.DateTimeFormat("sq-AL", {
    dateStyle: "short",
    timeStyle: "short",
    timeZone: "Europe/Tirane",
  }).format(new Date(iso));
}
