"use client";

import { useTranslation } from "react-i18next";
import type { QueryKey } from "@tanstack/react-query";
import { format } from "date-fns";
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  Loader2,
  RotateCcw,
  ShieldCheck,
  XCircle,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { useVerificationPoll } from "./use-verification-poll";
import {
  problemChecks,
  type VerificationCheck,
  type VerificationSubjectType,
  type VerificationSummary,
} from "./types";

export const VERIFICATION_STATUS_STYLES: Record<string, string> = {
  pending_review: "bg-amber-500/10 text-amber-600 border-amber-500/20",
  auto_approved: "bg-emerald-500/10 text-emerald-600 border-emerald-500/20",
  approved: "bg-emerald-500/10 text-emerald-600 border-emerald-500/20",
  rejected: "bg-rose-500/10 text-rose-600 border-rose-500/20",
  superseded: "bg-slate-500/10 text-slate-600 border-slate-500/20",
};

const RISK_STYLES: Record<string, string> = {
  low: "bg-emerald-500/10 text-emerald-600 border-emerald-500/20",
  medium: "bg-amber-500/10 text-amber-600 border-amber-500/20",
  high: "bg-rose-500/10 text-rose-600 border-rose-500/20",
};

/** Translated message for one check: by code + status, falling back to the API message. */
export function useCheckMessage() {
  const { t } = useTranslation(["organization"]);
  return (check: VerificationCheck) =>
    t(`organization:verification.checks.${check.code}.${check.status}`, {
      defaultValue:
        check.message ||
        t("organization:verification.check_generic", {
          code: check.code.replace(/_/g, " "),
        }),
    });
}

interface VerificationFeedbackProps {
  subjectType: VerificationSubjectType;
  subjectId: number | string | null | undefined;
  /** `verification` from the upload response (absent on old backends). */
  initial?: VerificationSummary | null;
  /** Changes per upload so re-uploads of the same subject poll afresh. */
  nonce?: string | number;
  onFixAndReupload?: () => void;
  invalidateKeys?: QueryKey[];
  className?: string;
}

/**
 * Instant feedback after an upload: status, risk and every failed / warning
 * check as a readable message, with a "fix and re-upload" action. Polls
 * briefly when the checks haven't run yet.
 */
export function VerificationFeedback({
  subjectType,
  subjectId,
  initial,
  nonce,
  onFixAndReupload,
  invalidateKeys,
  className,
}: VerificationFeedbackProps) {
  const { t } = useTranslation(["organization"]);
  const checkMessage = useCheckMessage();
  const { verification, isPolling, timedOut } = useVerificationPoll({
    subjectType,
    subjectId,
    initial,
    nonce,
    invalidateKeys,
  });

  const problems = problemChecks(verification);
  const hasFail = problems.some((c) => c.status === "fail");
  const status = verification?.status;
  const risk = verification?.risk_level;
  const ranChecks = (verification?.checks ?? []).filter(
    (c) => c.status !== "skipped",
  );
  const dueAt = verification?.due_at ? new Date(verification.due_at) : null;

  return (
    <div className={cn("space-y-3", className)}>
      <div className="flex flex-wrap items-center gap-2">
        <ShieldCheck className="h-4 w-4 text-brand-primary" />
        <span className="text-sm font-semibold">
          {t("organization:verification.title")}
        </span>
        {status && (
          <Badge
            variant="outline"
            className={cn(
              "text-[10px]",
              VERIFICATION_STATUS_STYLES[status] ??
                VERIFICATION_STATUS_STYLES.superseded,
            )}
          >
            {t(`organization:verification.status.${status}`, {
              defaultValue: status.replace(/_/g, " "),
            })}
          </Badge>
        )}
        {risk && !isPolling && (
          <Badge
            variant="outline"
            className={cn("text-[10px]", RISK_STYLES[risk] ?? RISK_STYLES.medium)}
          >
            {t("organization:verification.risk.label")}:{" "}
            {t(`organization:verification.risk.${risk}`, { defaultValue: risk })}
          </Badge>
        )}
      </div>

      {isPolling && (
        <div className="flex items-center gap-2 text-xs text-muted-foreground">
          <Loader2 className="h-3.5 w-3.5 animate-spin" />
          {t("organization:verification.checking")}
        </div>
      )}

      {timedOut && verification && (
        <p className="text-xs text-muted-foreground">
          {t("organization:verification.checking_timeout")}
        </p>
      )}

      {!verification && !isPolling && (
        <div className="flex items-start gap-2 rounded-lg bg-muted/40 p-3 text-xs text-muted-foreground">
          <Clock className="h-4 w-4 shrink-0" />
          <span>{t("organization:verification.no_data")}</span>
        </div>
      )}

      {!isPolling && problems.length > 0 && (
        <div className="space-y-2">
          <p className="text-xs font-semibold text-foreground">
            {t("organization:verification.issues_title")}
          </p>
          <ul className="space-y-1.5">
            {problems.map((check) => (
              <li
                key={`${check.code}-${check.status}`}
                className={cn(
                  "flex items-start gap-2 rounded-lg border p-2.5 text-xs",
                  check.status === "fail"
                    ? "border-rose-500/20 bg-rose-500/5 text-rose-700 dark:text-rose-300"
                    : "border-amber-500/20 bg-amber-500/5 text-amber-700 dark:text-amber-300",
                )}
              >
                {check.status === "fail" ? (
                  <XCircle className="h-4 w-4 shrink-0" />
                ) : (
                  <AlertTriangle className="h-4 w-4 shrink-0" />
                )}
                <span>{checkMessage(check)}</span>
              </li>
            ))}
          </ul>
        </div>
      )}

      {!isPolling && verification && problems.length === 0 && ranChecks.length > 0 && (
        <div className="flex items-center gap-2 rounded-lg border border-emerald-500/20 bg-emerald-500/5 p-2.5 text-xs text-emerald-700 dark:text-emerald-300">
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          {t("organization:verification.all_passed")}
        </div>
      )}

      {status && !isPolling && (
        <p className="text-[11px] text-muted-foreground">
          {t(`organization:verification.status_hint.${status}`, {
            defaultValue: "",
          })}
          {status === "pending_review" && dueAt && !Number.isNaN(dueAt.getTime()) && (
            <>
              {" "}
              {t("organization:verification.review_due", {
                date: format(dueAt, "MMM d, HH:mm"),
              })}
            </>
          )}
        </p>
      )}

      {onFixAndReupload && !isPolling && (problems.length > 0 || status === "rejected") && (
        <Button
          type="button"
          variant={hasFail || status === "rejected" ? "default" : "outline"}
          size="sm"
          onClick={onFixAndReupload}
          className="rounded-lg"
        >
          <RotateCcw className="mr-1.5 h-3.5 w-3.5" />
          {t("organization:verification.fix_and_reupload")}
        </Button>
      )}
    </div>
  );
}
