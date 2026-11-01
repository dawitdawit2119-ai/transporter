"use client";

import Link from "next/link";
import { useTranslation } from "react-i18next";
import { toast } from "sonner";
import {
  AlertTriangle,
  CheckCircle2,
  Circle,
  FileText,
  Loader2,
  RefreshCw,
  Send,
  Upload,
  Users,
} from "lucide-react";

import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { ApiError } from "@/lib/api-client";
import { getApiErrorMessage } from "@/app/modules/auth/lib/auth-errors";
import {
  useOnboardingMe,
  useSubmitOnboarding,
} from "../../server/hooks/use-onboarding";
import type {
  OnboardingMe,
  OnboardingStatus,
} from "../../server/types/onboarding.types";
import {
  DocumentStateBadge,
  OnboardingStatusBadge,
} from "../components/onboarding-status-badge";

/** Existing organization documents page (upload trade licence etc.). */
export const ORGANIZATION_DOCUMENTS_PATH = "/organization/documents";

const SUBMIT_ERROR_KEYS: Record<string, string> = {
  REQUIRED_DOCUMENTS_MISSING: "onboarding:submit.errors.documents_missing",
  ALREADY_SUBMITTED: "onboarding:submit.errors.already_submitted",
  ALREADY_APPROVED: "onboarding:submit.errors.already_approved",
  EMAIL_NOT_VERIFIED: "onboarding:submit.errors.email_not_verified",
  INVALID_ONBOARDING_STATE: "onboarding:submit.errors.invalid_state",
};

function Steps({ data }: { data: OnboardingMe }) {
  const { t } = useTranslation("onboarding");
  const status: OnboardingStatus = data.status;
  const docsReady = data.required_documents.every(
    (d) => d.state === "approved" || d.state === "pending",
  );
  const steps = [
    { key: "verify_email", done: status !== "email_unverified" },
    {
      key: "upload_documents",
      done: docsReady && status !== "email_unverified",
    },
    { key: "submit", done: status === "submitted" || status === "approved" },
    { key: "approval", done: status === "approved" },
  ];
  return (
    <ol className="grid gap-3 sm:grid-cols-4">
      {steps.map((s, i) => (
        <li key={s.key} className="flex items-center gap-2 text-sm">
          {s.done ? (
            <CheckCircle2 className="h-5 w-5 text-emerald-600 shrink-0" />
          ) : (
            <Circle className="h-5 w-5 text-muted-foreground shrink-0" />
          )}
          <span className={s.done ? "font-medium" : "text-muted-foreground"}>
            {i + 1}. {t(`steps.${s.key}`)}
          </span>
        </li>
      ))}
    </ol>
  );
}

