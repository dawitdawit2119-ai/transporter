"use client";

import { useState } from "react";
import Link from "next/link";
import { useTranslation } from "react-i18next";
import { ExternalLink } from "lucide-react";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { cn } from "@/lib/utils";
import { usePayables } from "../../server/hooks/use-finance";
import {
  PAYABLE_STATUSES,
  type Payable,
  type PayableStatus,
} from "../../server/types/finance.types";
import { formatDateTimeShort, formatMoney, hoursUntil, toNumber } from "../../lib/format";
import { shipHref } from "../../lib/routes";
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

export function DueChip({ payable }: { payable: Payable }) {
  const { t } = useTranslation("finance");
  if (payable.status === "paid") {
    return <ToneBadge tone="good">{t("payables.paid_on", { date: formatDateTimeShort(payable.paid_at) })}</ToneBadge>;
  }
  const h = hoursUntil(payable.due_at);
  if (h < 0) {
    return <ToneBadge tone="bad">{t("payables.late_by", { count: -h })}</ToneBadge>;
  }
  return (
    <ToneBadge tone={h <= 12 ? "warn" : "info"}>
      {t("payables.due_in", { count: h })}
    </ToneBadge>
  );
}

function PayableRow({ p }: { p: Payable }) {
  const { t } = useTranslation("finance");
  const deductions =
    toNumber(p.commission_deducted) + toNumber(p.fuel_advance_deducted) + toNumber(p.claim_deducted);
  return (
    <li className="rounded-xl border border-border/60 bg-card p-3 sm:p-4">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="text-sm font-semibold">
            {t("payables.item_label", { id: p.ship_item_id })}
          </p>
          <Link
            href={shipHref(p.ship_id)}
            className="inline-flex items-center gap-1 text-xs text-primary hover:underline"
          >
            {t("payables.view_shipment", { id: p.ship_id })}
            <ExternalLink className="h-3 w-3" />
          </Link>
        </div>
        <div className="flex flex-wrap items-center gap-1.5">
          <StatusBadge status={p.status} />
          <DueChip payable={p} />
        </div>
      </div>

      <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-4">
        <Field label={t("payables.gross")}>{formatMoney(p.gross_amount, p.currency)}</Field>
        <Field label={t("payables.deductions")}>
          <span className={cn(deductions > 0 && "text-red-600 dark:text-red-400")}>
            {deductions > 0 ? "− " : ""}
            {formatMoney(deductions, p.currency)}
          </span>
        </Field>
        <Field label={t("payables.net")}>
          <span className="text-base font-semibold">{formatMoney(p.net_amount, p.currency)}</span>
        </Field>
        <Field label={t("payables.due_at")}>{formatDateTimeShort(p.due_at)}</Field>
      </div>

      <details className="mt-2 text-xs text-muted-foreground">
        <summary className="cursor-pointer select-none">{t("payables.breakdown")}</summary>
        <div className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-4">
          <Field label={t("totals.gross_freight")}>{formatMoney(p.gross_freight, p.currency)}</Field>
          <Field label={t("totals.returning_fees")}>{formatMoney(p.returning_fee, p.currency)}</Field>
          <Field label={t("totals.commission_deducted")}>
            {formatMoney(p.commission_deducted, p.currency)}
            {p.commission_prepaid ? ` (${t("payables.prepaid")})` : ""}
          </Field>
          <Field label={t("totals.fuel_advance_deducted")}>
            {formatMoney(p.fuel_advance_deducted, p.currency)}
          </Field>
          <Field label={t("totals.claim_deducted")}>{formatMoney(p.claim_deducted, p.currency)}</Field>
          <Field label={t("payables.delivered_at")}>{formatDateTimeShort(p.delivered_at)}</Field>
          {p.payout_id && <Field label={t("payables.payout")}>#{p.payout_id}</Field>}
        </div>
      </details>

      {p.status === "on_hold" && (
        <p className="mt-2 rounded-lg bg-red-50 p-2 text-sm text-red-800 dark:bg-red-950/30 dark:text-red-200">
          <span className="font-medium">{t("payables.hold_reason")}: </span>
          {p.hold_reason || t("payables.hold_no_reason")}
        </p>
      )}
    </li>
  );
}

export function PayablesTab() {
  const { t } = useTranslation("finance");
  const [page, setPage] = useState(1);
  const [status, setStatus] = useState<PayableStatus | "all">("all");
  const { data, isLoading, isError, error, refetch, isFetching } = usePayables({
    page,
    per_page: PER_PAGE,
    status: status === "all" ? undefined : status,
  });

  return (
    <div className="space-y-3">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-sm text-muted-foreground">{t("payables.intro")}</p>
        <Select
          value={status}
          onValueChange={(v) => {
            setStatus(v as PayableStatus | "all");
            setPage(1);
          }}
        >
          <SelectTrigger className="w-full sm:w-48">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">{t("common.all_statuses")}</SelectItem>
            {PAYABLE_STATUSES.map((s) => (
              <SelectItem key={s} value={s}>
                {t(`status.${s}`)}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      {isLoading ? (
        <ListSkeleton />
      ) : isError ? (
        <ErrorState error={error} onRetry={() => refetch()} />
      ) : !data?.items.length ? (
        <EmptyState title={t("payables.empty")} hint={t("payables.empty_hint")} />
      ) : (
        <>
          <ul className={cn("space-y-2", isFetching && "opacity-60")}>
            {data.items.map((p) => (
              <PayableRow key={p.id} p={p} />
            ))}
          </ul>
          <PaginationBar
            page={data.page}
            pages={data.pages}
            total={data.total}
            onPage={setPage}
            disabled={isFetching}
          />
        </>
      )}
    </div>
  );
}
