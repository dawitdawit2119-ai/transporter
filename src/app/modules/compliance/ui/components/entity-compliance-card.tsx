"use client";

import { useState } from "react";
import Link from "next/link";
import { useTranslation } from "react-i18next";
import { CalendarClock, Plus, ShieldAlert, ShieldCheck, ShieldQuestion } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";
import { formatDay } from "@/app/modules/home/ui/lib/display";
import {
  useComplianceCheck,
  useComplianceItems,
  type ComplianceCheck,
  type ComplianceItem,
} from "../../server/compliance";
import { ComplianceItemDialog } from "./compliance-item-dialog";
import { ComplianceItemRow } from "./compliance-item-row";
import { DeleteComplianceItemDialog } from "./delete-compliance-item-dialog";

/** Small pill: compliant / not compliant / unknown. */
export function ComplianceCheckBadge({
  entityType,
  entityId,
  className,
}: {
  entityType: "truck" | "driver";
  entityId: number;
  className?: string;
}) {
  const { t } = useTranslation(["compliance"]);
  const { data, isLoading, isError } = useComplianceCheck(entityType, entityId);
  if (isLoading) return <Skeleton className={cn("h-5 w-24 rounded-full", className)} />;
  return <CheckPill check={isError ? undefined : data} className={className} title={isError ? t("compliance:check.unknown") : undefined} />;
}

function CheckPill({ check, className, title }: { check?: ComplianceCheck; className?: string; title?: string }) {
  const { t } = useTranslation(["compliance"]);
  if (!check) {
    return (
      <span
        title={title}
        className={cn("inline-flex items-center gap-1 rounded-full bg-muted px-2 py-0.5 text-[11px] font-semibold text-muted-foreground", className)}
      >
        <ShieldQuestion className="h-3.5 w-3.5" />
        {t("compliance:check.unknown")}
      </span>
    );
  }
  return check.compliant ? (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2 py-0.5 text-[11px] font-semibold text-emerald-800 dark:bg-emerald-950/50 dark:text-emerald-300",
        className,
      )}
    >
      <ShieldCheck className="h-3.5 w-3.5" />
      {t("compliance:check.compliant")}
    </span>
  ) : (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded-full bg-red-100 px-2 py-0.5 text-[11px] font-semibold text-red-700 dark:bg-red-950/50 dark:text-red-300",
        className,
      )}
    >
      <ShieldAlert className="h-3.5 w-3.5" />
      {t("compliance:check.not_compliant", { count: check.issues.length })}
    </span>
  );
}

/**
 * Compliance section for a truck or driver detail page: status pill, blocking issues,
 * the entity's compliance items and an "add item" action.
 */
export function EntityComplianceCard({
  entityType,
  entityId,
  className,
}: {
  entityType: "truck" | "driver";
  entityId: number;
  className?: string;
}) {
  const { t } = useTranslation(["compliance"]);
  const check = useComplianceCheck(entityType, entityId);
  const items = useComplianceItems({ entity_type: entityType, entity_id: entityId, per_page: 50 });
  const [adding, setAdding] = useState(false);
  const [editing, setEditing] = useState<ComplianceItem | null>(null);
  const [deleting, setDeleting] = useState<ComplianceItem | null>(null);

  const sorted = [...(items.data?.items ?? [])].sort(
    (a, b) => new Date(a.expires_at).getTime() - new Date(b.expires_at).getTime(),
  );

  return (
    <section className={cn("rounded-xl border border-border/50 bg-card shadow-sm overflow-hidden", className)}>
      <div className="flex items-center justify-between gap-2 border-b border-border/50 bg-muted/30 p-3">
        <div className="flex items-center gap-2 min-w-0">
          <div className="rounded-lg bg-primary/10 p-1.5 text-primary">
            <CalendarClock className="h-3.5 w-3.5" />
          </div>
          <span className="truncate text-xs font-semibold uppercase tracking-wider text-muted-foreground">
            {t("compliance:card.title")}
          </span>
          {check.isLoading ? (
            <Skeleton className="h-5 w-20 rounded-full" />
          ) : (
            <CheckPill check={check.isError ? undefined : check.data} />
          )}
        </div>
        <Button variant="outline" size="sm" className="h-7 gap-1 text-xs" onClick={() => setAdding(true)}>
          <Plus className="h-3.5 w-3.5" />
          {t("compliance:card.add")}
        </Button>
      </div>

      <div className="space-y-3 p-3">
        {check.data && !check.data.compliant && check.data.issues.length > 0 && (
          <div className="rounded-lg border border-red-200 bg-red-50 p-2.5 text-xs text-red-800 dark:border-red-900 dark:bg-red-950/30 dark:text-red-200">
            <p className="font-medium">{t(`compliance:card.blocked_${entityType}`)}</p>
            <ul className="mt-1 list-disc space-y-0.5 pl-4">
              {check.data.issues.map((i, idx) => (
                <li key={`${i.item_type}-${i.item_id ?? idx}`}>
                  {t(`compliance:item_types.${i.item_type}`, { defaultValue: i.item_type })}
                  {" — "}
                  {i.reason === "missing"
                    ? t("compliance:check.missing")
                    : t("compliance:check.expired_on", { date: formatDay(i.expires_at) })}
                </li>
              ))}
            </ul>
          </div>
        )}

        {items.isLoading ? (
          <Skeleton className="h-14 w-full rounded-lg" />
        ) : items.isError ? (
          <p className="text-xs text-destructive">{t("compliance:card.load_failed")}</p>
        ) : sorted.length === 0 ? (
          <p className="text-xs text-muted-foreground">{t("compliance:card.empty")}</p>
        ) : (
          <ul className="divide-y rounded-lg border">
            {sorted.map((it) => (
              <ComplianceItemRow
                key={it.id}
                item={it}
                showEntity={false}
                onEdit={setEditing}
                onDelete={setDeleting}
              />
            ))}
          </ul>
        )}
        <Link href="/compliance" className="inline-block text-xs font-medium text-primary hover:underline">
          {t("compliance:card.open_calendar")}
        </Link>
      </div>

      <ComplianceItemDialog
        open={adding || !!editing}
        onOpenChange={(o) => {
          if (!o) {
            setAdding(false);
            setEditing(null);
          }
        }}
        item={editing}
        defaults={{ entity_type: entityType, entity_id: entityId }}
      />
      <DeleteComplianceItemDialog item={deleting} onClose={() => setDeleting(null)} />
    </section>
  );
}
