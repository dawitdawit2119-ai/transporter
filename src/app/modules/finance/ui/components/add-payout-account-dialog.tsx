"use client";

import { useMemo } from "react";
import { Controller, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { useTranslation } from "react-i18next";
import { toast } from "sonner";
import { Info, Loader2 } from "lucide-react";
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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useAddPayoutAccount, useBanks } from "../../server/hooks/use-finance";
import {
  PAYOUT_ACCOUNT_METHODS,
  type PayoutAccountMethod,
} from "../../server/types/finance.types";

type FormValues = {
  method: PayoutAccountMethod;
  account_holder_name: string;
  bank_code?: string;
  account_number?: string;
  phone?: string;
};

/** Mirrors backend normalize_phone: 09/07 local, 9/7 + 8 digits, or 2519/2517. */
export function normalizeEthiopianMobile(raw: string): string | null {
  const digits = raw.replace(/[\s\-().+]/g, "");
  if (!/^\d+$/.test(digits)) return null;
  let local: string;
  if (digits.startsWith("251") && digits.length === 12) local = digits.slice(3);
  else if (digits.startsWith("0") && digits.length === 10) local = digits.slice(1);
  else if (digits.length === 9) local = digits;
  else return null;
  if (local[0] !== "9" && local[0] !== "7") return null;
  return `251${local}`;
}

function useSchema() {
  const { t } = useTranslation("finance");
  return useMemo(
    () =>
      z
        .object({
          method: z.enum(["bank_transfer", "telebirr", "cbe_birr"]),
          account_holder_name: z
            .string()
            .trim()
            .min(2, t("accounts.form.holder_required"))
            .max(255),
          bank_code: z.string().optional(),
          account_number: z.string().optional(),
          phone: z.string().optional(),
        })
        .superRefine((v, ctx) => {
          if (v.method === "bank_transfer") {
            if (!v.bank_code) {
              ctx.addIssue({ code: "custom", path: ["bank_code"], message: t("accounts.form.bank_required") });
            }
            const num = (v.account_number ?? "").replace(/[\s-]/g, "");
            if (!/^\d{6,20}$/.test(num)) {
              ctx.addIssue({
                code: "custom",
                path: ["account_number"],
                message: t("accounts.form.account_number_invalid"),
              });
            }
          } else {
            const normalized = normalizeEthiopianMobile(v.phone ?? "");
            if (!normalized) {
              ctx.addIssue({ code: "custom", path: ["phone"], message: t("accounts.form.phone_invalid") });
            } else if (v.method === "telebirr" && !normalized.startsWith("2519")) {
              ctx.addIssue({ code: "custom", path: ["phone"], message: t("accounts.form.telebirr_phone") });
            }
          }
        }),
    [t],
  );
}

