"use client";

import { useTranslation } from "react-i18next";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import type {
  OnboardingStatus,
  RequiredDocumentStateValue,
} from "../../server/types/onboarding.types";

type Tone = "success" | "warning" | "info" | "danger" | "neutral";

const TONE_CLASS: Record<Tone, string> = {
  success:
    "border-transparent bg-emerald-100 text-emerald-800 dark:bg-emerald-900/40 dark:text-emerald-200",
  warning:
    "border-transparent bg-amber-100 text-amber-900 dark:bg-amber-900/40 dark:text-amber-200",
  info: "border-transparent bg-sky-100 text-sky-800 dark:bg-sky-900/40 dark:text-sky-200",
  danger:
    "border-transparent bg-red-100 text-red-800 dark:bg-red-900/40 dark:text-red-200",
  neutral: "",
};

const STATUS_TONE: Record<OnboardingStatus, Tone> = {
  email_unverified: "warning",
  documents_required: "warning",
  submitted: "info",
  changes_requested: "warning",
  rejected: "danger",
  approved: "success",
};

const DOC_TONE: Record<RequiredDocumentStateValue, Tone> = {
  missing: "neutral",
  pending: "info",
  approved: "success",
  rejected: "danger",
  expired: "danger",
};

export function OnboardingStatusBadge({ status }: { status: OnboardingStatus }) {
  const { t } = useTranslation("onboarding");
  return (
    <Badge variant="outline" className={cn(TONE_CLASS[STATUS_TONE[status] ?? "neutral"])}>
      {t(`status.${status}.label`)}
    </Badge>
  );
}

export function DocumentStateBadge({ state }: { state: RequiredDocumentStateValue }) {
  const { t } = useTranslation("onboarding");
  return (
    <Badge variant="outline" className={cn(TONE_CLASS[DOC_TONE[state] ?? "neutral"])}>
      {t(`document_state.${state}`)}
    </Badge>
  );
}
