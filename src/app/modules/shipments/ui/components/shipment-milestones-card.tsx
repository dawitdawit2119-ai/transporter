"use client";

import { useMemo } from "react";
import { useTranslation } from "react-i18next";
import {
  AlertTriangle,
  CheckCircle2,
  Circle,
  Clock,
  Flag,
  Gauge,
  MapPin,
  Route,
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";
import { formatDate, formatDateTime } from "@/lib/format";
import {
  useShipEta,
  useShipMilestones,
} from "@/app/modules/shipments/server/hooks/use-trip";
import { isActiveShipStatus } from "@/app/modules/shipments/server/types/ship-status";
import type { ShipItemEta, ShipMilestone } from "@/app/modules/shipments/server/types/trip.types";
import { ShipItemStatusBadge } from "./ship-status-badge";

/** Corridor stages, in the order a Djibouti import goes through them. */
const STAGES = ["picked_up", "gate_out", "border", "dry_port", "customs_cleared", "delivered"] as const;
type Stage = (typeof STAGES)[number];

function stageOf(m: ShipMilestone): Stage | null {
  switch (m.type) {
    case "picked_up":
      return "picked_up";
    case "gate_out":
      return "gate_out";
    case "customs_cleared":
      return "customs_cleared";
    case "delivered":
      return "delivered";
    case "exited":
      if (m.geofence_type === "port") return "gate_out";
      if (m.geofence_type === "border") return "border";
      return null;
    case "entered":
      if (m.geofence_type === "border") return "border";
      if (m.geofence_type === "dry_port") return "dry_port";
      return null;
    default:
      return null;
  }
}

function useMilestoneLabel() {
  const { t } = useTranslation(["trips"]);
  return (m: ShipMilestone) => {
    const place =
      m.geofence_name ||
      (m.geofence_type ? t(`trips:milestones.place_type.${m.geofence_type}`) : "");
    return t(`trips:milestones.type.${m.type}`, { place, defaultValue: m.type });
  };
}

export function EtaBlock({ eta }: { eta?: ShipItemEta }) {
  const { t } = useTranslation(["trips"]);
  if (!eta) {
    return <p className="text-xs text-muted-foreground">{t("trips:eta.not_available")}</p>;
  }
  if (eta.status === "delivered") {
    return <p className="text-xs text-emerald-600">{t("trips:eta.delivered")}</p>;
  }
  return (
    <div className="space-y-1 text-xs">
      <div className="flex flex-wrap items-center gap-2">
        <span className="flex items-center gap-1 text-sm font-semibold text-foreground">
          <Clock className="h-3.5 w-3.5" />
          {eta.eta ? formatDateTime(eta.eta) : t("trips:eta.not_available")}
        </span>
        {eta.late ? (
          <span className="inline-flex items-center gap-1 rounded-full bg-red-500/10 px-2 py-0.5 text-[10px] font-semibold text-red-700 dark:text-red-400">
            <AlertTriangle className="h-3 w-3" />
            {t("trips:eta.late")}
          </span>
        ) : eta.eta ? (
          <span className="inline-flex items-center rounded-full bg-emerald-500/10 px-2 py-0.5 text-[10px] font-semibold text-emerald-700 dark:text-emerald-400">
            {t("trips:eta.on_time")}
          </span>
        ) : null}
      </div>
      <div className="flex flex-wrap gap-x-3 gap-y-0.5 text-muted-foreground">
        {eta.delivery_date && (
          <span className="flex items-center gap-1">
            <Flag className="h-3 w-3" />
            {t("trips:eta.due", { date: formatDate(eta.delivery_date) })}
          </span>
        )}
        {eta.remaining_km != null && (
          <span className="flex items-center gap-1">
            <Route className="h-3 w-3" />
            {t("trips:eta.remaining_km", { km: Math.round(eta.remaining_km) })}
          </span>
        )}
        {eta.speed_kmh != null && (
          <span className="flex items-center gap-1">
            <Gauge className="h-3 w-3" />
            {t("trips:eta.speed", { speed: Math.round(eta.speed_kmh) })}
          </span>
        )}
        {eta.confidence != null && (
          <span>{t("trips:eta.confidence", { pct: Math.round(eta.confidence * 100) })}</span>
        )}
      </div>
    </div>
  );
}

/** Milestone timeline + ETA per trip (only the transporter's own items). */
export function ShipmentMilestonesCard({
  shipId,
  shipStatus,
}: {
  shipId: number | string;
  shipStatus?: string | null;
}) {
  const { t } = useTranslation(["trips"]);
  const live = isActiveShipStatus(shipStatus);
  const milestonesQuery = useShipMilestones(shipId, { live });
  const etaQuery = useShipEta(shipId, { live });
  const label = useMilestoneLabel();

  const milestones = useMemo(() => milestonesQuery.data ?? [], [milestonesQuery.data]);
  const etas = useMemo(() => etaQuery.data ?? [], [etaQuery.data]);

  const items = useMemo(() => {
    const ids = new Set<number>();
    etas.forEach((e) => ids.add(e.ship_item_id));
    milestones.forEach((m) => ids.add(m.ship_item_id));
    return Array.from(ids)
      .sort((a, b) => a - b)
      .map((id) => {
        const events = milestones
          .filter((m) => m.ship_item_id === id)
          .sort((a, b) => new Date(a.occurred_at).getTime() - new Date(b.occurred_at).getTime());
        const reached = new Map<Stage, string>();
        events.forEach((m) => {
          const s = stageOf(m);
          if (s && !reached.has(s)) reached.set(s, m.occurred_at);
        });
        const hold = events.some((m) => m.type === "customs_hold") && !reached.has("customs_cleared");
        return { id, events, reached, hold, eta: etas.find((e) => e.ship_item_id === id) };
      });
  }, [milestones, etas]);

  return (
    <Card className="border border-border bg-card">
      <CardHeader className="pb-2">
        <CardTitle className="flex items-center gap-2 text-sm font-semibold">
          <MapPin className="h-4 w-4 text-emerald-600" />
          {t("trips:milestones.title")}
        </CardTitle>
        <p className="text-xs text-muted-foreground">{t("trips:milestones.description")}</p>
      </CardHeader>
      <CardContent className="space-y-3">
        {milestonesQuery.isLoading || etaQuery.isLoading ? (
          <Skeleton className="h-32 w-full" />
        ) : milestonesQuery.isError ? (
          <p className="text-sm text-muted-foreground">
            {t("trips:milestones.unavailable")}
            {milestonesQuery.error instanceof Error ? ` (${milestonesQuery.error.message})` : ""}
          </p>
        ) : items.length === 0 ? (
          <p className="text-sm text-muted-foreground">{t("trips:milestones.empty")}</p>
        ) : (
          items.map((item) => (
            <div key={item.id} className="rounded-lg border p-3 space-y-3">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <p className="text-sm font-semibold">{t("trips:milestones.trip_n", { id: item.id })}</p>
                {item.eta?.status && <ShipItemStatusBadge status={item.eta.status} size="sm" />}
              </div>

              <EtaBlock eta={item.eta} />

              <ol className="grid grid-cols-3 gap-2 sm:grid-cols-6">
                {STAGES.map((stage) => {
                  const at = item.reached.get(stage);
                  const isHold = stage === "customs_cleared" && item.hold;
                  return (
                    <li
                      key={stage}
                      className={cn(
                        "rounded-md border px-2 py-1.5 text-center",
                        at && "border-emerald-300 bg-emerald-50 dark:bg-emerald-950/30",
                        isHold && "border-amber-300 bg-amber-50 dark:bg-amber-950/30",
                      )}
                    >
                      <div className="flex justify-center">
                        {at ? (
                          <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                        ) : isHold ? (
                          <AlertTriangle className="h-4 w-4 text-amber-600" />
                        ) : (
                          <Circle className="h-4 w-4 text-muted-foreground/50" />
                        )}
                      </div>
                      <p className="mt-0.5 text-[11px] font-medium leading-tight">
                        {isHold
                          ? t("trips:milestones.stage.customs_hold")
                          : t(`trips:milestones.stage.${stage}`)}
                      </p>
                      {at && (
                        <p className="text-[10px] text-muted-foreground">
                          {formatDate(at, { month: "short", day: "numeric", year: undefined })}
                        </p>
                      )}
                    </li>
                  );
                })}
              </ol>

              {item.events.length > 0 && (
                <ul className="space-y-2 border-l pl-4">
                  {item.events.map((m) => (
                    <li key={m.id} className="relative text-sm">
                      <span
                        className={cn(
                          "absolute -left-[21px] top-1.5 h-2.5 w-2.5 rounded-full",
                          m.type === "customs_hold" ? "bg-amber-500" : "bg-emerald-500",
                        )}
                      />
                      <p className="font-medium">{label(m)}</p>
                      <p className="text-xs text-muted-foreground">
                        {formatDateTime(m.occurred_at)} · {t(`trips:milestones.source.${m.source}`)}
                      </p>
                      {m.note && <p className="text-xs text-muted-foreground">{m.note}</p>}
                    </li>
                  ))}
                </ul>
              )}
            </div>
          ))
        )}
      </CardContent>
    </Card>
  );
}