export function AddPayoutAccountDialog({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const { t } = useTranslation("finance");
  const schema = useSchema();
  const banks = useBanks(open);
  const mutation = useAddPayoutAccount();
  const {
    register,
    control,
    handleSubmit,
    watch,
    reset,
    formState: { errors },
  } = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: {
      method: "bank_transfer",
      account_holder_name: "",
      bank_code: "",
      account_number: "",
      phone: "",
    },
  });
  const method = watch("method");

  const close = (o: boolean) => {
    if (!o) {
      reset();
      mutation.reset();
    }
    onOpenChange(o);
  };

  const onSubmit = async (v: FormValues) => {
    const isBank = v.method === "bank_transfer";
    try {
      await mutation.mutateAsync({
        method: v.method,
        account_holder_name: v.account_holder_name.trim(),
        bank_code: isBank ? v.bank_code || null : null,
        account_number: isBank ? (v.account_number ?? "").replace(/[\s-]/g, "") : null,
        phone: isBank ? null : normalizeEthiopianMobile(v.phone ?? ""),
      });
      toast.success(t("accounts.added_toast"));
      close(false);
    } catch {
      /* shown below */
    }
  };

  return (
    <Dialog open={open} onOpenChange={close}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{t("accounts.add_title")}</DialogTitle>
          <DialogDescription>{t("accounts.add_description")}</DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
          <div className="space-y-1">
            <Label>{t("accounts.form.method")}</Label>
            <Controller
              control={control}
              name="method"
              render={({ field }) => (
                <Select value={field.value} onValueChange={field.onChange}>
                  <SelectTrigger className="w-full">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {PAYOUT_ACCOUNT_METHODS.map((m) => (
                      <SelectItem key={m} value={m}>
                        {t(`method.${m}`)}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              )}
            />
          </div>

          {method === "bank_transfer" ? (
            <>
              <div className="space-y-1">
                <Label>
                  {t("accounts.form.bank")} <span className="text-red-500">*</span>
                </Label>
                <Controller
                  control={control}
                  name="bank_code"
                  render={({ field }) => (
                    <Select
                      value={field.value || undefined}
                      onValueChange={field.onChange}
                      disabled={banks.isLoading}
                    >
                      <SelectTrigger className="w-full" aria-invalid={!!errors.bank_code}>
                        <SelectValue
                          placeholder={
                            banks.isLoading ? t("common.loading") : t("accounts.form.bank_placeholder")
                          }
                        />
                      </SelectTrigger>
                      <SelectContent className="max-h-72">
                        {(banks.data ?? []).map((b) => (
                          <SelectItem key={b.code} value={b.code}>
                            {b.name}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  )}
                />
                {banks.isError && (
                  <p className="text-sm text-red-500">{t("accounts.form.banks_failed")}</p>
                )}
                {errors.bank_code && <p className="text-sm text-red-500">{errors.bank_code.message}</p>}
              </div>
              <div className="space-y-1">
                <Label htmlFor="pa-number">
                  {t("accounts.form.account_number")} <span className="text-red-500">*</span>
                </Label>
                <Input
                  id="pa-number"
                  inputMode="numeric"
                  autoComplete="off"
                  {...register("account_number")}
                  aria-invalid={!!errors.account_number}
                />
                {errors.account_number && (
                  <p className="text-sm text-red-500">{errors.account_number.message}</p>
                )}
              </div>
            </>
          ) : (
            <div className="space-y-1">
              <Label htmlFor="pa-phone">
                {t("accounts.form.phone")} <span className="text-red-500">*</span>
              </Label>
              <Input
                id="pa-phone"
                type="tel"
                inputMode="tel"
                placeholder={method === "telebirr" ? "09XXXXXXXX" : "09XXXXXXXX / 07XXXXXXXX"}
                {...register("phone")}
                aria-invalid={!!errors.phone}
              />
              {errors.phone && <p className="text-sm text-red-500">{errors.phone.message}</p>}
            </div>
          )}

          <div className="space-y-1">
            <Label htmlFor="pa-holder">
              {t("accounts.form.holder_name")} <span className="text-red-500">*</span>
            </Label>
            <Input
              id="pa-holder"
              autoComplete="name"
              {...register("account_holder_name")}
              aria-invalid={!!errors.account_holder_name}
            />
            <p className="text-xs text-muted-foreground">{t("accounts.form.holder_hint")}</p>
            {errors.account_holder_name && (
              <p className="text-sm text-red-500">{errors.account_holder_name.message}</p>
            )}
          </div>

          <Alert>
            <Info className="h-4 w-4" />
            <AlertDescription>{t("accounts.verification_notice")}</AlertDescription>
          </Alert>

          {mutation.error && (
            <Alert variant="destructive">
              <AlertDescription>{mutation.error.message}</AlertDescription>
            </Alert>
          )}

          <DialogFooter className="gap-2">
            <Button type="button" variant="outline" onClick={() => close(false)}>
              {t("common.cancel")}
            </Button>
            <Button type="submit" disabled={mutation.isPending}>
              {mutation.isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              {t("accounts.form.submit")}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
