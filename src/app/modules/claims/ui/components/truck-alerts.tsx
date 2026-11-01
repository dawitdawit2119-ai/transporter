"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useTranslation } from "react-i18next";
import { toast } from "sonner";
import { AlertTriangle, Loader2, Siren } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Field, NativeSelect, Textarea } from "@/app/modules/home/ui/components/form-bits";
import { EmptyState, ErrorState, ListSkeleton, Pager } from "@/app/modules/home/ui/components/state-blocks";
import { formatDateTime, shipHref, truckHref } from "@/app/modules/home/ui/lib/display";
import {
  INCIDENT_SEVERITIES,
  INCIDENT_TYPES,
  useIncidentFromAlert,
  useTruckAlerts,
  type IncidentSeverity,
  type IncidentType,
  type TruckAlert,
} from "../../server/claims";
import { SeverityBadge } from "./badges";
import { incidentDetailHref } from "./report-incident-dialog";

/**
 * Raise an incident from a GPS truck alert (idempotent: returns the existing incident if one exists).
 * Embed next to any alert: `<RaiseIncidentFromAlertButton alertId={alert.id} />`.
 */
export function RaiseIncidentFromAlertButton({
  alertId,
  defaultSeverity,
  size = "sm",
  className,
}: {
  alertId: number;
  defaultSeverity?: IncidentSeverity;
  size?: "sm" | "default";
  className?: string;
}) {
  const { t } = useTranslation(["claims"]);
  const router = useRouter();
  const raise = useIncidentFromAlert();
  const [open, setOpen] = useState(false);
  const [type, setType] = useState<"" | IncidentType>("");
  const [severity, setSeverity] = useState<"" | IncidentSeverity>(defaultSeverity ?? "");
  const [description, setDescription] = useState("");

  const submit = () =>
    raise.mutate(
      {
        alertId,
        payload: {
          ...(type ? { type } : {}),
          ...(severity ? { severity } : {}),
          ...(description.trim() ? { description: description.trim() } : {}),
        },
      },
      {
        onSuccess: ({ incident, message }) => {
          toast.success(
            message && /already/i.test(message) ? t("claims:alerts.already_raised") : t("claims:alerts.raised"),
          );
          setOpen(false);
          router.push(incidentDetailHref(incident.id));
        },
        onError: (e) => toast.error(e.message),
      },
    );

  return (
    <>
      <Button size={size} variant="outline" className={className} onClick={() => setOpen(true)}>
        <Siren className="mr-1 h-4 w-4" />
        {t("claims:alerts.raise")}
      </Button>
      <Dialog open={open} onOpenChange={(o) => !raise.isPending && setOpen(o)}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>{t("claims:alerts.raise_title")}</DialogTitle>
            <DialogDescription>{t("claims:alerts.raise_subtitle")}</DialogDescription>
          </DialogHeader>
          <div className="space-y-3">
            <div className="grid grid-cols-2 gap-3">
              <Field label={t("claims:report.type")} htmlFor={`ra-type-${alertId}`}>
                <NativeSelect id={`ra-type-${alertId}`} value={type} onChange={(e) => setType(e.target.value as IncidentType | "")}>
                  <option value="">{t("claims:alerts.from_alert")}</option>
                  {INCIDENT_TYPES.map((x) => (
                    <option key={x} value={x}>
                      {t(`claims:incident_types.${x}`)}
                    </option>
                  ))}
                </NativeSelect>
              </Field>
              <Field label={t("claims:report.severity")} htmlFor={`ra-sev-${alertId}`}>
                <NativeSelect
                  id={`ra-sev-${alertId}`}
                  value={severity}
                  onChange={(e) => setSeverity(e.target.value as IncidentSeverity | "")}
                >
                  <option value="">{t("claims:alerts.from_alert")}</option>
                  {INCIDENT_SEVERITIES.map((x) => (
                    <option key={x} value={x}>
                      {t(`claims:severities.${x}`)}
                    </option>
                  ))}
                </NativeSelect>
              </Field>
            </div>
            <Field label={t("claims:report.description")} htmlFor={`ra-desc-${alertId}`}>
              <Textarea
                id={`ra-desc-${alertId}`}
                rows={3}
                maxLength={2000}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
              />
            </Field>
          </div>
          <DialogFooter className="flex-col-reverse gap-2 sm:flex-row">
            <Button variant="outline" disabled={raise.isPending} onClick={() => setOpen(false)}>
              {t("claims:report.cancel")}
            </Button>
            <Button disabled={raise.isPending} onClick={submit} className="gap-2">
              {raise.isPending && <Loader2 className="h-4 w-4 animate-spin" />}
              {t("claims:alerts.raise")}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}

function AlertRow({ a }: { a: TruckAlert }) {
  const { t } = useTranslation(["claims"]);
  return (
    <li className="flex flex-col gap-2 p-3 sm:flex-row sm:items-center">
      <div className="flex min-w-0 flex-1 items-start gap-3">
        <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
        <div className="min-w-0">
          <p className="flex flex-wrap items-center gap-2 text-sm font-medium">
            {t(`claims:alert_types.${a.type}`, { defaultValue: a.type })}
            <SeverityBadge severity={a.severity} />
            {a.resolved_at && <span className="text-[11px] font-normal text-muted-foreground">{t("claims:alerts.resolved")}</span>}
          </p>
          <p className="text-[11px] text-muted-foreground">
            {formatDateTime(a.started_at)}
            {a.truck_id && (
              <>
                {" · "}
                <Link href={truckHref(a.truck_id)} className="hover:underline">
                  {t("claims:alerts.truck_n", { id: a.truck_id })}
                </Link>
              </>
            )}
            {a.ship_id && (
              <>
                {" · "}
                <Link href={shipHref(a.ship_id)} className="hover:underline">
                  {t("claims:alerts.ship_n", { id: a.ship_id })}
                </Link>
              </>
            )}
          </p>
        </div>
      </div>
      <RaiseIncidentFromAlertButton alertId={a.id} defaultSeverity={a.severity} className="self-start sm:self-auto" />
    </li>
  );
}

/** Recent GPS alerts for my trucks with "raise incident". */
export function TruckAlertsList({ truckId }: { truckId?: number }) {
  const { t } = useTranslation(["claims"]);
  const [page, setPage] = useState(1);
  const [openOnly, setOpenOnly] = useState(true);
  const { data, isLoading, isError, error, refetch, isFetching } = useTruckAlerts({
    page,
    per_page: 20,
    open_only: openOnly,
    truck_id: truckId,
  });

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between gap-2">
        <p className="text-xs text-muted-foreground">{t("claims:alerts.explain")}</p>
        <label className="flex shrink-0 items-center gap-1.5 text-xs">
          <input
            type="checkbox"
            checked={openOnly}
            onChange={(e) => {
              setOpenOnly(e.target.checked);
              setPage(1);
            }}
            className="h-4 w-4 accent-primary"
          />
          {t("claims:alerts.open_only")}
        </label>
      </div>
      {isLoading ? (
        <ListSkeleton rows={3} />
      ) : isError || !data ? (
        <ErrorState message={error instanceof Error ? error.message : undefined} onRetry={() => refetch()} />
      ) : data.items.length === 0 ? (
        <EmptyState title={t("claims:alerts.empty")} />
      ) : (
        <>
          <ul className="divide-y rounded-xl border bg-card">
            {data.items.map((a) => (
              <AlertRow key={a.id} a={a} />
            ))}
          </ul>
          <Pager page={data.page} pages={data.pages} onChange={setPage} disabled={isFetching} />
        </>
      )}
    </div>
  );
}
