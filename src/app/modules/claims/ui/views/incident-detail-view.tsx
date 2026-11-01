"use client";

import { useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useTranslation } from "react-i18next";
import { toast } from "sonner";
import { CheckCircle2, Loader2, MapPin } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { CompactBreadcrumb } from "@/components/ui/mobile-breadcrumb";
import { openInApp } from "@/lib/utils/open-in-app";
import { Textarea } from "@/app/modules/home/ui/components/form-bits";
import { ErrorState } from "@/app/modules/home/ui/components/state-blocks";
import { driverHref, formatDateTime, shipHref, truckHref } from "@/app/modules/home/ui/lib/display";
import { useMyOrganizationId } from "@/app/modules/ratings/server/ratings";
import { useClaims, useIncident, useUpdateIncident, type Incident } from "../../server/claims";
import { IncidentStatusBadge, SeverityBadge } from "../components/badges";
import { IncidentAttachments } from "../components/incident-attachments";
import { ClaimRow } from "./claims-view";

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex items-start justify-between gap-3 border-b border-border/50 py-2 last:border-0">
      <span className="text-xs text-muted-foreground">{label}</span>
      <span className="text-right text-sm font-medium break-words">{children || "—"}</span>
    </div>
  );
}

function ResolvePanel({ incident }: { incident: Incident }) {
  const { t } = useTranslation("claims");
  const update = useUpdateIncident(incident.id);
  const [note, setNote] = useState("");
  const [open, setOpen] = useState(false);
  if (incident.status !== "open" && incident.status !== "investigating") return null;
  if (!open)
    return (
      <Button variant="outline" size="sm" className="gap-2" onClick={() => setOpen(true)}>
        <CheckCircle2 className="h-4 w-4" />
        {t("detail.mark_resolved")}
      </Button>
    );
  return (
    <div className="space-y-2 rounded-lg border p-3">
      <label htmlFor="resolution-note" className="text-xs font-medium">
        {t("detail.resolution_note")}
      </label>
      <Textarea id="resolution-note" rows={3} maxLength={2000} value={note} onChange={(e) => setNote(e.target.value)} />
      <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
        <Button variant="ghost" size="sm" disabled={update.isPending} onClick={() => setOpen(false)}>
          {t("report.cancel")}
        </Button>
        <Button
          size="sm"
          className="gap-2"
          disabled={update.isPending}
          onClick={() =>
            update.mutate(
              { status: "resolved", resolution_note: note.trim() || null },
              {
                onSuccess: () => {
                  toast.success(t("detail.resolved_done"));
                  setOpen(false);
                },
                onError: (e) => toast.error(e.message),
              },
            )
          }
        >
          {update.isPending && <Loader2 className="h-4 w-4 animate-spin" />}
          {t("detail.mark_resolved")}
        </Button>
      </div>
    </div>
  );
}

