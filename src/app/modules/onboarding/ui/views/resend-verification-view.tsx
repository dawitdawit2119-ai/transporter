"use client";

import { Suspense, useCallback, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { z } from "zod";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { CheckCircle, Loader2, Mail, OctagonAlert } from "lucide-react";

import CaptchaComponent from "@/components/captcha/CaptchaComponent";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { createResendVerificationSchema } from "@/lib/zod/auth.schema";
import {
  captchaErrorMessage,
  getApiErrorMessage,
  isCaptchaError,
} from "@/app/modules/auth/lib/auth-errors";
import {
  AuthCard,
  AuthPageFallback,
} from "@/app/modules/auth/ui/components/auth-card";
import { onboardingApi } from "../../server/api/onboarding.api";
import type { ResendVerificationPayload } from "../../server/types/onboarding.types";

type Values = z.infer<ReturnType<typeof createResendVerificationSchema>>;

function ResendVerificationContent() {
  const { t } = useTranslation(["onboarding", "auth"]);
  const params = useSearchParams();
  const schema = useMemo(() => createResendVerificationSchema(t), [t]);
  const [captchaId, setCaptchaId] = useState("");
  const [captchaSolution, setCaptchaSolution] = useState("");
  const [error, setError] = useState<string | null>(null);
  const refreshCaptchaRef = useRef<(() => void) | null>(null);

  const form = useForm<Values>({
    resolver: zodResolver(schema),
    defaultValues: { email: params.get("email") ?? "" },
  });

  const mutation = useMutation({
    mutationFn: (payload: ResendVerificationPayload) =>
      onboardingApi.resendVerification(payload),
  });

  const handleCaptcha = useCallback((id: string, solution: string) => {
    setCaptchaId(id);
    setCaptchaSolution(solution);
  }, []);

  const onSubmit = async (v: Values) => {
    setError(null);
    try {
      await mutation.mutateAsync({
        email: v.email.trim().toLowerCase(),
        captcha_id: captchaId,
        captcha_solution: captchaSolution.trim(),
      });
    } catch (err) {
      setError(
        isCaptchaError(err)
          ? captchaErrorMessage(err, t)
          : getApiErrorMessage(err, t, "onboarding:resend.failed"),
      );
      // Captchas are single-use
      setCaptchaId("");
      setCaptchaSolution("");
      refreshCaptchaRef.current?.();
    }
  };

  if (mutation.isSuccess) {
    return (
      <AuthCard title={t("onboarding:resend.title")}>
        <Alert className="bg-green-50 border-green-200">
          <CheckCircle className="h-4 w-4 text-green-600" />
          <AlertDescription className="text-sm text-green-700">
            {t("onboarding:resend.success")}
          </AlertDescription>
        </Alert>
        <Button asChild className="w-full">
          <Link href="/sign-in">{t("onboarding:common.go_to_sign_in")}</Link>
        </Button>
      </AuthCard>
    );
  }

  return (
    <AuthCard
      title={t("onboarding:resend.title")}
      subtitle={t("onboarding:resend.subtitle")}
    >
      <Form {...form}>
        <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4" noValidate>
          <FormField
            control={form.control}
            name="email"
            render={({ field }) => (
              <FormItem>
                <FormLabel
                  className="text-xs font-semibold uppercase tracking-wider text-gray-500"
                  required
                >
                  {t("auth:sign_in.email_label")}
                </FormLabel>
                <FormControl>
                  <div className="relative">
                    <Mail className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400 pointer-events-none" />
                    <Input
                      type="email"
                      autoComplete="email"
                      className="pl-9"
                      {...field}
                    />
                  </div>
                </FormControl>
                <FormMessage className="text-xs" />
              </FormItem>
            )}
          />

          <CaptchaComponent
            deferVerification
            onCaptchaVerified={handleCaptcha}
            onError={setError}
            disabled={mutation.isPending}
            onRefreshReady={(fn) => {
              refreshCaptchaRef.current = fn;
            }}
          />

          {error && (
            <Alert variant="destructive" className="py-2 px-3 border-red-100 bg-red-50">
              <OctagonAlert className="h-4 w-4" />
              <AlertDescription className="text-xs font-medium">{error}</AlertDescription>
            </Alert>
          )}

          <Button
            type="submit"
            className="w-full h-11"
            disabled={
              mutation.isPending || !captchaId || captchaSolution.trim().length === 0
            }
          >
            {mutation.isPending ? (
              <>
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                {t("onboarding:resend.sending")}
              </>
            ) : (
              t("onboarding:resend.submit")
            )}
          </Button>
        </form>
      </Form>
    </AuthCard>
  );
}

export function ResendVerificationView() {
  return (
    <Suspense fallback={<AuthPageFallback />}>
      <ResendVerificationContent />
    </Suspense>
  );
}
