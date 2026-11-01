"use client";

import { Suspense, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useTranslation } from "react-i18next";
import { CheckCircle, Loader2, OctagonAlert } from "lucide-react";

import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { ApiError } from "@/lib/api-client";
import { getApiErrorMessage } from "@/app/modules/auth/lib/auth-errors";
import {
  AuthCard,
  AuthPageFallback,
} from "@/app/modules/auth/ui/components/auth-card";
import { onboardingApi } from "../../server/api/onboarding.api";

type State =
  | { kind: "verifying" }
  | { kind: "success" }
  | { kind: "error"; message: string };

// Verification tokens are single-use: remember which ones this tab already sent
// so React strict-mode double effects don't burn the token twice.
const sentTokens = new Map<string, Promise<unknown>>();

function VerifyEmailContent() {
  const { t } = useTranslation(["onboarding", "auth"]);
  const params = useSearchParams();
  const token = params.get("token")?.trim() ?? "";
  const [state, setState] = useState<State>(
    token ? { kind: "verifying" } : { kind: "error", message: "" },
  );
  const tRef = useRef(t);
  useEffect(() => {
    tRef.current = t;
  }, [t]);

  useEffect(() => {
    if (!token) return;
    let active = true;
    let promise = sentTokens.get(token);
    if (!promise) {
      promise = onboardingApi.verifyEmail(token);
      sentTokens.set(token, promise);
    }
    promise
      .then(() => {
        if (active) setState({ kind: "success" });
      })
      .catch((err: unknown) => {
        if (!active) return;
        const message =
          err instanceof ApiError && (err.status === 400 || err.status === 422)
            ? tRef.current("onboarding:verify_email.invalid")
            : getApiErrorMessage(err, tRef.current, "onboarding:verify_email.failed");
        setState({ kind: "error", message });
      });
    return () => {
      active = false;
    };
  }, [token]);

  return (
    <AuthCard title={t("onboarding:verify_email.title")}>
      {state.kind === "verifying" && (
        <div className="flex items-center gap-3 text-sm text-muted-foreground">
          <Loader2 className="h-5 w-5 animate-spin text-primary" />
          {t("onboarding:verify_email.verifying")}
        </div>
      )}

      {state.kind === "success" && (
        <>
          <Alert className="bg-green-50 border-green-200">
            <CheckCircle className="h-4 w-4 text-green-600" />
            <AlertDescription className="text-sm text-green-700">
              {t("onboarding:verify_email.success")}
            </AlertDescription>
          </Alert>
          <Button asChild className="w-full">
            <Link href="/sign-in">{t("onboarding:common.go_to_sign_in")}</Link>
          </Button>
        </>
      )}

      {state.kind === "error" && (
        <>
          <Alert variant="destructive" className="border-red-100 bg-red-50">
            <OctagonAlert className="h-4 w-4" />
            <AlertDescription className="text-sm">
              {state.message || t("onboarding:verify_email.missing_token")}
            </AlertDescription>
          </Alert>
          <div className="space-y-2">
            <Button asChild className="w-full">
              <Link href="/resend-verification">
                {t("onboarding:signup.resend_link")}
              </Link>
            </Button>
            <Button asChild variant="outline" className="w-full">
              <Link href="/sign-in">{t("onboarding:common.go_to_sign_in")}</Link>
            </Button>
          </div>
        </>
      )}
    </AuthCard>
  );
}

/** Link target of the verification email: /verify-email?token= or /onboarding/verify-email?token= */
export function VerifyEmailView() {
  return (
    <Suspense fallback={<AuthPageFallback />}>
      <VerifyEmailContent />
    </Suspense>
  );
}
