"use client";

import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import type { TFunction } from "i18next";
import { toast } from "sonner";
import { Loader2, ShieldCheck, Smartphone } from "lucide-react";
import { useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { isApiError } from "@/app/modules/home/server/api-fetch";
import {
  isDriverScope,
  settingsKeys,
  useConfirmPhoneCode,
  useRequestPhoneCode,
  type PreferenceScope,
} from "../../server/notifications";

function firstInt(text: string | undefined): number | undefined {
  const m = text?.match(/(\d+)/);
  return m ? Number(m[1]) : undefined;
}

/** Maps backend OTP error codes (and plain 429s) to translated messages. */
export function otpErrorMessage(t: TFunction, err: unknown): { message: string; waitSeconds?: number } {
  if (!isApiError(err)) {
    return { message: err instanceof Error ? err.message : t("settings:otp.generic_error") };
  }
  switch (err.code) {
    case "OTP_RESEND_TOO_SOON": {
      const seconds = firstInt(err.message) ?? 60;
      return { message: t("settings:otp.resend_too_soon", { seconds }), waitSeconds: seconds };
    }
    case "OTP_TOO_MANY_REQUESTS":
      return { message: t("settings:otp.too_many_requests") };
    case "OTP_INVALID": {
      const left = firstInt(err.message);
      return {
        message: left !== undefined ? t("settings:otp.invalid_left", { count: left }) : t("settings:otp.invalid"),
      };
    }
    case "OTP_EXPIRED":
      return { message: t("settings:otp.expired") };
    case "OTP_LOCKED":
      return { message: t("settings:otp.locked") };
    case "OTP_NOT_FOUND":
      return { message: t("settings:otp.not_found") };
    case "OTP_PHONE_CHANGED":
      return { message: t("settings:otp.phone_changed") };
    case "OTP_SEND_FAILED":
      return { message: t("settings:otp.send_failed") };
    case "PHONE_NOT_SET":
      return { message: t("settings:otp.phone_not_set") };
    case "PHONE_ALREADY_VERIFIED":
      return { message: t("settings:otp.already_verified") };
    default:
      if (err.status === 429) return { message: t("settings:otp.too_many_requests") };
      return { message: err.message || t("settings:otp.generic_error") };
  }
}

export function PhoneVerificationPanel({ scope, phone }: { scope: PreferenceScope; phone: string | null }) {
  const { t } = useTranslation(["settings"]);
  const qc = useQueryClient();
  const request = useRequestPhoneCode(scope);
  const confirm = useConfirmPhoneCode(scope);
  const [code, setCode] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);
  const [cooldownUntil, setCooldownUntil] = useState(0);
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    if (!cooldownUntil) return;
    const id = window.setInterval(() => {
      const n = Date.now();
      setNow(n);
      if (n >= cooldownUntil) window.clearInterval(id);
    }, 1000);
    return () => window.clearInterval(id);
  }, [cooldownUntil]);

  const remaining = Math.max(0, Math.ceil((cooldownUntil - now) / 1000));
  const forDriver = isDriverScope(scope);

  const startCooldown = (seconds: number) => {
    setNow(Date.now());
    setCooldownUntil(Date.now() + seconds * 1000);
  };

  const resend = () => {
    setError(null);
    request.mutate(undefined, {
      onSuccess: (r) => {
        setInfo(t("settings:otp.sent_to", { phone: r.phone_masked }));
        startCooldown(r.resend_after_seconds);
      },
      onError: (e) => {
        const { message, waitSeconds } = otpErrorMessage(t, e);
        if (isApiError(e) && e.code === "PHONE_ALREADY_VERIFIED") {
          qc.invalidateQueries({ queryKey: settingsKeys.preferences(scope) });
        }
        if (waitSeconds) startCooldown(waitSeconds);
        setError(message);
      },
    });
  };

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const digits = code.replace(/\D/g, "");
    if (digits.length !== 6) {
      setError(t("settings:otp.enter_6_digits"));
      return;
    }
    setError(null);
    confirm.mutate(digits, {
      onSuccess: () => {
        toast.success(t("settings:otp.verified"));
        setCode("");
      },
      onError: (err) => {
        if (isApiError(err) && err.code === "PHONE_ALREADY_VERIFIED") {
          qc.invalidateQueries({ queryKey: settingsKeys.preferences(scope) });
        }
        setError(otpErrorMessage(t, err).message);
        if (isApiError(err) && ["OTP_LOCKED", "OTP_EXPIRED", "OTP_PHONE_CHANGED"].includes(err.code ?? "")) {
          setCode("");
        }
      },
    });
  };

  return (
    <div className="rounded-lg border border-amber-300/70 bg-amber-50/70 p-4 space-y-3 dark:border-amber-800/60 dark:bg-amber-950/20">
      <div className="flex items-start gap-2">
        <Smartphone className="h-4 w-4 mt-0.5 text-amber-700 dark:text-amber-300 shrink-0" />
        <div className="text-xs space-y-1">
          <p className="font-medium text-amber-900 dark:text-amber-200">{t("settings:otp.title", { phone: phone ?? "" })}</p>
          <p className="text-amber-900/80 dark:text-amber-200/80">
            {forDriver ? t("settings:otp.explain_driver") : t("settings:otp.explain")}
          </p>
        </div>
      </div>

      <form onSubmit={submit} className="flex flex-col gap-2 sm:flex-row sm:items-center">
        <Input
          value={code}
          onChange={(e) => setCode(e.target.value.replace(/\D/g, "").slice(0, 6))}
          inputMode="numeric"
          autoComplete="one-time-code"
          pattern="\d{6}"
          maxLength={6}
          placeholder="••••••"
          aria-label={t("settings:otp.code_label")}
          aria-invalid={!!error}
          className="sm:w-40 text-center text-lg tracking-[0.4em] font-mono bg-background"
          disabled={confirm.isPending}
        />
        <Button type="submit" disabled={confirm.isPending || code.length !== 6} className="gap-2">
          {confirm.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <ShieldCheck className="h-4 w-4" />}
          {t("settings:otp.verify")}
        </Button>
        <Button type="button" variant="ghost" size="sm" disabled={request.isPending || remaining > 0} onClick={resend}>
          {request.isPending && <Loader2 className="h-4 w-4 animate-spin" />}
          {remaining > 0 ? t("settings:otp.resend_in", { seconds: remaining }) : t("settings:otp.resend")}
        </Button>
      </form>

      {error ? (
        <p className="text-xs text-destructive" role="alert">
          {error}
        </p>
      ) : info ? (
        <p className="text-xs text-muted-foreground" aria-live="polite">
          {info}
        </p>
      ) : null}
    </div>
  );
}
