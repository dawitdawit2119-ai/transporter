"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useTranslation } from "react-i18next";
import { ChevronRight, Info, Paperclip, Plus, ShieldAlert } from "lucide-react";
import { Button } from "@/components/ui/button";
import { NativeSelect } from "@/app/modules/home/ui/components/form-bits";
import { EmptyState, ErrorState, ListSkeleton, Pager, SegmentedTabs } from "@/app/modules/home/ui/components/state-blocks";
import { formatDateTime, formatDay, formatMoney } from "@/app/modules/home/ui/lib/display";
import {
  CLAIM_STATUSES,
  INCIDENT_STATUSES,
  INCIDENT_TYPES,
  useClaims,
  useIncidents,
  type Claim,
  type Incident,
} from "../../server/claims";
import { ClaimStatusBadge, IncidentStatusBadge, SeverityBadge } from "../components/badges";
import { incidentDetailHref, ReportIncidentDialog } from "../components/report-incident-dialog";
import { TruckAlertsList } from "../components/truck-alerts";

type Tab = "incidents" | "claims" | "alerts";

export function claimDetailHref(id: number) {
  return `/claims/claim?id=${id}`;
}

function IncidentRow({ i }: { i: Incident }) {
  const { t } = useTranslation("claims");
  return (
    <li>
      <Link href={incidentDetailHref(i.id)} className="flex items-center gap-3 p-3 hover:bg-muted/40">
        <div className="min-w-0 flex-1 space-y-1">
          <p className="flex flex-wrap items-center gap-2 text-sm font-medium">
            <span className="truncate">{i.title || t(`incident_types.${i.type}`)}</span>
            <SeverityBadge severity={i.severity} />
            <IncidentStatusBadge status={i.status} />
          </p>
          <p className="flex flex-wrap items-center gap-x-2 text-[11px] text-muted-foreground">
            <span>#{i.id}</span>
            <span>{t(`incident_types.${i.type}`)}</span>
            <span>{formatDateTime(i.occurred_at)}</span>
            <span>{t("list.ship_item", { ship: i.ship_id, item: i.ship_item_id ?? "—" })}</span>
            {i.attachment_count > 0 && (
              <span className="inline-flex items-center gap-0.5">
                <Paperclip className="h-3 w-3" />
                {i.attachment_count}
              </span>
            )}
            {i.reported_by_role !== "transporter" && <span>{t(`reported_by.${i.reported_by_role}`, { defaultValue: i.reported_by_role })}</span>}
          </p>
        </div>
        <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground" />
      </Link>
    </li>
  );
}

function IncidentsTab({ onReport }: { onReport: () => void }) {
  const { t } = useTranslation("claims");
  const [page, setPage] = useState(1);
  const [status, setStatus] = useState("");
  const [type, setType] = useState("");
  const { data, isLoading, isError, error, refetch, isFetching } = useIncidents({
    page,
    per_page: 20,
    status: status || undefined,
    type: type || undefined,
  });

  return (
    <div className="space-y-3">
      <div className="grid grid-cols-2 gap-2 sm:flex">
        <NativeSelect
          aria-label={t("filters.status")}
          value={status}
          onChange={(e) => {
            setStatus(e.target.value);
            setPage(1);
          }}
          className="h-8 text-xs sm:w-40"
        >
          <option value="">{t("filters.all_statuses")}</option>
          {INCIDENT_STATUSES.map((s) => (
            <option key={s} value={s}>
              {t(`incident_statuses.${s}`)}
            </option>
          ))}
        </NativeSelect>
        <NativeSelect
          aria-label={t("filters.type")}
          value={type}
          onChange={(e) => {
            setType(e.target.value);
            setPage(1);
          }}
          className="h-8 text-xs sm:w-40"
        >
          <option value="">{t("filters.all_types")}</option>
          {INCIDENT_TYPES.map((s) => (
            <option key={s} value={s}>
              {t(`incident_types.${s}`)}
            </option>
          ))}
        </NativeSelect>
      </div>
      {isLoading ? (
        <ListSkeleton rows={4} />
      ) : isError || !data ? (
        <ErrorState message={error instanceof Error ? error.message : undefined} onRetry={() => refetch()} />
      ) : data.items.length === 0 ? (
        <EmptyState
          title={t("list.incidents_empty")}
          description={t("list.incidents_empty_hint")}
          action={
            <Button size="sm" onClick={onReport} className="gap-1">
              <Plus className="h-4 w-4" />
              {t("report.button")}
            </Button>
          }
        />
      ) : (
        <>
          <ul className="divide-y rounded-xl border bg-card">
            {data.items.map((i) => (
              <IncidentRow key={i.id} i={i} />
            ))}
          </ul>
          <Pager page={data.page} pages={data.pages} onChange={setPage} disabled={isFetching} />
        </>
      )}
    </div>
  );
}

