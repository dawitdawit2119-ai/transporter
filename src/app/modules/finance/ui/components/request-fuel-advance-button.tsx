"use client";

import { useMemo, useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { useTranslation } from "react-i18next";
import { toast } from "sonner";
import { Fuel, Info, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Skeleton } from "@/components/ui/skeleton";
import {
  useFuelAdvanceAllowance,
  useRequestFuelAdvance,
} from "../../server/hooks/use-finance";
import type { FuelAdvance, FuelAdvanceAllowance } from "../../server/types/finance.types";
import { formatMoney, toNumber } from "../../lib/format";
import { ErrorState, Field } from "./shared";

type FormValues = { amount: string; reason?: string };

function useSchema(remaining: number) {
  const { t } = useTranslation("finance");
  return useMemo(
    () =>
      z.object({
        amount: z
          .string()
          .trim()
          .min(1, t("fuel.form.amount_required"))
          .regex(/^\d+(\.\d{1,2})?$/, t("fuel.form.amount_invalid"))
          .refine((v) => Number(v) > 0, t("fuel.form.amount_positive"))
          .refine((v) => Number(v) <= remaining + 1e-9, {
            message: t("fuel.form.amount_too_high", { max: formatMoney(remaining) }),
          }),
        reason: z.string().trim().max(500, t("fuel.form.reason_too_long")).optional(),
      }),
    [remaining, t],
  );
}

function RequestForm({
  shipItemId,
  allowance,
  onDone,
  onCancel,
}: {
  shipItemId: number;
  allowance: FuelAdvanceAllowance;
  onDone: (adv?: FuelAdvance) => void;
  onCancel: () => void;
}) {
  const { t } = useTranslation("finance");
  const remaining = toNumber(allowance.remaining);
  const schema = useSchema(remaining);
  const mutation = useRequestFuelAdvance();
  const {
    register,
    handleSubmit,
    setValue,
    formState: { errors },
  } = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: { amount: "", reason: "" },
  });

  const onSubmit = async (values: FormValues) => {
    try {
      const res = await mutation.mutateAsync({
        ship_item_id: shipItemId,
        amount: Number(values.amount).toFixed(2),
        reason: values.reason?.trim() || null,
      });
      toast.success(t("fuel.requested_toast"));
      onDone(res?.result);
    } catch {
      /* shown below */
    }
  };

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
      <div className="space-y-1">
        <Label htmlFor="fa-amount">
          {t("fuel.form.amount")} <span className="text-red-500">*</span>
        </Label>
        <div className="flex gap-2">
          <Input
            id="fa-amount"
            inputMode="decimal"
            placeholder="0.00"
            autoComplete="off"
            {...register("amount")}
            aria-invalid={!!errors.amount}
          />
          <Button
            type="button"
            variant="outline"
            onClick={() =>
              setValue("amount", remaining.toFixed(2), { shouldValidate: true })
            }
          >
            {t("fuel.form.use_max")}
          </Button>
        </div>
        {errors.amount && <p className="text-sm text-red-500">{errors.amount.message}</p>}
      </div>

      <div className="space-y-1">
        <Label htmlFor="fa-reason">{t("fuel.form.reason")}</Label>
        <textarea
          id="fa-reason"
          rows={3}
          maxLength={500}
          placeholder={t("fuel.form.reason_placeholder")}
          className="w-full rounded-md border border-input bg-transparent px-3 py-2 text-sm shadow-xs outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
          {...register("reason")}
        />
        {errors.reason && <p className="text-sm text-red-500">{errors.reason.message}</p>}
      </div>

      {mutation.error && (
        <Alert variant="destructive">
          <AlertDescription>{mutation.error.message}</AlertDescription>
        </Alert>
      )}

      <DialogFooter className="gap-2">
        <Button type="button" variant="outline" onClick={onCancel}>
          {t("common.cancel")}
        </Button>
        <Button type="submit" disabled={mutation.isPending}>
          {mutation.isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
          {t("fuel.form.submit")}
        </Button>
      </DialogFooter>
    </form>
  );
}

