"use client";

import { useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { toast } from "sonner";
import {
  AlertTriangle,
  CalendarClock,
  Download,
  Hourglass,
  Landmark,
  Loader2,
  PauseCircle,
  Wallet,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { cn } from "@/lib/utils";
import { useStatement } from "../../server/hooks/use-finance";
import { financeApi } from "../../server/api/finance.api";
import type {
  MaskedDestination,
  NextPayoutEstimate,
  StatementRange,
} from "../../server/types/finance.types";
import {
  formatDateTimeShort,
  formatMoney,
  toDateInput,
  toNumber,
} from "../../lib/format";
import { ErrorState, ListSkeleton } from "./shared";

function defaultRange(): StatementRange {
  const now = new Date();
  return {
    from: toDateInput(new Date(now.getFullYear(), now.getMonth(), 1)),
    to: toDateInput(now),
  };
}

export function describeAccount(
  acc: MaskedDestination | null | undefined,
  methodLabel: (m: string) => string,
): string {
  if (!acc) return "—";
  const number =
    acc.account_number_masked ?? acc.account_number ?? acc.phone_masked ?? acc.phone ?? "";
  const head = acc.bank_name || (acc.method ? methodLabel(String(acc.method)) : "");
  return [head, number].filter(Boolean).join(" · ");
}

function TotalTile({
  label,
  value,
  currency,
  emphasis,
  negative,
}: {
  label: string;
  value: number;
  currency: string;
  emphasis?: boolean;
  negative?: boolean;
}) {
  return (
    <div
      className={cn(
        "rounded-xl border border-border/60 bg-card p-3",
        emphasis && "border-primary/40 bg-primary/5",
      )}
    >
      <p className="text-[11px] uppercase tracking-wide text-muted-foreground">{label}</p>
      <p
        className={cn(
          "mt-1 text-base font-semibold tabular-nums sm:text-lg",
          negative && value > 0 && "text-red-600 dark:text-red-400",
        )}
      >
        {negative && value > 0 ? "− " : ""}
        {formatMoney(value, currency)}
      </p>
    </div>
  );
}

function NextPayoutCard({ next }: { next: NextPayoutEstimate }) {
  const { t } = useTranslation("finance");
  const methodLabel = (m: string) => t(`method.${m}`, { defaultValue: m });
  const currency = next.currency || "ETB";
  return (
    <Card className="gap-3">
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-base">
          <Wallet className="h-5 w-5 text-primary" />
          {t("statement.next_payout.title")}
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="text-3xl font-bold tabular-nums">
              {formatMoney(next.estimated_amount, currency)}
            </p>
            <p className="text-sm text-muted-foreground">
              {t("statement.next_payout.payable_count", { count: next.payable_count })}
            </p>
          </div>
          <div className="flex items-center gap-2 text-sm">
            <CalendarClock className="h-4 w-4 text-muted-foreground" />
            <span className="text-muted-foreground">{t("statement.next_payout.pay_by")}:</span>
            <span className="font-medium">
              {next.estimated_pay_by
                ? formatDateTimeShort(next.estimated_pay_by)
                : t("statement.next_payout.nothing_due")}
            </span>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
          <div className="flex items-center gap-2 rounded-lg bg-muted/50 p-2 text-sm">
            <Hourglass className="h-4 w-4 text-blue-600" />
            <span>
              {t("statement.next_payout.in_flight", {
                count: next.in_flight_count,
                amount: formatMoney(next.in_flight_amount, currency),
              })}
            </span>
          </div>
          <div className="flex items-center gap-2 rounded-lg bg-muted/50 p-2 text-sm">
            <PauseCircle className="h-4 w-4 text-red-600" />
            <span>
              {t("statement.next_payout.on_hold", {
                count: next.on_hold_count,
                amount: formatMoney(next.on_hold_amount, currency),
              })}
            </span>
          </div>
          <div className="flex items-center gap-2 rounded-lg bg-muted/50 p-2 text-sm min-w-0">
            <Landmark className="h-4 w-4 shrink-0 text-green-600" />
            <span className="truncate">
              {next.default_account
                ? describeAccount(next.default_account, methodLabel)
                : t("statement.next_payout.no_account")}
            </span>
          </div>
        </div>

        {(!next.default_account || next.on_hold_count > 0) && (
          <ul className="space-y-1 rounded-lg border border-amber-300/60 bg-amber-50 p-3 text-sm text-amber-900 dark:bg-amber-950/30 dark:text-amber-200">
            {!next.default_account && (
              <li className="flex gap-2">
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
                {t("statement.next_payout.note_no_account")}
              </li>
            )}
            {next.on_hold_count > 0 && (
              <li className="flex gap-2">
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
                {t("statement.next_payout.note_on_hold", { count: next.on_hold_count })}
              </li>
            )}
          </ul>
        )}
        <p className="text-xs text-muted-foreground">{t("statement.next_payout.sla_hint")}</p>
      </CardContent>
    </Card>
  );
}

export function StatementTab() {
  const { t } = useTranslation("finance");
  const [range, setRange] = useState<StatementRange>(defaultRange);
  const [downloading, setDownloading] = useState(false);
  const { data, isLoading, isError, error, refetch, isFetching } = useStatement(range);

  const extra = useMemo(() => {
    const payables = data?.payables ?? [];
    return {
      grossFreight: payables.reduce((s, p) => s + toNumber(p.gross_freight), 0),
      returningFees: payables.reduce((s, p) => s + toNumber(p.returning_fee), 0),
      currency: payables[0]?.currency ?? data?.next_payout?.currency ?? "ETB",
    };
  }, [data]);

  const onDownload = async () => {
    setDownloading(true);
    try {
      await financeApi.downloadStatementPdf(range);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : t("statement.download_failed"));
    } finally {
      setDownloading(false);
    }
  };

  const totals = data?.totals ?? {};
  const cur = extra.currency;
  const invalidRange = !!range.from && !!range.to && range.from > range.to;

  return (
    <div className="space-y-4">
      {data?.next_payout && <NextPayoutCard next={data.next_payout} />}

      <Card className="gap-3">
        <CardHeader>
          <CardTitle className="text-base">{t("statement.title")}</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
            <div className="grid flex-1 grid-cols-2 gap-3">
              <div className="space-y-1">
                <Label htmlFor="fin-from">{t("statement.from")}</Label>
                <Input
                  id="fin-from"
                  type="date"
                  value={range.from ?? ""}
                  max={range.to}
                  onChange={(e) => setRange((r) => ({ ...r, from: e.target.value || undefined }))}
                />
              </div>
              <div className="space-y-1">
                <Label htmlFor="fin-to">{t("statement.to")}</Label>
                <Input
                  id="fin-to"
                  type="date"
                  value={range.to ?? ""}
                  min={range.from}
                  onChange={(e) => setRange((r) => ({ ...r, to: e.target.value || undefined }))}
                />
              </div>
            </div>
            <Button
              variant="outline"
              onClick={onDownload}
              disabled={downloading || invalidRange}
              className="w-full sm:w-auto"
            >
              {downloading ? (
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              ) : (
                <Download className="mr-2 h-4 w-4" />
              )}
              {t("statement.download_pdf")}
            </Button>
          </div>

          {invalidRange ? (
            <p className="text-sm text-destructive">{t("statement.invalid_range")}</p>
          ) : isLoading ? (
            <ListSkeleton rows={3} />
          ) : isError ? (
            <ErrorState error={error} onRetry={() => refetch()} />
          ) : (
            <div className={cn("space-y-3", isFetching && "opacity-60")}>
              <div className="grid grid-cols-1 gap-2 min-[380px]:grid-cols-2 lg:grid-cols-4">
                <TotalTile label={t("totals.gross_freight")} value={extra.grossFreight} currency={cur} />
                <TotalTile label={t("totals.returning_fees")} value={extra.returningFees} currency={cur} />
                <TotalTile label={t("totals.gross_earned")} value={toNumber(totals.gross_earned)} currency={cur} />
                <TotalTile
                  label={t("totals.commission_deducted")}
                  value={toNumber(totals.commission_deducted)}
                  currency={cur}
                  negative
                />
                <TotalTile
                  label={t("totals.fuel_advance_deducted")}
                  value={toNumber(totals.fuel_advance_deducted)}
                  currency={cur}
                  negative
                />
                <TotalTile
                  label={t("totals.claim_deducted")}
                  value={toNumber(totals.claim_deducted)}
                  currency={cur}
                  negative
                />
                <TotalTile label={t("totals.net_earned")} value={toNumber(totals.net_earned)} currency={cur} emphasis />
                <TotalTile label={t("totals.paid_out")} value={toNumber(totals.paid_out)} currency={cur} />
                <TotalTile label={t("totals.pending_payouts")} value={toNumber(totals.pending_payouts)} currency={cur} />
                <TotalTile
                  label={t("totals.outstanding_payables")}
                  value={toNumber(totals.outstanding_payables)}
                  currency={cur}
                />
                <TotalTile
                  label={t("totals.advances_not_yet_deducted")}
                  value={toNumber(totals.advances_not_yet_deducted)}
                  currency={cur}
                  negative
                />
                <TotalTile label={t("totals.balance_due")} value={toNumber(totals.balance_due)} currency={cur} emphasis />
              </div>
              <p className="text-xs text-muted-foreground">
                {t("statement.counts", {
                  payables: data?.payables.length ?? 0,
                  payouts: data?.payouts.length ?? 0,
                  advances: data?.fuel_advances.length ?? 0,
                })}
              </p>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
