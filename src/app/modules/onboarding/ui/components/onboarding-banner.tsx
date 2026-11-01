"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useTranslation } from "react-i18next";
import { ShieldAlert } from "lucide-react";
import type { OnboardingStatus } from "../../server/types/onboarding.types";

/** Persistent notice in the dashboard while the organization isn't approved. */
export function OnboardingBanner({ status }: { status: OnboardingStatus }) {
  const { t } = useTranslation("onboarding");
  const pathname = usePathname();
  if (status === "approved") return null;

  const urgent = status === "rejected" || status === "changes_requested";

  return (
    <div
      role="status"
      className={
        urgent
          ? "border-b border-red-200 bg-red-50 text-red-900 dark:border-red-900/50 dark:bg-red-950/40 dark:text-red-100"
          : "border-b border-amber-200 bg-amber-50 text-amber-900 dark:border-amber-900/50 dark:bg-amber-950/40 dark:text-amber-100"
      }
    >
      <div className="flex flex-col gap-2 px-4 py-2.5 text-sm sm:flex-row sm:items-center sm:gap-4 sm:px-6 lg:px-8">
        <div className="flex items-start gap-2 flex-1 min-w-0">
          <ShieldAlert className="h-4 w-4 mt-0.5 shrink-0" />
          <p className="min-w-0">
            <span className="font-semibold">{t(`status.${status}.label`)}</span>
            {" — "}
            {t(`banner.${status}`)}
          </p>
        </div>
        {pathname !== "/onboarding" && (
          <Link
            href="/onboarding"
            className="shrink-0 font-semibold underline underline-offset-2 hover:opacity-80"
          >
            {t("banner.view_status")}
          </Link>
        )}
      </div>
    </div>
  );
}
