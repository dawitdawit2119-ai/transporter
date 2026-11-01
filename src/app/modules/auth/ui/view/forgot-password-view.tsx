"use client";

import { Suspense } from "react";
import { useSearchParams } from "next/navigation";
import { useTranslation } from "react-i18next";
import { AuthCard, AuthPageFallback } from "../components/auth-card";
import { ForgotPasswordForm } from "../components/forgot-password-form";

function ForgotPasswordContent() {
  const { t } = useTranslation("auth");
  const params = useSearchParams();

  return (
    <AuthCard
      title={t("forgot_password.title")}
      subtitle={t("forgot_password.subtitle")}
    >
      <ForgotPasswordForm initialEmail={params.get("email") ?? ""} />
    </AuthCard>
  );
}

export function ForgotPasswordView() {
  return (
    <Suspense fallback={<AuthPageFallback />}>
      <ForgotPasswordContent />
    </Suspense>
  );
}
