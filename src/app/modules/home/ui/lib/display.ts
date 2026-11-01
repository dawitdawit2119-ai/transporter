import type { TFunction } from "i18next";
import i18n from "@/i18n";
import { toNumber, type Money } from "../../server/api-fetch";

export function humanize(key: string | null | undefined): string {
  if (!key) return "—";
  return key
    .split("_")
    .map((w) => (w ? w.charAt(0).toUpperCase() + w.slice(1) : w))
    .join(" ");
}

function locale() {
  return i18n.language === "am" ? "am-ET" : "en-US";
}

export function formatMoney(value: Money | null | undefined, currency = "ETB"): string {
  const n = toNumber(value);
  try {
    return new Intl.NumberFormat(locale(), {
      style: "currency",
      currency,
      maximumFractionDigits: n % 1 === 0 ? 0 : 2,
    }).format(n);
  } catch {
    return `${n.toLocaleString()} ${currency}`;
  }
}

export function formatCompactMoney(value: Money | null | undefined, currency = "ETB"): string {
  const n = toNumber(value);
  try {
    return `${new Intl.NumberFormat(locale(), { notation: "compact", maximumFractionDigits: 1 }).format(n)} ${currency}`;
  } catch {
    return `${n.toLocaleString()} ${currency}`;
  }
}

/** Backend rates are 0..1 */
export function formatPercent(rate: number | null | undefined): string {
  if (rate === null || rate === undefined) return "—";
  return `${Math.round(rate * 1000) / 10}%`;
}

export function formatNumber(n: number | null | undefined, digits = 0): string {
  if (n === null || n === undefined || !Number.isFinite(n)) return "—";
  return n.toLocaleString(locale(), { maximumFractionDigits: digits });
}

export function formatDateTime(value: string | null | undefined): string {
  if (!value) return "—";
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return "—";
  return d.toLocaleString(locale(), { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" });
}

export function formatDay(value: string | null | undefined): string {
  if (!value) return "—";
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return "—";
  return d.toLocaleDateString(locale(), { year: "numeric", month: "short", day: "numeric" });
}

/** Local YYYY-MM-DD (not UTC) for <input type="date"> and the dashboard period. */
export function isoDay(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

/** "in 3 days" / "3 days ago" / "today" using the dashboard namespace. */
export function daysLeftLabel(t: TFunction, days: number | null | undefined): string {
  if (days === null || days === undefined) return "—";
  if (days === 0) return t("dashboard:units.today");
  if (days > 0) return t("dashboard:units.in_days", { count: days });
  return t("dashboard:units.days_ago", { count: Math.abs(days) });
}

export function errorMessage(err: unknown, fallback: string): string {
  return err instanceof Error && err.message ? err.message : fallback;
}

/** Ship detail lives at /ships/placeholder?id= for the static (Capacitor) export. */
export function shipHref(shipId: number): string {
  return `/ships/placeholder?id=${shipId}`;
}
export function driverHref(driverId: number): string {
  return `/drivers/placeholder?id=${driverId}`;
}
export function truckHref(truckId: number): string {
  return `/fleet/placeholder?id=${truckId}`;
}
