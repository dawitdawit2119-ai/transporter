"use client";

import { useTranslation } from "react-i18next";
import { cn } from "@/lib/utils";
import {
  TONE_CLASSES,
  normalizeStatus,
  shipItemStatusTone,
  shipStatusTone,
} from "@/app/modules/shipments/server/types/ship-status";

function Pill({
  label,
  tone,
  size = "md",
  className,
}: {
  label: string;
  tone: keyof typeof TONE_CLASSES;
  size?: "sm" | "md";
  className?: string;
}) {
  const c = TONE_CLASSES[tone];
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full font-semibold whitespace-nowrap",
        size === "sm" ? "px-2 py-0.5 text-[10px]" : "px-2.5 py-1 text-xs",
        c.bg,
        c.text,
        className,
      )}
    >
      <span className={cn("h-1.5 w-1.5 rounded-full", c.dot)} />
      {label}
    </span>
  );
}

/** Ship status (accepted_by_shipper → allocated → ready_for_pickup → in_transit → completed). */
export function ShipStatusBadge({
  status,
  size,
  className,
}: {
  status?: string | null;
  size?: "sm" | "md";
  className?: string;
}) {
  const { t } = useTranslation("shipments");
  const key = normalizeStatus(status);
  const label = key
    ? t(`shipments:status.${key}`, { defaultValue: key.replace(/_/g, " ") })
    : "—";
  return <Pill label={label} tone={shipStatusTone(key)} size={size} className={className} />;
}

/** Ship item (trip) status (accepted_by_shipper → started → picked_up → delivered). */
export function ShipItemStatusBadge({
  status,
  size,
  className,
}: {
  status?: string | null;
  size?: "sm" | "md";
  className?: string;
}) {
  const { t } = useTranslation("shipments");
  const key = normalizeStatus(status);
  const label = key
    ? t(`shipments:item_status.${key}`, { defaultValue: key.replace(/_/g, " ") })
    : "—";
  return <Pill label={label} tone={shipItemStatusTone(key)} size={size} className={className} />;
}
