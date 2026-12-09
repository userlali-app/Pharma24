import type { OrderStatus } from "./types";

export const ORDER_STATUS_LABEL: Record<OrderStatus, string> = {
  pending: "Në pritje të farmacisë",
  accepted: "Farmacia e pranoi",
  preparing: "Po përgatitet",
  ready_for_pickup: "Gati, pret korrierin",
  picked_up: "Korrieri është në rrugë",
  delivered: "U dorëzua",
  cancelled: "U anulua",
  rejected: "U refuzua",
};

export const ORDER_STATUS_COLOR: Record<OrderStatus, string> = {
  pending: "#b45309",
  accepted: "#0369a1",
  preparing: "#4338ca",
  ready_for_pickup: "#6d28d9",
  picked_up: "#1d4ed8",
  delivered: "#047857",
  cancelled: "#52525b",
  rejected: "#be123c",
};

export const ACTIVE_STATUSES: OrderStatus[] = ["pending", "accepted", "preparing", "ready_for_pickup", "picked_up"];

export function formatLek(value: number | string): string {
  const n = Math.round(typeof value === "string" ? Number(value) : value);
  return `${n.toString().replace(/\B(?=(\d{3})+(?!\d))/g, ".")} L`;
}

export function formatDateTime(iso: string): string {
  const d = new Date(iso);
  const pad = (x: number) => String(x).padStart(2, "0");
  return `${pad(d.getDate())}.${pad(d.getMonth() + 1)}.${d.getFullYear()} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

/** Distanca në km (formula haversine). */
export function distanceKm(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const R = 6371;
  const toRad = (x: number) => (x * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(a));
}

// Qendra e Tiranës (Sheshi Skënderbej) – përdoret kur nuk kemi vendndodhje.
export const TIRANA_CENTER = { latitude: 41.3275, longitude: 19.8187 };
