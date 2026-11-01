"use client";

import { useEffect, useMemo } from "react";
import { z } from "zod";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { Loader2, CheckCircle, Mail, KeyRound } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useTranslation } from "react-i18next";

import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Alert, AlertDescription } from "@/components/ui/alert";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { createResetPasswordSchema } from "@/lib/zod/auth.schema";
import { ApiError } from "@/lib/api-client";
import { applyFieldErrors, getApiErrorMessage } from "../../lib/auth-errors";
import { useConfirmPasswordReset } from "../../server/hooks/use-confirm-password-reset";
import { PasswordInput, PasswordPolicyHint } from "./password-input";

type FormData = z.infer<ReturnType<typeof createResetPasswordSchema>>;

const LABEL = "text-xs font-semibold uppercase tracking-wider text-gray-500";
const FIELDS = ["email", "code", "new_password", "confirm_password"] as const;

export function ResetPasswordForm({ initialEmail = "" }: { initialEmail?: string }) {
  const router = useRouter();
  const mutation = useConfirmPasswordReset();
  const { t } = useTranslation("auth");
  const schema = useMemo(() => createResetPasswordSchema(t), [t]);

  const form = useForm<FormData>({
    resolver: zodResolver(schema),
    defaultValues: {
      email: initialEmail,
      code: "",
      new_password: "",
      confirm_password: "",
    },
  });

  const onSubmit = async (data: FormData) => {
    try {
      await mutation.mutateAsync({
        email: data.email,
        code: data.code,
        new_password: data.new_password,
      });
    } catch (err) {
      applyFieldErrors(err, form.setError, FIELDS);
    }
  };

  useEffect(() => {
    if (mutation.isSuccess) {
      const timer = setTimeout(() => router.push("/sign-in"), 2000);
      return () => clearTimeout(timer);
    }
  }, [mutation.isSuccess, router]);

  if (mutation.isSuccess) {
    return (
      <Alert className="bg-green-50 border-green-200">
        <CheckCircle className="h-4 w-4 text-green-600" />
        <AlertDescription className="text-sm text-green-700">
          {t("reset_password.success")}
        </AlertDescription>
      </Alert>
    );
  }

  const err = mutation.error;
  const apiError = !err
    ? null
    : err instanceof ApiError && err.status === 400
      ? t("errors.reset_code_invalid")
      : getApiErrorMessage(err, t, "auth:errors.password_reset_failed");

  const email = form.watch("email") ?? "";

  return (
    <Form {...form}>
      <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4" noValidate>
        <FormField
          control={form.control}
          name="email"
          render={({ field }) => (
            <FormItem>
              <FormLabel className={LABEL} required>
                {t("reset_password.email_label")}
              </FormLabel>
              <FormControl>
                <div className="relative">
                  <Mail className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400 pointer-events-none" />
                  <Input
                    type="email"
                    autoComplete="email"
                    placeholder={t("forgot_password.email_placeholder")}
                    className="pl-9"
                    {...field}
                  />
                </div>
              </FormControl>
              <FormMessage className="text-xs" />
            </FormItem>
          )}
        />

        <FormField
          control={form.control}
          name="code"
          render={({ field }) => (
            <FormItem>
              <FormLabel className={LABEL} required>
                {t("reset_password.otp_label")}
              </FormLabel>
              <FormControl>
                <div className="relative">
                  <KeyRound className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400 pointer-events-none" />
                  <Input
                    inputMode="numeric"
                    autoComplete="one-time-code"
                    maxLength={6}
                    placeholder={t("reset_password.otp_placeholder")}
                    className="pl-9 tracking-[0.3em] font-mono"
                    {...field}
                    onChange={(e) =>
                      field.onChange(e.target.value.replace(/\D/g, "").slice(0, 6))
                    }
                  />
                </div>
              </FormControl>
              <p className="text-xs text-muted-foreground">
                {t("reset_password.otp_hint")}
              </p>
              <FormMessage className="text-xs" />
            </FormItem>
          )}
        />

        <FormField
          control={form.control}
          name="new_password"
          render={({ field }) => (
            <FormItem>
              <FormLabel className={LABEL} required>
                {t("reset_password.new_password_label")}
              </FormLabel>
              <FormControl>
                <PasswordInput
                  placeholder={t("reset_password.new_password_placeholder")}
                  {...field}
                />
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
                {t("reset_password.confirm_password_label")}
              </FormLabel>
              <FormControl>
                <PasswordInput
                  placeholder={t("reset_password.confirm_password_placeholder")}
                  {...field}
                />
              </FormControl>
              <FormMessage className="text-xs" />
            </FormItem>
          )}
        />

        {apiError && (
          <Alert variant="destructive">
            <AlertDescription>{apiError}</AlertDescription>
          </Alert>
        )}

        <Button type="submit" className="w-full h-11" disabled={mutation.isPending}>
          {mutation.isPending ? (
            <>
              <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              {t("reset_password.updating")}
            </>
          ) : (
            t("reset_password.submit")
          )}
        </Button>

        <p className="text-center text-xs text-muted-foreground">
          {t("reset_password.no_code")}{" "}
          <Link
            href={`/forgot-password?email=${encodeURIComponent(email.trim())}`}
            className="text-primary hover:underline font-medium"
          >
            {t("reset_password.request_new_code")}
          </Link>
        </p>
      </form>
    </Form>
  );
}
