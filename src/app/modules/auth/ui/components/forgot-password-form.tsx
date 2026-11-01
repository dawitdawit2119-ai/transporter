"use client";

import { useMemo } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { Mail, Loader2, CheckCircle } from "lucide-react";
import { useRouter } from "next/navigation";
import { useTranslation } from "react-i18next";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { createForgotPasswordSchema } from "@/lib/zod/auth.schema";
import { getApiErrorMessage } from "../../lib/auth-errors";
import { useRequestPasswordReset } from "../../server/hooks/use-request-password-reset";

type FormData = z.infer<ReturnType<typeof createForgotPasswordSchema>>;

export function ForgotPasswordForm({ initialEmail = "" }: { initialEmail?: string }) {
  const mutation = useRequestPasswordReset();
  const router = useRouter();
  const { t } = useTranslation("auth");
  const schema = useMemo(() => createForgotPasswordSchema(t), [t]);

  const form = useForm<FormData>({
    resolver: zodResolver(schema),
    defaultValues: { email: initialEmail },
  });

  const onSubmit = async (data: FormData) => {
    try {
      await mutation.mutateAsync(data.email);
    } catch {
      // shown below via mutation.error
    }
  };

  const email = form.watch("email") ?? "";
  const resetHref = `/reset-password?email=${encodeURIComponent(email.trim())}`;

  // The backend answers the same way whether or not the account exists.
  if (mutation.isSuccess) {
    return (
      <div className="space-y-4">
        <Alert className="bg-green-50 border-green-200">
          <CheckCircle className="h-4 w-4 text-green-600" />
          <AlertDescription className="text-sm text-green-700">
            {t("forgot_password.success_neutral")}
          </AlertDescription>
        </Alert>
        <Button className="w-full" onClick={() => router.push(resetHref)}>
          {t("forgot_password.enter_code")}
        </Button>
        <Button
          variant="outline"
          className="w-full"
          onClick={() => mutation.reset()}
        >
          {t("forgot_password.use_other_email")}
        </Button>
      </div>
    );
  }

  return (
    <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4" noValidate>
      <div className="space-y-2">
        <label
          htmlFor="forgot-email"
          className="text-xs font-semibold uppercase tracking-wider text-gray-500"
        >
          {t("forgot_password.email_label")}{" "}
          <span className="text-destructive">*</span>
        </label>
        <div className="relative">
          <Mail className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400 pointer-events-none" />
          <Input
            id="forgot-email"
            type="email"
            autoComplete="email"
            placeholder={t("forgot_password.email_placeholder")}
            {...form.register("email")}
            className="pl-9 h-11"
          />
        </div>
        {form.formState.errors.email && (
          <p className="text-sm text-destructive">
            {form.formState.errors.email.message}
          </p>
        )}
      </div>

      {mutation.error && (
        <Alert variant="destructive">
          <AlertDescription>
            {getApiErrorMessage(
              mutation.error,
              t,
              "auth:errors.password_reset_request_failed",
            )}
          </AlertDescription>
        </Alert>
      )}

      <Button type="submit" className="w-full h-11" disabled={mutation.isPending}>
        {mutation.isPending ? (
          <>
            <Loader2 className="mr-2 h-4 w-4 animate-spin" />
            {t("forgot_password.sending")}
          </>
        ) : (
          t("forgot_password.send_code")
        )}
      </Button>

      <p className="text-center text-xs text-muted-foreground">
        <button
          type="button"
          className="text-primary hover:underline"
          onClick={() => router.push(resetHref)}
        >
          {t("forgot_password.have_code")}
        </button>
      </p>
    </form>
  );
}
