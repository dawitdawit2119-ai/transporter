"use client";

import { useTranslation } from "react-i18next";
import { cn } from "@/lib/utils";

const SEVERITY: Record<string, string> = {
  low: "bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300",
  medium: "bg-amber-100 text-amber-800 dark:bg-amber-950/50 dark:text-amber-300",
  high: "bg-orange-100 text-orange-800 dark:bg-orange-950/50 dark:text-orange-300",
  critical: "bg-red-100 text-red-700 dark:bg-red-950/50 dark:text-red-300",
};

const INCIDENT_STATUS: Record<string, string> = {
  open: "bg-sky-100 text-sky-800 dark:bg-sky-950/50 dark:text-sky-300",
  investigating: "bg-violet-100 text-violet-800 dark:bg-violet-950/50 dark:text-violet-300",
  resolved: "bg-emerald-100 text-emerald-800 dark:bg-emerald-950/50 dark:text-emerald-300",
  closed: "bg-muted text-muted-foreground",
};

const CLAIM_STATUS: Record<string, string> = {
  draft: "bg-muted text-muted-foreground",
  submitted: "bg-sky-100 text-sky-800 dark:bg-sky-950/50 dark:text-sky-300",
  under_review: "bg-violet-100 text-violet-800 dark:bg-violet-950/50 dark:text-violet-300",
  approved: "bg-red-100 text-red-700 dark:bg-red-950/50 dark:text-red-300",
  rejected: "bg-emerald-100 text-emerald-800 dark:bg-emerald-950/50 dark:text-emerald-300",
  settled: "bg-muted text-muted-foreground",
};

function Pill({ className, children }: { className?: string; children: React.ReactNode }) {
  return (
    <span className={cn("inline-flex shrink-0 items-center rounded-full px-2 py-0.5 text-[11px] font-semibold", className)}>
      {children}
    </span>
  );
}

export function SeverityBadge({ severity }: { severity: string }) {
  const { t } = useTranslation("claims");
  return <Pill className={SEVERITY[severity] ?? SEVERITY.low}>{t(`severities.${severity}`, { defaultValue: severity })}</Pill>;
}

export function IncidentStatusBadge({ status }: { status: string }) {
  const { t } = useTranslation("claims");
  return (
    <Pill className={INCIDENT_STATUS[status] ?? INCIDENT_STATUS.closed}>
      {t(`incident_statuses.${status}`, { defaultValue: status })}
    </Pill>
  );
}

/** For a transporter "approved" is bad news (money is deducted), "rejected" is good news. */
export function ClaimStatusBadge({ status }: { status: string }) {
  const { t } = useTranslation("claims");
  return (
    <Pill className={CLAIM_STATUS[status] ?? CLAIM_STATUS.draft}>{t(`claim_statuses.${status}`, { defaultValue: status })}</Pill>
  );
}
