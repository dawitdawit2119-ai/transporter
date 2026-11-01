"use client";

import { useMemo } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import type { z } from "zod";
import { Loader2, Lock } from "lucide-react";
import { toast } from "sonner";
import { useTranslation } from "react-i18next";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { ApiError } from "@/lib/api-client";
import { createChangePasswordSchema } from "@/lib/zod/auth.schema";
import { changePassword } from "@/app/modules/auth/server/api/auth.api";
import {
  applyFieldErrors,
  getApiErrorMessage,
} from "@/app/modules/auth/lib/auth-errors";
import {
  PasswordInput,
  PasswordPolicyHint,
} from "@/app/modules/auth/ui/components/password-input";

type PasswordResetFormValues = z.infer<ReturnType<typeof createChangePasswordSchema>>;

const FIELDS = ["current_password", "new_password", "confirm_password"] as const;

interface PasswordResetDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

/**
 * Change the password while signed in (POST /auth/password-reset).
 * The backend signs out every other session and returns new tokens, which
 * changePassword() stores, so this device stays signed in.
 */
export function PasswordResetDialog({
  open,
  onOpenChange,
}: PasswordResetDialogProps) {
  const { t } = useTranslation(["profile", "common", "auth"]);
  const schema = useMemo(() => createChangePasswordSchema(t), [t]);

  const form = useForm<PasswordResetFormValues>({
    resolver: zodResolver(schema),
    defaultValues: {
      current_password: "",
      new_password: "",
      confirm_password: "",
    },
  });

  async function onSubmit(data: PasswordResetFormValues) {
    try {
      await changePassword({
        current_password: data.current_password,
        new_password: data.new_password,
      });
      toast.success(t("profile:success_password"), {
        description: t("auth:change_password.other_sessions_signed_out"),
      });
      form.reset();
      onOpenChange(false);
    } catch (err) {
      if (err instanceof ApiError && err.status === 403) {
        form.setError("current_password", {
          type: "server",
          message: t("profile:error_incorrect_password"),
        });
        return;
      }
      if (err instanceof ApiError && err.status === 422) {
        // Model-level errors (e.g. "must be different") come without a field name
        if (!applyFieldErrors(err, form.setError, FIELDS, { body: "new_password" })) {
          form.setError("new_password", {
            type: "server",
            message: err.message.replace(/^Value error,\s*/i, ""),
          });
        }
        return;
      }
      // 401 after a failed refresh: api-client already ended the session.
      toast.error(getApiErrorMessage(err, t, "profile:error_try_again"));
    }
  }

  const handleOpenChange = (next: boolean) => {
    if (!next) form.reset();
    onOpenChange(next);
  };

  const submitting = form.formState.isSubmitting;

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent className="sm:max-w-[500px]">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Lock className="h-5 w-5" />
            {t("profile:change_password")}
          </DialogTitle>
          <DialogDescription>
            {t("profile:change_password_description")}
          </DialogDescription>
        </DialogHeader>

        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4" noValidate>
            <FormField
              control={form.control}
              name="current_password"
              render={({ field }) => (
                <FormItem>
                  <FormLabel required>{t("profile:current_password")}</FormLabel>
                  <FormControl>
                    <PasswordInput
                      autoComplete="current-password"
                      placeholder={t("profile:current_password_placeholder")}
                      {...field}
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="new_password"
              render={({ field }) => (
                <FormItem>
                  <FormLabel required>{t("profile:new_password")}</FormLabel>
                  <FormControl>
                    <PasswordInput
                      autoComplete="new-password"
                      placeholder={t("profile:new_password_placeholder")}
                      {...field}
                    />
                  </FormControl>
                  <PasswordPolicyHint />
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="confirm_password"
              render={({ field }) => (
                <FormItem>
                  <FormLabel required>{t("profile:confirm_password")}</FormLabel>
                  <FormControl>
                    <PasswordInput
                      autoComplete="new-password"
                      placeholder={t("profile:confirm_password_placeholder")}
                      {...field}
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => handleOpenChange(false)}
                disabled={submitting}
              >
                {t("common:buttons.cancel")}
              </Button>
              <Button type="submit" disabled={submitting}>
                {submitting && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                {submitting ? t("profile:saving") : t("common:buttons.save_changes")}
              </Button>
            </DialogFooter>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
}