export function OnboardingStatusView() {
  const { t, i18n } = useTranslation(["onboarding", "auth"]);
  const query = useOnboardingMe();
  const submit = useSubmitOnboarding();

  const formatDate = (value?: string | null) => {
    if (!value) return null;
    const d = new Date(value);
    return Number.isNaN(d.getTime()) ? null : d.toLocaleDateString(i18n.language);
  };

  const handleSubmit = async () => {
    try {
      await submit.mutateAsync();
      toast.success(t("onboarding:submit.success"));
    } catch (err) {
      const key =
        err instanceof ApiError && err.code ? SUBMIT_ERROR_KEYS[err.code] : undefined;
      toast.error(
        key ? t(key) : getApiErrorMessage(err, t, "onboarding:submit.failed"),
      );
    }
  };

  if (query.isLoading) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-8 w-64" />
        <Skeleton className="h-40 w-full" />
        <Skeleton className="h-64 w-full" />
      </div>
    );
  }

  if (query.isError || !query.data) {
    return (
      <Alert variant="destructive">
        <AlertTriangle className="h-4 w-4" />
        <AlertTitle>{t("onboarding:page.load_failed")}</AlertTitle>
        <AlertDescription>
          <p>{getApiErrorMessage(query.error, t, "onboarding:page.load_failed")}</p>
          <Button
            variant="outline"
            size="sm"
            className="mt-2"
            onClick={() => query.refetch()}
          >
            <RefreshCw className="mr-2 h-4 w-4" />
            {t("onboarding:common.retry")}
          </Button>
        </AlertDescription>
      </Alert>
    );
  }

  const data = query.data;
  const status = data.status;
  const approved = status === "approved";
  const canEditDocs = !approved && status !== "submitted";

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">
            {t("onboarding:page.title")}
          </h1>
          <p className="text-sm text-muted-foreground">
            {data.organization.name || t("onboarding:page.subtitle")}
          </p>
        </div>
        <Button
          variant="outline"
          size="sm"
          onClick={() => query.refetch()}
          disabled={query.isFetching}
        >
          <RefreshCw
            className={`mr-2 h-4 w-4 ${query.isFetching ? "animate-spin" : ""}`}
          />
          {t("onboarding:common.refresh")}
        </Button>
      </div>

      <Card>
        <CardHeader className="gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <CardTitle className="text-lg">
              {t(`onboarding:status.${status}.title`)}
            </CardTitle>
            <OnboardingStatusBadge status={status} />
          </div>
          <CardDescription>
            {t(`onboarding:status.${status}.description`)}
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <Steps data={data} />

          {data.review_reason &&
            (status === "rejected" || status === "changes_requested") && (
              <Alert
                variant="destructive"
                className="border-red-200 bg-red-50 dark:bg-red-950/30"
              >
                <AlertTriangle className="h-4 w-4" />
                <AlertTitle>{t("onboarding:page.review_reason")}</AlertTitle>
                <AlertDescription className="whitespace-pre-line">
                  {data.review_reason}
                </AlertDescription>
              </Alert>
            )}

          <dl className="grid gap-3 text-sm sm:grid-cols-3">
            {data.tin && (
              <div>
                <dt className="text-muted-foreground">{t("onboarding:signup.tin")}</dt>
                <dd className="font-medium">{data.tin}</dd>
              </div>
            )}
            {data.trade_licence_number && (
              <div>
                <dt className="text-muted-foreground">
                  {t("onboarding:signup.trade_licence")}
                </dt>
                <dd className="font-medium">{data.trade_licence_number}</dd>
              </div>
            )}
            {formatDate(data.submitted_at) && (
              <div>
                <dt className="text-muted-foreground">
                  {t("onboarding:page.submitted_at")}
                </dt>
                <dd className="font-medium">{formatDate(data.submitted_at)}</dd>
              </div>
            )}
            {formatDate(data.approved_at) && (
              <div>
                <dt className="text-muted-foreground">
                  {t("onboarding:page.approved_at")}
                </dt>
                <dd className="font-medium">{formatDate(data.approved_at)}</dd>
              </div>
            )}
          </dl>

          <div className="flex flex-col gap-2 sm:flex-row">
            {approved ? (
              <Button asChild>
                <Link href="/">{t("onboarding:page.go_to_dashboard")}</Link>
              </Button>
            ) : (
              <>
                {canEditDocs && (
                  <Button asChild variant="outline">
                    <Link href={ORGANIZATION_DOCUMENTS_PATH}>
                      <Upload className="mr-2 h-4 w-4" />
                      {t("onboarding:page.upload_documents")}
                    </Link>
                  </Button>
                )}
                {status !== "submitted" && (
                  <Button
                    onClick={handleSubmit}
                    disabled={!data.can_submit || submit.isPending}
                  >
                    {submit.isPending ? (
                      <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    ) : (
                      <Send className="mr-2 h-4 w-4" />
                    )}
                    {status === "rejected" || status === "changes_requested"
                      ? t("onboarding:submit.resubmit")
                      : t("onboarding:submit.button")}
                  </Button>
                )}
              </>
            )}
            {approved && data.is_owner && (
              <Button asChild variant="outline">
                <Link href="/onboarding/team">
                  <Users className="mr-2 h-4 w-4" />
                  {t("onboarding:team.title")}
                </Link>
              </Button>
            )}
          </div>
          {!approved && status !== "submitted" && !data.can_submit && (
            <p className="text-xs text-muted-foreground">
              {t("onboarding:submit.disabled_hint")}
            </p>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-lg">{t("onboarding:documents.title")}</CardTitle>
          <CardDescription>{t("onboarding:documents.subtitle")}</CardDescription>
        </CardHeader>
        <CardContent>
          {data.required_documents.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              {t("onboarding:documents.none")}
            </p>
          ) : (
            <ul className="divide-y">
              {data.required_documents.map((doc) => {
                const expired = formatDate(doc.expired_at);
                const uploaded = formatDate(doc.uploaded_at);
                return (
                  <li
                    key={doc.document_type}
                    className="flex flex-col gap-2 py-3 sm:flex-row sm:items-start sm:justify-between"
                  >
                    <div className="flex items-start gap-3 min-w-0">
                      <FileText className="h-5 w-5 mt-0.5 text-muted-foreground shrink-0" />
                      <div className="min-w-0 space-y-0.5">
                        <p className="font-medium">
                          {t(`onboarding:document_types.${doc.document_type}`, {
                            defaultValue: String(doc.document_type).replace(/_/g, " "),
                          })}
                        </p>
                        {uploaded && (
                          <p className="text-xs text-muted-foreground">
                            {t("onboarding:documents.uploaded_at", { date: uploaded })}
                          </p>
                        )}
                        {expired && doc.state === "expired" && (
                          <p className="text-xs text-red-600">
                            {t("onboarding:documents.expired_at", { date: expired })}
                          </p>
                        )}
                        {doc.state === "rejected" && doc.rejection_reason && (
                          <p className="text-xs text-red-600">
                            {t("onboarding:documents.rejection_reason", {
                              reason: doc.rejection_reason,
                            })}
                          </p>
                        )}
                        {(doc.state === "missing" ||
                          doc.state === "rejected" ||
                          doc.state === "expired") &&
                          canEditDocs && (
                            <p className="text-xs text-muted-foreground">
                              {t(`onboarding:documents.action_${doc.state}`)}
                            </p>
                          )}
                      </div>
                    </div>
                    <div className="sm:pl-4">
                      <DocumentStateBadge state={doc.state} />
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
          {canEditDocs && (
            <Button asChild variant="link" className="px-0 mt-2">
              <Link href={ORGANIZATION_DOCUMENTS_PATH}>
                {t("onboarding:documents.manage_link")}
              </Link>
            </Button>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
