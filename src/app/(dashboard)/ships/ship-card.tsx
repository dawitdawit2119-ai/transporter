"use client";

import { format } from "date-fns";
import { ChevronRight, MapPin, Calendar } from "lucide-react";
import { cn } from "@/lib/utils";
import type { Ship } from "@/types/ship";
import { ShipStatusBadge } from "@/app/modules/shipments/ui/components/ship-status-badge";
import {
  TONE_CLASSES,
  shipStatusTone,
} from "@/app/modules/shipments/server/types/ship-status";

function formatLocation(s: string) {
  return (s || "-").replace(/_/g, " ").replace(/\b\w/g, (l) => l.toUpperCase());
}

function formatDate(dateStr: string | null) {
  if (!dateStr) return "—";
  try {
    return format(new Date(dateStr), "MMM d, yyyy");
  } catch {
    return "—";
  }
}

export function ShipCard({
  ship,
  onClick,
}: {
  ship: Ship;
  onClick?: () => void;
}) {
  const accent = TONE_CLASSES[shipStatusTone(ship.status)].accent;

  const origin = formatLocation(ship.origin);
  const destination = formatLocation(ship.destination);
  const facility = ship.pickup_facility?.name || ship.delivery_facility?.name;

  return (
    <article
      role={onClick ? "button" : undefined}
      onClick={onClick}
      className={cn(
        "relative flex rounded-2xl border border-border bg-card text-left overflow-hidden",
        "shadow-sm hover:shadow-md transition-all duration-200",
        "active:scale-[0.99]",
        onClick && "cursor-pointer touch-manipulation",
      )}
    >
      {/* Status accent bar */}
      <div
        className={cn(
          "absolute left-0 top-0 bottom-0 w-1 shrink-0",
          accent,
        )}
        aria-hidden
      />

      <div className="flex-1 min-w-0 pl-4 pr-3 py-4 flex flex-col gap-3">
        {/* Top row: ID + Status */}
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <span className="font-mono text-xs font-bold text-primary">
            #{ship.id}
          </span>
          <ShipStatusBadge status={ship.status} size="sm" />
        </div>

        {/* Route - hero */}
        <div className="space-y-0.5">
          <div className="flex items-center gap-1.5 text-foreground">
            <MapPin className="h-3.5 w-3.5 text-muted-foreground shrink-0" />
            <span className="text-sm font-semibold leading-tight">
              {origin}
              <span className="text-muted-foreground font-normal mx-1">→</span>
              {destination}
            </span>
          </div>
          {facility && (
            <p className="text-[11px] text-muted-foreground truncate pl-5">
              {facility}
            </p>
          )}
        </div>

        {/* Dates row */}
        <div className="flex items-center gap-4 text-muted-foreground pl-0.5">
          <div className="flex items-center gap-1.5">
            <Calendar className="h-3.5 w-3.5 shrink-0" />
            <span className="text-[11px] font-medium">
              {formatDate(ship.pickup_date)}
            </span>
          </div>
          <span className="text-border">·</span>
          <div className="flex items-center gap-1.5">
            <Calendar className="h-3.5 w-3.5 shrink-0" />
            <span className="text-[11px] font-medium">
              {formatDate(ship.delivery_date)}
            </span>
          </div>
        </div>
      </div>

      {/* CTA indicator */}
      {onClick && (
        <div className="flex items-center pr-3 shrink-0 self-center">
          <ChevronRight className="h-5 w-5 text-muted-foreground/60" />
        </div>
      )}
    </article>
  );
}