export function FuelAdvanceDialog({
  shipItemId,
  open,
  onOpenChange,
  onRequested,
}: {
  shipItemId: number;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onRequested?: (advance?: FuelAdvance) => void;
}) {
  const { t } = useTranslation("finance");
  const { data, isLoading, isError, error, refetch } = useFuelAdvanceAllowance(
    shipItemId,
    open,
  );

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Fuel className="h-5 w-5 text-primary" />
            {t("fuel.dialog_title")}
          </DialogTitle>
          <DialogDescription>
            {t("fuel.dialog_description", { id: shipItemId })}
          </DialogDescription>
        </DialogHeader>

        {isLoading ? (
          <div className="space-y-2">
            <Skeleton className="h-16 w-full" />
            <Skeleton className="h-10 w-full" />
          </div>
        ) : isError ? (
          <ErrorState error={error} onRetry={() => refetch()} />
        ) : data ? (
          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-3 rounded-lg bg-muted/50 p-3">
              <Field label={t("fuel.allowance.max_allowed")}>
                {formatMoney(data.max_allowed)}
                <span className="block text-xs font-normal text-muted-foreground">
                  {t("fuel.allowance.pct_of_freight", {
                    pct: Math.round(toNumber(data.max_pct) * 100),
                    freight: formatMoney(data.gross_freight),
                  })}
                </span>
              </Field>
              <Field label={t("fuel.allowance.already_requested")}>
                {formatMoney(data.already_committed)}
              </Field>
              <Field label={t("fuel.allowance.remaining")} className="col-span-2">
                <span className="text-lg font-semibold">{formatMoney(data.remaining)}</span>
              </Field>
            </div>

            {!data.eligible || toNumber(data.remaining) <= 0 ? (
              <Alert>
                <Info className="h-4 w-4" />
                <AlertDescription>
                  {t("fuel.not_eligible")}
                  {data.reason ? ` — ${data.reason}` : ""}
                </AlertDescription>
              </Alert>
            ) : (
              <RequestForm
                shipItemId={shipItemId}
                allowance={data}
                onCancel={() => onOpenChange(false)}
                onDone={(adv) => {
                  onOpenChange(false);
                  onRequested?.(adv);
                }}
              />
            )}
            <p className="text-xs text-muted-foreground">{t("fuel.deduction_hint")}</p>
          </div>
        ) : null}
      </DialogContent>
    </Dialog>
  );
}

export type RequestFuelAdvanceButtonProps = {
  /** Ship item (container) id; must be started or picked_up and assigned to your organization. */
  shipItemId: number;
  label?: string;
  variant?: React.ComponentProps<typeof Button>["variant"];
  size?: React.ComponentProps<typeof Button>["size"];
  className?: string;
  disabled?: boolean;
  onRequested?: (advance?: FuelAdvance) => void;
};

/**
 * Embeddable "Request fuel advance" button: opens a dialog that loads the
 * allowance (GET /finance/transporter/fuel-advances/allowance/{id}) and posts
 * the request (POST /finance/transporter/fuel-advances).
 */
export function RequestFuelAdvanceButton({
  shipItemId,
  label,
  variant = "outline",
  size = "sm",
  className,
  disabled,
  onRequested,
}: RequestFuelAdvanceButtonProps) {
  const { t } = useTranslation("finance");
  const [open, setOpen] = useState(false);
  // React events bubble through portals: stop them so the button and its dialog
  // are safe inside clickable table rows / cards.
  return (
    <span className="contents" onClick={(e) => e.stopPropagation()}>
      <Button
        type="button"
        variant={variant}
        size={size}
        className={className}
        disabled={disabled}
        onClick={() => setOpen(true)}
      >
        <Fuel className="mr-1.5 h-4 w-4" />
        {label ?? t("fuel.request_button")}
      </Button>
      {open && (
        <FuelAdvanceDialog
          shipItemId={shipItemId}
          open={open}
          onOpenChange={setOpen}
          onRequested={onRequested}
        />
      )}
    </span>
  );
}
