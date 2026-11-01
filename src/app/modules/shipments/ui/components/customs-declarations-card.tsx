"use client";

import { useTranslation } from "react-i18next";
import { Eye, Landmark } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";
import { formatDate, formatDateTime } from "@/lib/format";
import { openInApp } from "@/lib/utils/open-in-app";
import { useShipCustomsDeclarations } from "@/app/modules/shipments/server/hooks/use-trip";
import type { CustomsStatus } from "@/app/modules/shipments/server/types/trip.types";

const STATUS_CLASS: Record<CustomsStatus, string> = {
  not_started: "bg-slate-400/10 text-slate-700 dark:text-slate-300",
  documents_submitted: "bg-blue-500/10 text-blue-700 dark:text-blue-400",
  under_assessment: "bg-indigo-500/10 text-indigo-700 dark:text-indigo-400",
  duty_assessed: "bg-violet-500/10 text-violet-700 dark:text-violet-400",
  duty_paid: "bg-cyan-500/10 text-cyan-700 dark:text-cyan-400",
  inspection: "bg-amber-500/10 text-amber-700 dark:text-amber-400",
  released: "bg-emerald-500/10 text-emerald-700 dark:text-emerald-400",
  held: "bg-red-500/10 text-red-700 dark:text-red-400",
};

/** Customs clearance status of a shipment (transporter: read only). */
export function CustomsDeclarationsCard({ shipId }: { shipId: number | string }) {
  const { t } = useTranslation(["trips"]);
  const { data: declarations = [], isLoading, isError } = useShipCustomsDeclarations(shipId);

  return (
    <Card className="border border-border bg-card">
      <CardHeader className="pb-2">
        <CardTitle className="flex items-center gap-2 text-sm font-semibold">
          <Landmark className="h-4 w-4 text-indigo-600" />
          {t("trips:customs.title")}
        </CardTitle>
        <p className="text-xs text-muted-foreground">{t("trips:customs.description")}</p>
      </CardHeader>
      <CardContent className="space-y-3">
        {isLoading ? (
          <Skeleton className="h-16 w-full" />
        ) : isError ? (
          <p className="text-sm text-muted-foreground">{t("trips:customs.unavailable")}</p>
        ) : declarations.length === 0 ? (
          <p className="text-sm text-muted-foreground">{t("trips:customs.empty")}</p>
        ) : (
          declarations.map((d) => (
            <div key={d.id} className="rounded-lg border p-3 space-y-2">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="text-sm font-semibold break-words">
                    {d.declaration_number
                      ? t("trips:customs.declaration", { number: d.declaration_number })
                      : t("trips:customs.declaration_pending")}
                  </p>
                  <p className="text-xs text-muted-foreground">
                    {t("trips:customs.office")}:{" "}
                    {t(`trips:customs.office_name.${d.customs_office}`, { defaultValue: d.customs_office })}
                  </p>
                </div>
                <span
                  className={cn(
                    "rounded-full px-2 py-0.5 text-[10px] font-semibold whitespace-nowrap",
                    STATUS_CLASS[d.status] ?? STATUS_CLASS.not_started,
                  )}
                >
                  {t(`trips:customs.status.${d.status}`, { defaultValue: d.status })}
                </span>
              </div>
              <div className="flex flex-wrap gap-x-3 gap-y-0.5 text-[11px] text-muted-foreground">
                {d.duty_amount != null && (
                  <span>
                    {t("trips:customs.duty")}: {Number(d.duty_amount).toLocaleString()} {d.duty_currency}
                  </span>
                )}
                {d.released_at ? (
                  <span>{t("trips:customs.released_at", { date: formatDate(d.released_at) })}</span>
                ) : (
                  <span>
                    {t("trips:customs.updated_at", {
                      date: formatDateTime(d.status_changed_at || d.updated_at),
                    })}
                  </span>
                )}
              </div>
              {d.documents.length > 0 && (
                <div className="flex flex-wrap gap-1.5">
                  {d.documents.map((doc) => (
                    <button
                      key={doc.id}
                      type="button"
                      disabled={!doc.presigned_url}
                      onClick={() => doc.presigned_url && openInApp(doc.presigned_url)}
                      className="inline-flex items-center gap-1 rounded-md border px-2 py-1 text-[11px] hover:bg-muted disabled:opacity-50"
                    >
                      <Eye className="h-3 w-3" />
                      {doc.original_filename || doc.document_type.replace(/_/g, " ")}
                    </button>
                  ))}
                </div>
              )}
              {d.events.length > 0 && (
                <details className="text-xs">
                  <summary className="cursor-pointer text-muted-foreground">{t("trips:customs.history")}</summary>
                  <ul className="mt-1 space-y-1 border-l pl-3">
                    {d.events.map((e) => (
                      <li key={e.id}>
                        <span className="font-medium">
                          {e.to_status
                            ? t(`trips:customs.status.${e.to_status}`, { defaultValue: e.to_status })
                            : "—"}
                        </span>{" "}
                        <span className="text-muted-foreground">· {formatDateTime(e.occurred_at)}</span>
                        {e.note && <p className="text-muted-foreground">{e.note}</p>}
                      </li>
                    ))}
                  </ul>
                </details>
              )}
            </div>
          ))
        )}
      </CardContent>
    </Card>
  );
}