export function ClaimRow({ c }: { c: Claim }) {
  const { t } = useTranslation("claims");
  const open = c.status === "submitted" || c.status === "under_review";
  return (
    <li>
      <Link href={claimDetailHref(c.id)} className="flex items-center gap-3 p-3 hover:bg-muted/40">
        <div className="min-w-0 flex-1 space-y-1">
          <p className="flex flex-wrap items-center gap-2 text-sm font-medium">
            <span className="font-mono">{c.claim_number}</span>
            <ClaimStatusBadge status={c.status} />
            {open && c.payable_hold_applied && (
              <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2 py-0.5 text-[11px] font-semibold text-amber-800 dark:bg-amber-950/50 dark:text-amber-300">
                <ShieldAlert className="h-3 w-3" />
                {t("claims_tab.payout_held")}
              </span>
            )}
          </p>
          <p className="flex flex-wrap gap-x-2 text-[11px] text-muted-foreground">
            <span>{t(`claim_types.${c.claim_type}`)}</span>
            <span>{t("claims_tab.claimed", { amount: formatMoney(c.claimed_amount, c.currency) })}</span>
            {c.approved_amount !== null && (
              <span>{t("claims_tab.approved", { amount: formatMoney(c.approved_amount, c.currency) })}</span>
            )}
            <span>{formatDay(c.submitted_at ?? c.created_at)}</span>
          </p>
        </div>
        <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground" />
      </Link>
    </li>
  );
}

function ClaimsTab() {
  const { t } = useTranslation("claims");
  const [page, setPage] = useState(1);
  const [status, setStatus] = useState("");
  const { data, isLoading, isError, error, refetch, isFetching } = useClaims({ page, per_page: 20, status: status || undefined });

  return (
    <div className="space-y-3">
      <div className="flex items-start gap-2 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-900 dark:border-amber-900 dark:bg-amber-950/30 dark:text-amber-200">
        <Info className="mt-0.5 h-4 w-4 shrink-0" />
        <span>{t("claims_tab.hold_explain")}</span>
      </div>
      <NativeSelect
        aria-label={t("filters.status")}
        value={status}
        onChange={(e) => {
          setStatus(e.target.value);
          setPage(1);
        }}
        className="h-8 text-xs sm:w-44"
      >
        <option value="">{t("filters.all_statuses")}</option>
        {CLAIM_STATUSES.map((s) => (
          <option key={s} value={s}>
            {t(`claim_statuses.${s}`)}
          </option>
        ))}
      </NativeSelect>
      {isLoading ? (
        <ListSkeleton rows={3} />
      ) : isError || !data ? (
        <ErrorState message={error instanceof Error ? error.message : undefined} onRetry={() => refetch()} />
      ) : data.items.length === 0 ? (
        <EmptyState title={t("claims_tab.empty")} description={t("claims_tab.empty_hint")} />
      ) : (
        <>
          <ul className="divide-y rounded-xl border bg-card">
            {data.items.map((c) => (
              <ClaimRow key={c.id} c={c} />
            ))}
          </ul>
          <Pager page={data.page} pages={data.pages} onChange={setPage} disabled={isFetching} />
        </>
      )}
    </div>
  );
}

export function ClaimsView() {
  const { t } = useTranslation("claims");
  const router = useRouter();
  const params = useSearchParams();
  const raw = params.get("tab");
  const tab: Tab = raw === "claims" || raw === "alerts" ? raw : "incidents";
  const [reporting, setReporting] = useState(false);

  const setTab = (v: Tab) => router.replace(v === "incidents" ? "/claims" : `/claims?tab=${v}`, { scroll: false });

  return (
    <div className="space-y-4 pb-8 animate-in fade-in duration-300">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold tracking-tight">{t("title")}</h1>
          <p className="text-xs sm:text-sm text-muted-foreground">{t("subtitle")}</p>
        </div>
        <Button onClick={() => setReporting(true)} className="gap-2 self-start">
          <Plus className="h-4 w-4" />
          {t("report.button")}
        </Button>
      </div>

      <SegmentedTabs
        value={tab}
        onChange={setTab}
        options={[
          { value: "incidents", label: t("tabs.incidents") },
          { value: "claims", label: t("tabs.claims") },
          { value: "alerts", label: t("tabs.alerts") },
        ]}
      />

      {tab === "incidents" ? (
        <IncidentsTab onReport={() => setReporting(true)} />
      ) : tab === "claims" ? (
        <ClaimsTab />
      ) : (
        <TruckAlertsList />
      )}

      <ReportIncidentDialog open={reporting} onOpenChange={setReporting} />
    </div>
  );
}
