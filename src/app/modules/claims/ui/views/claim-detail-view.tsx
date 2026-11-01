"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useTranslation } from "react-i18next";
import { CheckCircle2, Circle, ShieldAlert } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { CompactBreadcrumb } from "@/components/ui/mobile-breadcrumb";
import { cn } from "@/lib/utils";
import { ErrorState } from "@/app/modules/home/ui/components/state-blocks";
import { formatDateTime, formatMoney, shipHref } from "@/app/modules/home/ui/lib/display";
import { useClaim } from "../../server/claims";
import { ClaimStatusBadge } from "../components/badges";
import { incidentDetailHref } from "../components/report-incident-dialog";

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex items-start justify-between gap-3 border-b border-border/50 py-2 last:border-0">
      <span className="text-xs text-muted-foreground">{label}</span>
      <span className="text-right text-sm font-medium break-words">{children ?? "—"}</span>
    </div>
  );
}

/** Read-only view of a claim filed against my organization. */
export function ClaimDetailView() {
  const { t } = useTranslation("claims");
  const params = useSearchParams();
  const id = Number(params.get("id")) || undefined;
  const { data: c, isLoading, isError, error, refetch } = useClaim(id);

  if (!id) return <ErrorState message={t("detail.missing_id")} />;
  if (isLoading)
    return (
      <div className="space-y-3">
        <Skeleton className="h-10 w-2/3" />
        <Skeleton className="h-48 w-full rounded-xl" />
      </div>
    );
  if (isError || !c) return <ErrorState message={error instanceof Error ? error.message : undefined} onRetry={() => refetch()} />;

  const open = c.status === "submitted" || c.status === "under_review";
  const steps = [
    { key: "submitted", at: c.submitted_at },
    { key: "under_review", at: c.review_started_at },
    { key: c.status === "rejected" ? "rejected" : "approved", at: c.decided_at },
    { key: "settled", at: c.settled_at },
  ];

  return (
    <div className="space-y-4 pb-8 max-w-3xl animate-in fade-in duration-300">
      <div className="space-y-2">
        <CompactBreadcrumb parentLabel={t("title")} parentHref="/claims?tab=claims" currentLabel={c.claim_number} />
        <h1 className="font-mono text-lg sm:text-xl font-bold tracking-tight">{c.claim_number}</h1>
        <div className="flex flex-wrap items-center gap-2">
          <ClaimStatusBadge status={c.status} />
          <span className="text-[11px] text-muted-foreground">{t(`claim_types.${c.claim_type}`)}</span>
        </div>
      </div>

      {open && (
        <div className="flex items-start gap-2 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-900 dark:border-amber-900 dark:bg-amber-950/30 dark:text-amber-200">
          <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{c.payable_hold_applied ? t("claim_detail.hold_active") : t("claim_detail.hold_possible")}</span>
        </div>
      )}
      {c.status === "approved" && c.deduction_amount !== null && (
        <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-900 dark:border-red-900 dark:bg-red-950/30 dark:text-red-200">
          {c.deduction_applied_at
            ? t("claim_detail.deducted", { amount: formatMoney(c.deduction_amount, c.currency), date: formatDateTime(c.deduction_applied_at) })
            : t("claim_detail.will_deduct", { amount: formatMoney(c.deduction_amount, c.currency) })}
        </div>
      )}

      <Card className="gap-0 py-0">
        <CardHeader className="p-4 pb-2">
          <CardTitle className="text-sm">{t("claim_detail.amounts")}</CardTitle>
        </CardHeader>
        <CardContent className="p-4 pt-0">
          <Row label={t("claim_detail.claimed")}>{formatMoney(c.claimed_amount, c.currency)}</Row>
          <Row label={t("claim_detail.approved")}>{c.approved_amount !== null ? formatMoney(c.approved_amount, c.currency) : "—"}</Row>
          <Row label={t("claim_detail.deduction")}>{c.deduction_amount !== null ? formatMoney(c.deduction_amount, c.currency) : "—"}</Row>
          <Row label={t("claim_detail.against")}>{t(`against.${c.against_party}`, { defaultValue: c.against_party })}</Row>
          <Row label={t("detail.shipment")}>
            <Link href={shipHref(c.ship_id)} className="text-primary hover:underline">
              {t("list.ship_item", { ship: c.ship_id, item: c.ship_item_id ?? "—" })}
            </Link>
          </Row>
          <Row label={t("claim_detail.incident")}>
            <Link href={incidentDetailHref(c.incident_id)} className="text-primary hover:underline">
              #{c.incident_id}
            </Link>
          </Row>
          {c.settlement_reference && <Row label={t("claim_detail.settlement_ref")}>{c.settlement_reference}</Row>}
          {c.description && (
            <div className="pt-2">
              <p className="text-xs text-muted-foreground">{t("claim_detail.description")}</p>
              <p className="mt-1 whitespace-pre-wrap text-sm">{c.description}</p>
            </div>
          )}
          {c.decision_note && (
            <div className="mt-3 rounded-lg bg-muted p-3">
              <p className="text-xs text-muted-foreground">{t("claim_detail.decision_note")}</p>
              <p className="mt-1 whitespace-pre-wrap text-sm">{c.decision_note}</p>
            </div>
          )}
        </CardContent>
      </Card>

      <Card className="gap-0 py-0">
        <CardHeader className="p-4 pb-2">
          <CardTitle className="text-sm">{t("claim_detail.timeline")}</CardTitle>
        </CardHeader>
        <CardContent className="p-4 pt-0">
          <ol className="space-y-3">
            {steps.map((s) => (
              <li key={s.key} className="flex items-center gap-3">
                {s.at ? (
                  <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
                ) : (
                  <Circle className="h-4 w-4 shrink-0 text-muted-foreground/40" />
                )}
                <span className={cn("flex-1 text-sm", !s.at && "text-muted-foreground")}>{t(`claim_statuses.${s.key}`)}</span>
                <span className="text-[11px] text-muted-foreground">{s.at ? formatDateTime(s.at) : ""}</span>
              </li>
            ))}
          </ol>
          <p className="mt-3 text-[11px] text-muted-foreground">{t("claim_detail.read_only")}</p>
        </CardContent>
      </Card>
    </div>
  );
}
