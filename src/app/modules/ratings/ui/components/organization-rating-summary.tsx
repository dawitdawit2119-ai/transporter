"use client";

import { useTranslation } from "react-i18next";
import { BadgeCheck, ShieldAlert } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";
import { ErrorState } from "@/app/modules/home/ui/components/state-blocks";
import { formatDay, formatNumber, humanize } from "@/app/modules/home/ui/lib/display";
import { NEGATIVE_TAGS, useMyOrganizationId, useOrganizationRatingSummary } from "../../server/ratings";
import { StarDisplay } from "./stars";

/** Verified badge pill. */
export function VerifiedBadge({ verified, className }: { verified: boolean; className?: string }) {
  const { t } = useTranslation("dashboard");
  return verified ? (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded-full bg-sky-100 px-2 py-0.5 text-[11px] font-semibold text-sky-800 dark:bg-sky-950/50 dark:text-sky-300",
        className,
      )}
    >
      <BadgeCheck className="h-3.5 w-3.5" />
      {t("ratings.verified")}
    </span>
  ) : (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded-full bg-muted px-2 py-0.5 text-[11px] font-semibold text-muted-foreground",
        className,
      )}
    >
      <ShieldAlert className="h-3.5 w-3.5" />
      {t("ratings.not_verified")}
    </span>
  );
}

/** My organization's rating summary and verified badge (aggregates only). */
export function MyOrganizationRatingSummary() {
  const { t } = useTranslation(["dashboard", "organization"]);
  const org = useMyOrganizationId();
  const summary = useOrganizationRatingSummary(org.data);

  if (org.isLoading || (org.data && summary.isLoading)) return <Skeleton className="h-40 w-full rounded-xl" />;
  if (org.isError || summary.isError)
    return (
      <ErrorState
        message={(org.error ?? summary.error) instanceof Error ? (org.error ?? summary.error)?.message : undefined}
        onRetry={() => (org.isError ? org.refetch() : summary.refetch())}
      />
    );
  const s = summary.data;
  if (!s) return null;

  const max = Math.max(1, ...Object.values(s.star_counts ?? {}));
  const tags = Object.entries(s.tag_counts ?? {}).sort((a, b) => b[1] - a[1]);

  return (
    <Card className="gap-0 border-border/60 py-0">
      <CardContent className="space-y-4 p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="min-w-0">
            <p className="truncate text-sm font-semibold">{s.name || t("dashboard:ratings.my_org")}</p>
            <p className="text-[11px] text-muted-foreground">{t("dashboard:ratings.summary_hint")}</p>
          </div>
          <VerifiedBadge verified={s.verification.verified} />
        </div>

        <div className="flex flex-col gap-4 sm:flex-row">
          <div className="flex flex-col items-start gap-1 sm:w-40">
            <span className="text-3xl font-bold tabular-nums">{s.average !== null ? formatNumber(s.average, 1) : "—"}</span>
            <StarDisplay value={s.average} size="md" />
            <span className="text-xs text-muted-foreground">{t("dashboard:ratings.count", { count: s.count })}</span>
          </div>
          <ul className="flex-1 space-y-1">
            {[5, 4, 3, 2, 1].map((n) => {
              const c = s.star_counts?.[String(n)] ?? 0;
              return (
                <li key={n} className="flex items-center gap-2 text-[11px]">
                  <span className="w-3 tabular-nums">{n}</span>
                  <div className="h-2 flex-1 rounded-full bg-muted">
                    {c > 0 && <div className="h-2 rounded-full bg-amber-400" style={{ width: `${(c / max) * 100}%` }} />}
                  </div>
                  <span className="w-6 text-right tabular-nums text-muted-foreground">{c}</span>
                </li>
              );
            })}
          </ul>
        </div>

        {tags.length > 0 && (
          <div className="flex flex-wrap gap-1.5">
            {tags.map(([tag, c]) => (
              <span
                key={tag}
                className={cn(
                  "rounded-full px-2.5 py-1 text-[11px]",
                  NEGATIVE_TAGS.has(tag)
                    ? "bg-red-50 text-red-800 dark:bg-red-950/40 dark:text-red-200"
                    : "bg-emerald-50 text-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-200",
                )}
              >
                {t(`dashboard:ratings.tags.${tag}`, { defaultValue: humanize(tag) })} · {c}
              </span>
            ))}
          </div>
        )}

        {!s.verification.verified && (
          <div className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900 dark:border-amber-900 dark:bg-amber-950/30 dark:text-amber-200">
            <p className="font-medium">{t("dashboard:ratings.get_verified")}</p>
            {s.verification.missing.length > 0 && (
              <p className="mt-1">
                {t("dashboard:ratings.missing_docs", {
                  docs: s.verification.missing
                    .map((d) => t(`organization:document_types.${d}`, { defaultValue: humanize(d) }))
                    .join(", "),
                })}
              </p>
            )}
          </div>
        )}
        {s.verification.verified && s.verification.expires_at && (
          <p className="text-[11px] text-muted-foreground">
            {t("dashboard:ratings.verified_until", { date: formatDay(s.verification.expires_at) })}
          </p>
        )}
      </CardContent>
    </Card>
  );
}