export function IncidentDetailView() {
  const { t } = useTranslation("claims");
  const params = useSearchParams();
  const id = Number(params.get("id")) || undefined;
  const { data: i, isLoading, isError, error, refetch } = useIncident(id);
  const claims = useClaims({ incident_id: id, per_page: 20 });
  const org = useMyOrganizationId();

  if (!id) return <ErrorState message={t("detail.missing_id")} />;
  if (isLoading)
    return (
      <div className="space-y-3">
        <Skeleton className="h-10 w-2/3" />
        <Skeleton className="h-48 w-full rounded-xl" />
      </div>
    );
  if (isError || !i) return <ErrorState message={error instanceof Error ? error.message : undefined} onRetry={() => refetch()} />;

  return (
    <div className="space-y-4 pb-8 animate-in fade-in duration-300">
      <div className="space-y-2">
        <CompactBreadcrumb parentLabel={t("title")} parentHref="/claims" currentLabel={`#${i.id}`} />
        <h1 className="text-lg sm:text-xl font-bold tracking-tight">{i.title || t(`incident_types.${i.type}`)}</h1>
        <div className="flex flex-wrap items-center gap-2">
          <SeverityBadge severity={i.severity} />
          <IncidentStatusBadge status={i.status} />
          <span className="text-[11px] text-muted-foreground">{t("detail.reported_at", { date: formatDateTime(i.created_at) })}</span>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <Card className="gap-0 py-0">
          <CardHeader className="p-4 pb-2">
            <CardTitle className="text-sm">{t("detail.details")}</CardTitle>
          </CardHeader>
          <CardContent className="p-4 pt-0">
            <Row label={t("report.type")}>{t(`incident_types.${i.type}`)}</Row>
            <Row label={t("report.occurred_at")}>{formatDateTime(i.occurred_at)}</Row>
            <Row label={t("detail.shipment")}>
              <Link href={shipHref(i.ship_id)} className="text-primary hover:underline">
                {t("list.ship_item", { ship: i.ship_id, item: i.ship_item_id ?? "—" })}
              </Link>
            </Row>
            {i.truck_id && (
              <Row label={t("detail.truck")}>
                <Link href={truckHref(i.truck_id)} className="text-primary hover:underline">
                  #{i.truck_id}
                </Link>
              </Row>
            )}
            {i.driver_id && (
              <Row label={t("detail.driver")}>
                <Link href={driverHref(i.driver_id)} className="text-primary hover:underline">
                  #{i.driver_id}
                </Link>
              </Row>
            )}
            {i.truck_alert_id && <Row label={t("detail.from_alert")}>#{i.truck_alert_id}</Row>}
            <Row label={t("report.location")}>
              {i.location_description}
              {i.latitude !== null && i.longitude !== null && (
                <button
                  type="button"
                  className="mt-1 flex items-center gap-1 text-xs text-primary hover:underline"
                  onClick={() => openInApp(`https://www.google.com/maps?q=${i.latitude},${i.longitude}`)}
                >
                  <MapPin className="h-3 w-3" />
                  {i.latitude}, {i.longitude}
                </button>
              )}
            </Row>
            <Row label={t("detail.reported_by")}>{t(`reported_by.${i.reported_by_role}`, { defaultValue: i.reported_by_role })}</Row>
            {i.description && (
              <div className="pt-2">
                <p className="text-xs text-muted-foreground">{t("report.description")}</p>
                <p className="mt-1 whitespace-pre-wrap text-sm">{i.description}</p>
              </div>
            )}
            {i.resolution_note && (
              <div className="mt-2 rounded-lg bg-emerald-50 p-2 text-sm dark:bg-emerald-950/30">
                <p className="text-xs text-muted-foreground">{t("detail.resolution_note")}</p>
                <p className="whitespace-pre-wrap">{i.resolution_note}</p>
              </div>
            )}
            <div className="pt-3">
              <ResolvePanel incident={i} />
            </div>
          </CardContent>
        </Card>

        <Card className="gap-0 py-0">
          <CardHeader className="p-4 pb-2">
            <CardTitle className="text-sm">{t("detail.attachments", { count: i.attachment_count })}</CardTitle>
          </CardHeader>
          <CardContent className="p-4 pt-0">
            <IncidentAttachments incidentId={i.id} canUpload={i.status !== "closed"} myOrganizationId={org.data} />
          </CardContent>
        </Card>
      </div>

      <Card className="gap-0 py-0">
        <CardHeader className="p-4 pb-2">
          <CardTitle className="text-sm">{t("detail.claims")}</CardTitle>
        </CardHeader>
        <CardContent className="p-4 pt-0">
          {claims.isLoading ? (
            <Skeleton className="h-12 w-full" />
          ) : claims.data && claims.data.items.length > 0 ? (
            <ul className="divide-y rounded-lg border">
              {claims.data.items.map((c) => (
                <ClaimRow key={c.id} c={c} />
              ))}
            </ul>
          ) : (
            <p className="text-xs text-muted-foreground">{t("detail.no_claims")}</p>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
