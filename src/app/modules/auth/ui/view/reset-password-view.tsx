"use client";

import { Suspense } from "react";
import { useSearchParams } from "next/navigation";
import { useTranslation } from "react-i18next";
import { AuthCard, AuthPageFallback } from "../components/auth-card";
import { ResetPasswordForm } from "../components/reset-password-form";

function ResetPasswordContent() {
  const { t } = useTranslation("auth");
  const params = useSearchParams();

  return (
    <AuthCard
      title={t("reset_password.title")}
      subtitle={t("reset_password.subtitle")}
    >
      <ResetPasswordForm initialEmail={params.get("email") ?? ""} />
    </AuthCard>
  );
}

export function ResetPasswordView() {
  return (
    <Suspense fallback={<AuthPageFallback />}>
      <ResetPasswordContent />
    </Suspense>
  );
}
