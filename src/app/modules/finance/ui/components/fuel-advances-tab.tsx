"use client";

import { useState } from "react";
import Link from "next/link";
import { useTranslation } from "react-i18next";
import { ExternalLink, Fuel } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { cn } from "@/lib/utils";
import { useFuelAdvances } from "../../server/hooks/use-finance";
import {
  FUEL_ADVANCE_STATUSES,
  type FuelAdvance,
  type FuelAdvanceStatus,
} from "../../server/types/finance.types";
import { formatDateTimeShort, formatMoney } from "../../lib/format";
import { shipHref } from "../../lib/routes";
import { FuelAdvanceDialog } from "./request-fuel-advance-button";
import {
  EmptyState,
  ErrorState,
  Field,
  ListSkeleton,
  PaginationBar,
  StatusBadge,
} from "./shared";

const PER_PAGE = 20;

function AdvanceRow({ a }: { a: FuelAdvance }) {
  const { t } = useTranslation("finance");
  return (
    <li className="rounded-xl border border-border/60 bg-card p-3 sm:p-4">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="text-sm font-semibold">{t("payables.item_label", { id: a.ship_item_id })}</p>
          <Link
            href={shipHref(a.ship_id)}
            className="inline-flex items-center gap-1 text-xs text-primary hover:underline"
          >
            {t("payables.view_shipment", { id: a.ship_id })}
            <ExternalLink className="h-3 w-3" />
          </Link>
        </div>
        <StatusBadge status={a.status} />
      </div>

      <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-4">
        <Field label={t("fuel.requested_amount")}>{formatMoney(a.requested_amount, a.currency)}</Field>
        <Field label={t("fuel.approved_amount")}>
          {a.approved_amount != null ? formatMoney(a.approved_amount, a.currency) : "—"}
        </Field>
        <Field label={t("fuel.allowance.max_allowed")}>{formatMoney(a.max_allowed, a.currency)}</Field>
        <Field label={t("fuel.requested_at")}>{formatDateTimeShort(a.created_at)}</Field>
        {a.disbursed_at && (
          <Field label={t("fuel.disbursed_at")}>
            {formatDateTimeShort(a.disbursed_at)}
            {a.disbursement_method
              ? ` · ${t(`method.${a.disbursement_method}`, { defaultValue: a.disbursement_method })}`
              : ""}
          </Field>
        )}
        {a.settled_at && (
          <Field label={t("fuel.settled_at")}>
            {formatDateTimeShort(a.settled_at)}
            {a.payable_id ? ` · ${t("fuel.deducted_from", { id: a.payable_id })}` : ""}
          </Field>
        )}
      </div>

      {a.reason && (
        <p className="mt-2 text-xs text-muted-foreground">
          <span className="font-medium">{t("fuel.form.reason")}: </span>
          {a.reason}
        </p>
      )}
      {a.status === "rejected" && (
        <p className="mt-2 rounded-lg bg-red-50 p-2 text-sm text-red-800 dark:bg-red-950/30 dark:text-red-200">
          <span className="font-medium">{t("fuel.rejection_reason")}: </span>
          {a.rejection_reason || "—"}
        </p>
      )}
    </li>
  );
}

function RequestByItemId() {
  const { t } = useTranslation("finance");
  const [value, setValue] = useState("");
  const [openId, setOpenId] = useState<number | null>(null);
  const id = Number(value);
  const valid = /^\d+$/.test(value.trim()) && id > 0;
  return (
    <div className="rounded-xl border border-border/60 bg-card p-3 sm:p-4">
      <p className="mb-2 flex items-center gap-2 text-sm font-medium">
        <Fuel className="h-4 w-4 text-primary" />
        {t("fuel.request_title")}
      </p>
      <p className="mb-3 text-xs text-muted-foreground">{t("fuel.request_hint")}</p>
      <form
        className="flex flex-col gap-2 sm:flex-row sm:items-end"
        onSubmit={(e) => {
          e.preventDefault();
          if (valid) setOpenId(id);
        }}
      >
        <div className="flex-1 space-y-1">
          <Label htmlFor="fa-item-id">{t("fuel.ship_item_id")}</Label>
          <Input
            id="fa-item-id"
            inputMode="numeric"
            value={value}
            onChange={(e) => setValue(e.target.value)}
            placeholder="1234"
          />
        </div>
        <Button type="submit" disabled={!valid}>
          {t("fuel.check_allowance")}
        </Button>
      </form>
      {openId !== null && (
        <FuelAdvanceDialog
          shipItemId={openId}
          open
          onOpenChange={(o) => !o && setOpenId(null)}
        />
      )}
    </div>
  );
}

export function FuelAdvancesTab() {
  const { t } = useTranslation("finance");
  const [page, setPage] = useState(1);
  const [status, setStatus] = useState<FuelAdvanceStatus | "all">("all");
  const { data, isLoading, isError, error, refetch, isFetching } = useFuelAdvances({
    page,
    per_page: PER_PAGE,
    status: status === "all" ? undefined : status,
  });

  return (
    <div className="space-y-3">
      <RequestByItemId />

      <div className="flex justify-end">
        <Select
          value={status}
          onValueChange={(v) => {
            setStatus(v as FuelAdvanceStatus | "all");
            setPage(1);
          }}
        >
          <SelectTrigger className="w-full sm:w-48">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">{t("common.all_statuses")}</SelectItem>
            {FUEL_ADVANCE_STATUSES.map((s) => (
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
        <EmptyState title={t("fuel.empty")} hint={t("fuel.empty_hint")} />
      ) : (
        <>
          <ul className={cn("space-y-2", isFetching && "opacity-60")}>
            {data.items.map((a) => (
              <AdvanceRow key={a.id} a={a} />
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
