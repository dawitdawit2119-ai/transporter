"use client";

import { Suspense, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { z } from "zod";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation, useQuery } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { Building2, CheckCircle, Loader2, OctagonAlert } from "lucide-react";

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
import { ApiError } from "@/lib/api-client";
import {
  createAcceptInviteSchema,
  normalizeEthiopianPhone,
} from "@/lib/zod/auth.schema";
import {
  applyFieldErrors,
  getApiErrorMessage,
} from "@/app/modules/auth/lib/auth-errors";
import {
  AuthCard,
  AuthPageFallback,
} from "@/app/modules/auth/ui/components/auth-card";
import {
  PasswordInput,
  PasswordPolicyHint,
} from "@/app/modules/auth/ui/components/password-input";
import { onboardingApi } from "../../server/api/onboarding.api";
import type { AcceptInvitePayload } from "../../server/types/onboarding.types";

type Values = z.infer<ReturnType<typeof createAcceptInviteSchema>>;

const LABEL = "text-xs font-semibold uppercase tracking-wider text-gray-500";
const FIELDS = [
  "first_name",
  "last_name",
  "phone",
  "password",
  "confirm_password",
] as const;
const MIN_TOKEN_LENGTH = 20;

function AcceptInviteContent() {
  const { t, i18n } = useTranslation(["onboarding", "auth"]);
  const params = useSearchParams();
  const token = params.get("token")?.trim() ?? "";
  const tokenLooksValid = token.length >= MIN_TOKEN_LENGTH;
  const schema = useMemo(() => createAcceptInviteSchema(t), [t]);
  const [error, setError] = useState<string | null>(null);

  const preview = useQuery({
    queryKey: ["onboarding", "invitation-preview", token],
    queryFn: () => onboardingApi.previewInvitation(token),
    enabled: tokenLooksValid,
    retry: false,
    staleTime: Infinity,
  });

  const form = useForm<Values>({
    resolver: zodResolver(schema),
    defaultValues: {
      first_name: "",
      last_name: "",
      phone: "",
      password: "",
      confirm_password: "",
    },
  });

  // Prefill names from the invitation once
  const previewData = preview.data;
  useEffect(() => {
    if (!previewData) return;
    if (!form.getValues("first_name") && previewData.first_name) {
      form.setValue("first_name", previewData.first_name);
    }
    if (!form.getValues("last_name") && previewData.last_name) {
      form.setValue("last_name", previewData.last_name);
    }
  }, [previewData, form]);

  const mutation = useMutation({
    mutationFn: (payload: AcceptInvitePayload) =>
      onboardingApi.acceptInvitation(payload),
  });

  const onSubmit = async (v: Values) => {
    setError(null);
    try {
      await mutation.mutateAsync({
        token,
        first_name: v.first_name.trim(),
        last_name: v.last_name.trim(),
        phone: v.phone ? normalizeEthiopianPhone(v.phone) : null,
        password: v.password,
      });
    } catch (err) {
      if (err instanceof ApiError && err.status === 400) {
        setError(t("onboarding:accept_invite.invalid"));
      } else if (!applyFieldErrors(err, form.setError, FIELDS)) {
        setError(getApiErrorMessage(err, t, "onboarding:accept_invite.failed"));
      }
    }
  };

  if (!tokenLooksValid || preview.isError) {
    const message =
      !tokenLooksValid ||
      (preview.error instanceof ApiError &&
        (preview.error.status === 400 || preview.error.status === 422))
        ? t("onboarding:accept_invite.invalid")
        : getApiErrorMessage(preview.error, t, "onboarding:accept_invite.failed");
    return (
      <AuthCard title={t("onboarding:accept_invite.title")}>
        <Alert variant="destructive" className="border-red-100 bg-red-50">
          <OctagonAlert className="h-4 w-4" />
          <AlertDescription className="text-sm">{message}</AlertDescription>
        </Alert>
        <Button asChild variant="outline" className="w-full">
          <Link href="/sign-in">{t("onboarding:common.go_to_sign_in")}</Link>
        </Button>
      </AuthCard>
    );
  }

  if (mutation.isSuccess) {
    return (
      <AuthCard title={t("onboarding:accept_invite.title")}>
        <Alert className="bg-green-50 border-green-200">
          <CheckCircle className="h-4 w-4 text-green-600" />
          <AlertDescription className="text-sm text-green-700">
            {t("onboarding:accept_invite.success", {
              email: previewData?.email ?? "",
            })}
          </AlertDescription>
        </Alert>
        <Button asChild className="w-full">
          <Link href="/sign-in">{t("onboarding:common.go_to_sign_in")}</Link>
        </Button>
      </AuthCard>
    );
  }

  if (preview.isLoading || !previewData) {
    return <AuthPageFallback />;
  }

  const expires = new Date(previewData.expires_at);

  return (
    <AuthCard
      title={t("onboarding:accept_invite.title")}
      subtitle={t("onboarding:accept_invite.subtitle")}
    >
      <div className="rounded-lg border bg-muted/40 p-3 text-sm space-y-1">
        <p className="flex items-center gap-2 font-semibold">
          <Building2 className="h-4 w-4 text-primary" />
          {previewData.organization_name ||
            t("onboarding:accept_invite.unknown_company")}
        </p>
        <p className="text-muted-foreground">
          {t("onboarding:accept_invite.invited_as", { email: previewData.email })}
        </p>
        {!Number.isNaN(expires.getTime()) && (
          <p className="text-xs text-muted-foreground">
            {t("onboarding:accept_invite.expires", {
              date: expires.toLocaleString(i18n.language),
            })}
          </p>
        )}
      </div>

      <Form {...form}>
        <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4" noValidate>
          <div className="grid gap-4 sm:grid-cols-2">
            <FormField
              control={form.control}
              name="first_name"
              render={({ field }) => (
                <FormItem>
                  <FormLabel className={LABEL} required>
                    {t("onboarding:signup.first_name")}
                  </FormLabel>
                  <FormControl>
                    <Input autoComplete="given-name" {...field} />
                  </FormControl>
                  <FormMessage className="text-xs" />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="last_name"
              render={({ field }) => (
                <FormItem>
                  <FormLabel className={LABEL} required>
                    {t("onboarding:signup.last_name")}
                  </FormLabel>
                  <FormControl>
                    <Input autoComplete="family-name" {...field} />
                  </FormControl>
                  <FormMessage className="text-xs" />
                </FormItem>
              )}
            />
          </div>
          <FormField
            control={form.control}
            name="phone"
            render={({ field }) => (
              <FormItem>
                <FormLabel className={LABEL}>
                  {t("onboarding:accept_invite.phone_optional")}
                </FormLabel>
                <FormControl>
                  <Input
                    type="tel"
                    inputMode="tel"
                    autoComplete="tel"
                    placeholder="09XX XXX XXX"
                    {...field}
                  />
                </FormControl>
                <p className="text-xs text-muted-foreground">
                  {t("onboarding:signup.phone_hint")}
                </p>
                <FormMessage className="text-xs" />
              </FormItem>
            )}
          />
          <FormField
            control={form.control}
            name="password"
            render={({ field }) => (
              <FormItem>
                <FormLabel className={LABEL} required>
                  {t("onboarding:signup.password")}
                </FormLabel>
                <FormControl>
                  <PasswordInput {...field} />
                </FormControl>
                <PasswordPolicyHint />
                <FormMessage className="text-xs" />
              </FormItem>
            )}
          />
          <FormField
            control={form.control}
            name="confirm_password"
            render={({ field }) => (
              <FormItem>
                <FormLabel className={LABEL} required>
                  {t("onboarding:signup.confirm_password")}
                </FormLabel>
                <FormControl>
                  <PasswordInput {...field} />
                </FormControl>
                <FormMessage className="text-xs" />
              </FormItem>
            )}
          />

          {error && (
            <Alert variant="destructive" className="py-2 px-3 border-red-100 bg-red-50">
              <OctagonAlert className="h-4 w-4" />
              <AlertDescription className="text-xs font-medium">{error}</AlertDescription>
            </Alert>
          )}

          <Button type="submit" className="w-full h-11" disabled={mutation.isPending}>
            {mutation.isPending ? (
              <>
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                {t("onboarding:accept_invite.submitting")}
              </>
            ) : (
              t("onboarding:accept_invite.submit")
            )}
          </Button>
        </form>
      </Form>
    </AuthCard>
  );
}

export function AcceptInviteView() {
  return (
    <Suspense fallback={<AuthPageFallback />}>
      <AcceptInviteContent />
    </Suspense>
  );
}
