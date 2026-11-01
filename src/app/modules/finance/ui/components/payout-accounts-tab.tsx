"use client";

import { useState } from "react";
import { useTranslation } from "react-i18next";
import { toast } from "sonner";
import { Landmark, Loader2, Plus, ShieldCheck, Smartphone, Star } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Alert, AlertDescription } from "@/components/ui/alert";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { cn } from "@/lib/utils";
import {
  useDisablePayoutAccount,
  usePayoutAccounts,
  useSetDefaultPayoutAccount,
} from "../../server/hooks/use-finance";
import type { PayoutAccount } from "../../server/types/finance.types";
import { formatDateShort } from "../../lib/format";
import { AddPayoutAccountDialog } from "./add-payout-account-dialog";
import { EmptyState, ErrorState, Field, ListSkeleton, StatusBadge, ToneBadge } from "./shared";

function DisableDialog({
  account,
  onClose,
}: {
  account: PayoutAccount;
  onClose: () => void;
}) {
  const { t } = useTranslation("finance");
  const [reason, setReason] = useState("");
  const mutation = useDisablePayoutAccount();
  const submit = async () => {
    try {
      await mutation.mutateAsync({ id: account.id, reason: reason.trim() || null });
      toast.success(t("accounts.disabled_toast"));
      onClose();
    } catch {
      /* shown below */
    }
  };
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{t("accounts.disable_title")}</DialogTitle>
          <DialogDescription>{t("accounts.disable_description")}</DialogDescription>
        </DialogHeader>
        <div className="space-y-1">
          <Label htmlFor="pa-disable-reason">{t("accounts.disable_reason")}</Label>
          <textarea
            id="pa-disable-reason"
            rows={3}
            maxLength={500}
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            className="w-full rounded-md border border-input bg-transparent px-3 py-2 text-sm shadow-xs outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
          />
        </div>
        {mutation.error && (
          <Alert variant="destructive">
            <AlertDescription>{mutation.error.message}</AlertDescription>
          </Alert>
        )}
        <DialogFooter className="gap-2">
          <Button variant="outline" onClick={onClose}>
            {t("common.cancel")}
          </Button>
          <Button variant="destructive" onClick={submit} disabled={mutation.isPending}>
            {mutation.isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
            {t("accounts.disable")}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function AccountRow({
  a,
  onDisable,
}: {
  a: PayoutAccount;
  onDisable: (a: PayoutAccount) => void;
}) {
  const { t } = useTranslation("finance");
  const setDefault = useSetDefaultPayoutAccount();
  const Icon = a.method === "bank_transfer" ? Landmark : Smartphone;
  const number = a.account_number_masked ?? a.phone_masked ?? "—";

  const makeDefault = async () => {
    try {
      await setDefault.mutateAsync(a.id);
      toast.success(t("accounts.default_toast"));
    } catch (e) {
      toast.error(e instanceof Error ? e.message : t("common.error_generic"));
    }
  };

  return (
    <li
      className={cn(
        "rounded-xl border border-border/60 bg-card p-3 sm:p-4",
        a.is_default && "border-primary/50",
        a.status === "disabled" && "opacity-70",
      )}
    >
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="flex min-w-0 items-center gap-3">
          <div className="rounded-lg bg-muted p-2">
            <Icon className="h-5 w-5" />
          </div>
          <div className="min-w-0">
            <p className="truncate text-sm font-semibold">
              {a.bank_name || t(`method.${a.method}`)}
            </p>
            <p className="font-mono text-sm">{number}</p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-1.5">
          {a.is_default && (
            <ToneBadge tone="info">
              <Star className="h-3 w-3" />
              {t("accounts.default")}
            </ToneBadge>
          )}
          <StatusBadge status={a.status} />
        </div>
      </div>

      <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-3">
        <Field label={t("accounts.form.holder_name")}>{a.account_holder_name}</Field>
        <Field label={t("accounts.form.method")}>{t(`method.${a.method}`)}</Field>
        <Field label={t("accounts.added_on")}>{formatDateShort(a.created_at)}</Field>
        {a.verified_at && (
          <Field label={t("accounts.verified_on")}>{formatDateShort(a.verified_at)}</Field>
        )}
        {a.status === "disabled" && (
          <Field label={t("accounts.disabled_reason")} className="col-span-2">
            {a.disabled_reason || "—"}
          </Field>
        )}
      </div>

      {a.status === "pending_verification" && (
        <p className="mt-2 flex items-start gap-2 rounded-lg bg-amber-50 p-2 text-xs text-amber-900 dark:bg-amber-950/30 dark:text-amber-200">
          <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0" />
          {t("accounts.pending_hint")}
        </p>
      )}

      {a.status !== "disabled" && (
        <div className="mt-3 flex flex-wrap gap-2">
          {!a.is_default && (
            <Button
              size="sm"
              variant="outline"
              onClick={makeDefault}
              disabled={a.status !== "verified" || setDefault.isPending}
              title={a.status !== "verified" ? t("accounts.default_verified_only") : undefined}
            >
              {setDefault.isPending ? (
                <Loader2 className="mr-1.5 h-4 w-4 animate-spin" />
              ) : (
                <Star className="mr-1.5 h-4 w-4" />
              )}
              {t("accounts.set_default")}
            </Button>
          )}
          <Button size="sm" variant="ghost" className="text-destructive" onClick={() => onDisable(a)}>
            {t("accounts.disable")}
          </Button>
        </div>
      )}
    </li>
  );
}

export function PayoutAccountsTab() {
  const { t } = useTranslation("finance");
  const [showDisabled, setShowDisabled] = useState(false);
  const [adding, setAdding] = useState(false);
  const [disabling, setDisabling] = useState<PayoutAccount | null>(null);
  const { data, isLoading, isError, error, refetch, isFetching } = usePayoutAccounts(showDisabled);

  const hasVerifiedDefault = (data ?? []).some((a) => a.is_default && a.status === "verified");

  return (
    <div className="space-y-3">
      <Alert>
        <ShieldCheck className="h-4 w-4" />
        <AlertDescription>{t("accounts.intro")}</AlertDescription>
      </Alert>

      <div className="flex flex-col-reverse gap-2 sm:flex-row sm:items-center sm:justify-between">
        <label className="flex items-center gap-2 text-sm">
          <Switch checked={showDisabled} onCheckedChange={setShowDisabled} />
          {t("accounts.show_disabled")}
        </label>
        <Button onClick={() => setAdding(true)} className="w-full sm:w-auto">
          <Plus className="mr-1.5 h-4 w-4" />
          {t("accounts.add")}
        </Button>
      </div>

      {data && data.length > 0 && !hasVerifiedDefault && (
        <p className="rounded-lg border border-amber-300/60 bg-amber-50 p-3 text-sm text-amber-900 dark:bg-amber-950/30 dark:text-amber-200">
          {t("accounts.no_default_warning")}
        </p>
      )}

      {isLoading ? (
        <ListSkeleton rows={3} />
      ) : isError ? (
        <ErrorState error={error} onRetry={() => refetch()} />
      ) : !data?.length ? (
        <EmptyState title={t("accounts.empty")} hint={t("accounts.empty_hint")} />
      ) : (
        <ul className={cn("space-y-2", isFetching && "opacity-60")}>
          {data.map((a) => (
            <AccountRow key={a.id} a={a} onDisable={setDisabling} />
          ))}
        </ul>
      )}

      <AddPayoutAccountDialog open={adding} onOpenChange={setAdding} />
      {disabling && <DisableDialog account={disabling} onClose={() => setDisabling(null)} />}
    </div>
  );
}
