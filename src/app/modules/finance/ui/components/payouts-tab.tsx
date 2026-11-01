"use client";

import { useState } from "react";
import { useTranslation } from "react-i18next";
import { cn } from "@/lib/utils";
import { usePayouts } from "../../server/hooks/use-finance";
import type { Payout } from "../../server/types/finance.types";
import { formatDateTimeShort, formatMoney } from "../../lib/format";
import { describeAccount } from "./statement-tab";
import {
  EmptyState,
  ErrorState,
  Field,
  ListSkeleton,
  PaginationBar,
  StatusBadge,
  ToneBadge,
} from "./shared";

const PER_PAGE = 20;

function PayoutRow({ p }: { p: Payout }) {
  const { t } = useTranslation("finance");
  const methodLabel = (m: string) => t(`method.${m}`, { defaultValue: m });
  const covered = p.covered_payable_ids ?? [];
  return (
    <li className="rounded-xl border border-border/60 bg-card p-3 sm:p-4">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="text-lg font-semibold tabular-nums">{formatMoney(p.amount, p.currency)}</p>
          <p className="text-xs text-muted-foreground">
            {p.reference || `#${p.id}`} · {formatDateTimeShort(p.created_at)}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-1.5">
          <ToneBadge tone="neutral">{t(`purpose.${p.purpose}`, { defaultValue: p.purpose })}</ToneBadge>
          <StatusBadge status={p.status} />
        </div>
      </div>

      <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-4">
        <Field label={t("payouts.method")}>{methodLabel(p.method)}</Field>
        <Field label={t("payouts.destination")}>{describeAccount(p.destination, methodLabel)}</Field>
        <Field label={t("payouts.provider_reference")}>
          <span className="font-mono text-xs">{p.provider_reference || "—"}</span>
        </Field>
        <Field label={t("payouts.sent_at")}>{formatDateTimeShort(p.sent_at)}</Field>
      </div>

      {p.purpose === "settlement" && covered.length > 0 && (
        <p className="mt-2 text-xs text-muted-foreground">
          {t("payouts.covers", { count: covered.length })}:{" "}
          <span className="font-mono">{covered.map((id) => `#${id}`).join(", ")}</span>
        </p>
      )}
      {p.purpose === "fuel_advance" && p.fuel_advance_id && (
        <p className="mt-2 text-xs text-muted-foreground">
          {t("payouts.for_fuel_advance", { id: p.fuel_advance_id })}
        </p>
      )}
      {p.status === "processing" && (
        <p className="mt-2 text-xs text-blue-700 dark:text-blue-300">{t("payouts.processing_hint")}</p>
      )}
      {p.status === "failed" && (
        <p className="mt-2 rounded-lg bg-red-50 p-2 text-sm text-red-800 dark:bg-red-950/30 dark:text-red-200">
          {t("payouts.failed_hint")}
          {p.failure_reason ? ` — ${p.failure_reason}` : ""}
        </p>
      )}
    </li>
  );
}

export function PayoutsTab() {
  const { t } = useTranslation("finance");
  const [page, setPage] = useState(1);
  const { data, isLoading, isError, error, refetch, isFetching } = usePayouts({
    page,
    per_page: PER_PAGE,
  });

  if (isLoading) return <ListSkeleton />;
  if (isError) return <ErrorState error={error} onRetry={() => refetch()} />;
  if (!data?.items.length) {
    return <EmptyState title={t("payouts.empty")} hint={t("payouts.empty_hint")} />;
  }
  return (
    <div className="space-y-3">
      <ul className={cn("space-y-2", isFetching && "opacity-60")}>
        {data.items.map((p) => (
          <PayoutRow key={p.id} p={p} />
        ))}
      </ul>
      <PaginationBar
        page={data.page}
        pages={data.pages}
        total={data.total}
        onPage={setPage}
        disabled={isFetching}
      />
    </div>
  );
}
