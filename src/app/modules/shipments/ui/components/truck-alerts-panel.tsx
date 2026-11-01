"use client";

import { useState } from "react";
import Link from "next/link";
import { useTranslation } from "react-i18next";
import { toast } from "sonner";
import {
  AlertTriangle,
  BellRing,
  CheckCheck,
  Clock,
  Loader2,
  MapPinOff,
  Moon,
  Route,
  SatelliteDish,
  Truck as TruckIcon,
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { cn } from "@/lib/utils";
import { formatDateTime } from "@/lib/format";
import {
  useAcknowledgeAlert,
  useTruckAlerts,
} from "@/app/modules/shipments/server/hooks/use-trip";
import { errorMessage } from "@/app/modules/shipments/server/lib/action-error";
import type {
  AlertSeverity,
  TruckAlert,
  TruckAlertType,
} from "@/app/modules/shipments/server/types/trip.types";

const TYPE_ICON: Record<TruckAlertType, React.ElementType> = {
  route_deviation: Route,
  unusual_stop: MapPinOff,
  night_stop: Moon,
  late: Clock,
  gps_offline: SatelliteDish,
};

const SEVERITY_CLASS: Record<AlertSeverity, string> = {
  low: "bg-slate-400/10 text-slate-700 dark:text-slate-300",
  medium: "bg-amber-500/10 text-amber-700 dark:text-amber-400",
  high: "bg-orange-500/10 text-orange-700 dark:text-orange-400",
  critical: "bg-red-500/10 text-red-700 dark:text-red-400",
};

function AlertRow({ alert, onAcknowledge }: { alert: TruckAlert; onAcknowledge: (a: TruckAlert) => void }) {
  const { t } = useTranslation(["trips"]);
  const Icon = TYPE_ICON[alert.type] ?? AlertTriangle;
  const open = !alert.resolved_at;
  return (
    <li className="flex gap-3 py-3">
      <div
        className={cn(
          "h-9 w-9 shrink-0 rounded-lg flex items-center justify-center",
          SEVERITY_CLASS[alert.severity] ?? SEVERITY_CLASS.medium,
        )}
      >
        <Icon className="h-4 w-4" />
      </div>
      <div className="min-w-0 flex-1 space-y-0.5">
        <div className="flex flex-wrap items-center gap-1.5">
          <p className="text-sm font-semibold">
            {t(`trips:alerts.type.${alert.type}`, { defaultValue: alert.type })}
          </p>
          <span
            className={cn(
              "rounded-full px-1.5 py-0.5 text-[10px] font-semibold",
              SEVERITY_CLASS[alert.severity] ?? SEVERITY_CLASS.medium,
            )}
          >
            {t(`trips:alerts.severity.${alert.severity}`, { defaultValue: alert.severity })}
          </span>
        </div>
        <p className="text-xs text-muted-foreground flex flex-wrap gap-x-2">
          {alert.ship_id != null && alert.ship_item_id != null && (
            <span>{t("trips:alerts.ship_trip", { ship: alert.ship_id, item: alert.ship_item_id })}</span>
          )}
          {alert.truck_id != null && (
            <span className="inline-flex items-center gap-1">
              <TruckIcon className="h-3 w-3" />
              {t("trips:alerts.truck_n", { id: alert.truck_id })}
            </span>
          )}
        </p>
        <p className="text-[11px] text-muted-foreground">
          {open
            ? t("trips:alerts.started", { date: formatDateTime(alert.started_at) })
            : t("trips:alerts.resolved", { date: formatDateTime(alert.resolved_at!) })}
        </p>
        {alert.acknowledged_at && (
          <p className="text-[11px] text-emerald-700 dark:text-emerald-400">
            <CheckCheck className="inline h-3 w-3 mr-1" />
            {t("trips:alerts.acknowledged", { date: formatDateTime(alert.acknowledged_at) })}
            {alert.acknowledgement_note ? ` — ${alert.acknowledgement_note}` : ""}
          </p>
        )}
      </div>
      <div className="flex flex-col items-end gap-1 shrink-0">
        {!alert.acknowledged_at && (
          <Button size="sm" variant="outline" className="h-8 text-xs" onClick={() => onAcknowledge(alert)}>
            {t("trips:alerts.acknowledge")}
          </Button>
        )}
        {alert.ship_id != null && (
          <Link
            href={`/ships/placeholder?id=${alert.ship_id}`}
            className="text-[11px] text-primary underline-offset-2 hover:underline"
          >
            {t("trips:alerts.view_ship")}
          </Link>
        )}
      </div>
    </li>
  );
}

/**
 * Truck alerts (route deviation, unusual / night stop, late, GPS offline) with acknowledge.
 * Pass `shipId` to show only one shipment's alerts.
 */
export function TruckAlertsPanel({
  shipId,
  perPage = 10,
  className,
}: {
  shipId?: number | string;
  perPage?: number;
  className?: string;
}) {
  const { t } = useTranslation(["trips", "common"]);
  const [openOnly, setOpenOnly] = useState(true);
  const [page, setPage] = useState(1);
  const [selected, setSelected] = useState<TruckAlert | null>(null);
  const [note, setNote] = useState("");

  const { data, isLoading, isError, error } = useTruckAlerts({
    ship_id: shipId,
    open_only: openOnly,
    page,
    per_page: perPage,
  });
  const acknowledge = useAcknowledgeAlert();

  const alerts = data?.items ?? [];
  const pages = data?.pages ?? 1;

  const submitAck = () => {
    if (!selected) return;
    acknowledge.mutate(
      { alertId: selected.id, note },
      {
        onSuccess: () => {
          toast.success(t("trips:alerts.acknowledged_toast"));
          setSelected(null);
          setNote("");
        },
        onError: (err) => toast.error(errorMessage(err, t("trips:trip.errors.generic"))),
      },
    );
  };

  return (
    <Card className={cn("border border-border bg-card", className)}>
      <CardHeader className="pb-2">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div>
            <CardTitle className="flex items-center gap-2 text-sm font-semibold">
              <BellRing className="h-4 w-4 text-amber-600" />
              {t("trips:alerts.title")}
              {openOnly && (data?.total ?? 0) > 0 && (
                <span className="rounded-full bg-red-500/10 px-2 py-0.5 text-[10px] font-bold text-red-700 dark:text-red-400">
                  {t("trips:alerts.open_count", { count: data?.total ?? 0 })}
                </span>
              )}
            </CardTitle>
            <p className="text-xs text-muted-foreground mt-0.5">{t("trips:alerts.description")}</p>
          </div>
          <div className="inline-flex rounded-lg border border-border p-0.5 text-xs">
            {[true, false].map((value) => (
              <button
                key={String(value)}
                type="button"
                onClick={() => {
                  setOpenOnly(value);
                  setPage(1);
                }}
                className={cn(
                  "rounded-md px-2.5 py-1 font-medium",
                  openOnly === value ? "bg-primary text-primary-foreground" : "text-muted-foreground",
                )}
              >
                {value ? t("trips:alerts.open_only") : t("trips:alerts.all")}
              </button>
            ))}
          </div>
        </div>
      </CardHeader>
      <CardContent>
        {isLoading ? (
          <div className="space-y-2">
            <Skeleton className="h-14 w-full" />
            <Skeleton className="h-14 w-full" />
          </div>
        ) : isError ? (
          <p className="text-sm text-destructive">
            {t("trips:alerts.load_error")} {error instanceof Error ? `(${error.message})` : ""}
          </p>
        ) : alerts.length === 0 ? (
          <p className="text-sm text-muted-foreground py-2">{t("trips:alerts.empty")}</p>
        ) : (
          <>
            <ul className="divide-y divide-border">
              {alerts.map((a) => (
                <AlertRow key={a.id} alert={a} onAcknowledge={setSelected} />
              ))}
            </ul>
            {pages > 1 && (
              <div className="flex items-center justify-between pt-2 text-xs">
                <Button
                  size="sm"
                  variant="ghost"
                  disabled={page <= 1}
                  onClick={() => setPage((p) => p - 1)}
                >
                  {t("trips:alerts.previous")}
                </Button>
                <span className="text-muted-foreground">
                  {t("trips:alerts.page_of", { page, pages })}
                </span>
                <Button
                  size="sm"
                  variant="ghost"
                  disabled={page >= pages}
                  onClick={() => setPage((p) => p + 1)}
                >
                  {t("trips:alerts.next")}
                </Button>
              </div>
            )}
          </>
        )}
      </CardContent>

      <Dialog
        open={!!selected}
        onOpenChange={(open) => {
          if (!open) {
            setSelected(null);
            setNote("");
          }
        }}
      >
        <DialogContent className="w-[95vw] sm:max-w-md rounded-2xl">
          <DialogHeader>
            <DialogTitle>{t("trips:alerts.acknowledge_title")}</DialogTitle>
            <DialogDescription>{t("trips:alerts.acknowledge_description")}</DialogDescription>
          </DialogHeader>
          {selected && (
            <p className="text-sm font-medium">
              {t(`trips:alerts.type.${selected.type}`, { defaultValue: selected.type })}
              {selected.truck_id != null && ` · ${t("trips:alerts.truck_n", { id: selected.truck_id })}`}
            </p>
          )}
          <textarea
            value={note}
            onChange={(e) => setNote(e.target.value)}
            maxLength={500}
            rows={3}
            placeholder={t("trips:alerts.note_placeholder")}
            className="w-full rounded-md border border-input bg-transparent px-3 py-2 text-sm shadow-xs outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
          />
          <DialogFooter className="flex flex-col-reverse sm:flex-row gap-2">
            <Button variant="outline" onClick={() => setSelected(null)} disabled={acknowledge.isPending}>
              {t("common:buttons.cancel")}
            </Button>
            <Button onClick={submitAck} disabled={acknowledge.isPending}>
              {acknowledge.isPending && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}
              {t("trips:alerts.acknowledge")}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </Card>
  );
}
