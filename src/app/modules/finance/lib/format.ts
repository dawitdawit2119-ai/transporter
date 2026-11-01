import i18n from "@/i18n";
import type { Money } from "../server/types/finance.types";

export function toNumber(value: Money | null | undefined): number {
  if (value === null || value === undefined || value === "") return 0;
  const n = typeof value === "number" ? value : Number(value);
  return Number.isFinite(n) ? n : 0;
}

function locale() {
  return i18n.language === "am" ? "am-ET" : "en-US";
}

/** "ETB 12,345.60" with exactly 2 decimals. */
export function formatMoney(
  value: Money | null | undefined,
  currency = "ETB",
): string {
  const n = toNumber(value);
  const formatted = n.toLocaleString(locale(), {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
  return `${currency || "ETB"} ${formatted}`;
}

export function formatDateTimeShort(value: string | null | undefined): string {
  if (!value) return "—";
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return "—";
  return d.toLocaleString(locale(), {
    year: "numeric",
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export function formatDateShort(value: string | null | undefined): string {
  if (!value) return "—";
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return "—";
  return d.toLocaleDateString(locale(), {
    year: "numeric",
    month: "short",
    day: "numeric",
  });
}

/** Whole hours from now until `iso` (negative when in the past). */
export function hoursUntil(iso: string, now = Date.now()): number {
  const ms = new Date(iso).getTime() - now;
  return ms >= 0 ? Math.ceil(ms / 3_600_000) : -Math.ceil(-ms / 3_600_000);
}

/** yyyy-mm-dd for a local date. */
export function toDateInput(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}
