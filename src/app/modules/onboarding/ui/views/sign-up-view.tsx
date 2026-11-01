"use client";

import { useCallback, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { z } from "zod";
import { useForm, type Path } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { Building2, CheckCircle, Loader2, OctagonAlert, UserRound } from "lucide-react";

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
import {
  cleanTin,
  cleanTradeLicence,
  createSignUpSchema,
  normalizeEthiopianPhone,
} from "@/lib/zod/auth.schema";
import {
  applyFieldErrors,
  captchaErrorMessage,
  getApiErrorMessage,
  isCaptchaError,
} from "@/app/modules/auth/lib/auth-errors";
import { AuthCard } from "@/app/modules/auth/ui/components/auth-card";
import {
  PasswordInput,
  PasswordPolicyHint,
} from "@/app/modules/auth/ui/components/password-input";
import { onboardingApi } from "../../server/api/onboarding.api";
import type { SignupPayload } from "../../server/types/onboarding.types";

type SignUpValues = z.infer<ReturnType<typeof createSignUpSchema>>;

const LABEL = "text-xs font-semibold uppercase tracking-wider text-gray-500";
const FIELDS = [
  "company_name",
  "company_email",
  "company_phone",
  "tin",
  "trade_licence_number",
  "contact_first_name",
  "contact_last_name",
  "contact_email",
  "contact_phone",
  "password",
  "confirm_password",
] as const;

type TextFieldName = Exclude<(typeof FIELDS)[number], "password" | "confirm_password">;

export function SignUpView() {
  const { t } = useTranslation(["onboarding", "auth"]);
  const schema = useMemo(() => createSignUpSchema(t), [t]);
  const [captchaId, setCaptchaId] = useState("");
  const [captchaSolution, setCaptchaSolution] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [submittedEmail, setSubmittedEmail] = useState<string | null>(null);
  const refreshCaptchaRef = useRef<(() => void) | null>(null);

  const form = useForm<SignUpValues>({
    resolver: zodResolver(schema),
    defaultValues: {
      company_name: "",
      company_email: "",
      company_phone: "",
      tin: "",
      trade_licence_number: "",
      contact_first_name: "",
      contact_last_name: "",
      contact_email: "",
      contact_phone: "",
      password: "",
      confirm_password: "",
    },
  });

  const mutation = useMutation({
    mutationFn: (payload: SignupPayload) => onboardingApi.signup(payload),
  });

  const handleCaptcha = useCallback((id: string, solution: string) => {
    setCaptchaId(id);
    setCaptchaSolution(solution);
  }, []);

  const onSubmit = async (v: SignUpValues) => {
    setError(null);
    try {
      await mutation.mutateAsync({
        company_name: v.company_name.trim(),
        organization_type: "transporter",
        company_email: v.company_email.trim().toLowerCase(),
        company_phone: normalizeEthiopianPhone(v.company_phone) ?? v.company_phone,
        tin: cleanTin(v.tin),
        trade_licence_number: cleanTradeLicence(v.trade_licence_number),
        contact_first_name: v.contact_first_name.trim(),
        contact_last_name: v.contact_last_name.trim(),
        contact_email: v.contact_email.trim().toLowerCase(),
        contact_phone: normalizeEthiopianPhone(v.contact_phone) ?? v.contact_phone,
        password: v.password,
        captcha_id: captchaId,
        captcha_solution: captchaSolution.trim(),
      });
      setSubmittedEmail(v.contact_email.trim().toLowerCase());
    } catch (err) {
      if (isCaptchaError(err)) {
        setError(captchaErrorMessage(err, t));
      } else if (applyFieldErrors(err, form.setError, FIELDS)) {
        setError(t("auth:errors.validation_error"));
      } else {
        setError(getApiErrorMessage(err, t, "onboarding:signup.failed"));
      }
      // Captchas are single-use
      setCaptchaId("");
      setCaptchaSolution("");
      refreshCaptchaRef.current?.();
    }
  };

  if (submittedEmail) {
    return (
      <AuthCard title={t("onboarding:signup.success_title")}>
        <Alert className="bg-green-50 border-green-200">
          <CheckCircle className="h-4 w-4 text-green-600" />
          <AlertDescription className="text-sm text-green-700">
            {t("onboarding:signup.success_message", { email: submittedEmail })}
          </AlertDescription>
        </Alert>
        <div className="space-y-2">
          <Button asChild className="w-full">
            <Link href="/sign-in">{t("onboarding:common.go_to_sign_in")}</Link>
          </Button>
          <Button asChild variant="outline" className="w-full">
            <Link
              href={`/resend-verification?email=${encodeURIComponent(submittedEmail)}`}
            >
              {t("onboarding:signup.resend_link")}
            </Link>
          </Button>
        </div>
      </AuthCard>
    );
  }

  const textField = (
    name: TextFieldName,
    label: string,
    opts: {
      type?: string;
      placeholder?: string;
      autoComplete?: string;
      inputMode?: React.HTMLAttributes<HTMLInputElement>["inputMode"];
      hint?: string;
    } = {},
  ) => (
    <FormField
      control={form.control}
      name={name as Path<SignUpValues>}
      render={({ field }) => (
        <FormItem>
          <FormLabel className={LABEL} required>
            {label}
          </FormLabel>
          <FormControl>
            <Input
              type={opts.type ?? "text"}
              placeholder={opts.placeholder}
              autoComplete={opts.autoComplete}
              inputMode={opts.inputMode}
              {...field}
            />
          </FormControl>
          {opts.hint && <p className="text-xs text-muted-foreground">{opts.hint}</p>}
          <FormMessage className="text-xs" />
        </FormItem>
      )}
    />
  );

  return (
    <AuthCard
      wide
      title={t("onboarding:signup.title")}
      subtitle={t("onboarding:signup.subtitle")}
    >
      <Form {...form}>
        <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6" noValidate>
          <section className="space-y-4">
            <h2 className="flex items-center gap-2 text-sm font-semibold text-foreground">
              <Building2 className="h-4 w-4 text-primary" />
              {t("onboarding:signup.company_section")}
            </h2>
            {textField("company_name", t("onboarding:signup.company_name"), {
              autoComplete: "organization",
              placeholder: t("onboarding:signup.company_name_placeholder"),
            })}
            <div className="grid gap-4 sm:grid-cols-2">
              {textField("company_email", t("onboarding:signup.company_email"), {
                type: "email",
                autoComplete: "email",
                placeholder: "info@company.com",
              })}
              {textField("company_phone", t("onboarding:signup.company_phone"), {
                type: "tel",
                inputMode: "tel",
                autoComplete: "tel",
                placeholder: "+251 9XX XXX XXX",
                hint: t("onboarding:signup.phone_hint"),
              })}
              {textField("tin", t("onboarding:signup.tin"), {
                inputMode: "numeric",
                placeholder: "0012345678",
                hint: t("onboarding:signup.tin_hint"),
              })}
              {textField("trade_licence_number", t("onboarding:signup.trade_licence"), {
                placeholder: "AA/14/667/12345/2015",
              })}
            </div>
          </section>

          <section className="space-y-4">
            <h2 className="flex items-center gap-2 text-sm font-semibold text-foreground">
              <UserRound className="h-4 w-4 text-primary" />
              {t("onboarding:signup.contact_section")}
            </h2>
            <p className="text-xs text-muted-foreground">
              {t("onboarding:signup.contact_hint")}
            </p>
            <div className="grid gap-4 sm:grid-cols-2">
              {textField("contact_first_name", t("onboarding:signup.first_name"), {
                autoComplete: "given-name",
              })}
              {textField("contact_last_name", t("onboarding:signup.last_name"), {
                autoComplete: "family-name",
              })}
              {textField("contact_email", t("onboarding:signup.contact_email"), {
                type: "email",
                autoComplete: "email",
                placeholder: "name@company.com",
              })}
              {textField("contact_phone", t("onboarding:signup.contact_phone"), {
                type: "tel",
                inputMode: "tel",
                autoComplete: "tel",
                placeholder: "09XX XXX XXX",
                hint: t("onboarding:signup.phone_hint"),
              })}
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
            </div>
          </section>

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
                {t("onboarding:signup.submitting")}
              </>
            ) : (
              t("onboarding:signup.submit")
            )}
          </Button>

          <p className="text-center text-sm text-muted-foreground">
            {t("onboarding:signup.have_account")}{" "}
            <Link href="/sign-in" className="font-medium text-primary hover:underline">
              {t("onboarding:common.go_to_sign_in")}
            </Link>
          </p>
        </form>
      </Form>
    </AuthCard>
  );
}
