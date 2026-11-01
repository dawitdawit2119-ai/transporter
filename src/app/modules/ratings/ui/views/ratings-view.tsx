"use client";

import { useState } from "react";
import Link from "next/link";
import { useTranslation } from "react-i18next";
import { Star } from "lucide-react";
import { EmptyState, ErrorState, ListSkeleton, Pager, SegmentedTabs } from "@/app/modules/home/ui/components/state-blocks";
import { formatDay, humanize, shipHref } from "@/app/modules/home/ui/lib/display";
import { cn } from "@/lib/utils";
import { NEGATIVE_TAGS, usePendingRatings, useRatingsList, type Rating } from "../../server/ratings";
import { RateShipperButton } from "../components/rate-shipper-button";
import { MyOrganizationRatingSummary } from "../components/organization-rating-summary";
import { StarDisplay } from "../components/stars";

function PendingTab() {
  const { t } = useTranslation("dashboard");
  const { data, isLoading, isError, error, refetch } = usePendingRatings();
  if (isLoading) return <ListSkeleton rows={3} />;
  if (isError || !data)
    return <ErrorState message={error instanceof Error ? error.message : undefined} onRetry={() => refetch()} />;
  if (data.length === 0)
    return <EmptyState icon={<Star className="h-10 w-10" />} title={t("ratings.pending_empty")} description={t("ratings.pending_empty_hint")} />;
  return (
    <ul className="divide-y rounded-xl border bg-card">
      {data.map((p) => (
        <li key={p.ship_item_id} className="flex flex-col gap-2 p-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="min-w-0">
            <p className="truncate text-sm font-medium">{p.ratee_name || t("ratings.the_shipper")}</p>
            <p className="text-[11px] text-muted-foreground">
              <Link href={shipHref(p.ship_id)} className="font-mono hover:underline">
                {p.tracking_number}
              </Link>{" "}
              · {t("ratings.item_n", { id: p.ship_item_id })}
            </p>
          </div>
          <RateShipperButton
            shipItemId={p.ship_item_id}
            shipperName={p.ratee_name}
            trackingNumber={p.tracking_number}
            className="self-start sm:self-auto"
          />
        </li>
      ))}
    </ul>
  );
}

function RatingRow({ r }: { r: Rating }) {
  const { t } = useTranslation("dashboard");
  return (
    <li className="space-y-1.5 p-3">
      <div className="flex items-center justify-between gap-2">
        <StarDisplay value={r.stars} />
        <span className="text-[11px] text-muted-foreground">{formatDay(r.created_at)}</span>
      </div>
      <p className="text-[11px] text-muted-foreground">
        <Link href={shipHref(r.ship_id)} className="hover:underline">
          {t("ratings.ship_item", { ship: r.ship_id, item: r.ship_item_id })}
        </Link>
      </p>
      {r.tags.length > 0 && (
        <div className="flex flex-wrap gap-1">
          {r.tags.map((tag) => (
            <span
              key={tag}
              className={cn(
                "rounded-full px-2 py-0.5 text-[10px]",
                NEGATIVE_TAGS.has(tag) ? "bg-red-50 text-red-800 dark:bg-red-950/40 dark:text-red-200" : "bg-muted",
              )}
            >
              {t(`ratings.tags.${tag}`, { defaultValue: humanize(tag) })}
            </span>
          ))}
        </div>
      )}
      {r.comment && <p className="text-sm whitespace-pre-wrap break-words">{r.comment}</p>}
    </li>
  );
}

function ListTab({ kind }: { kind: "given" | "received" }) {
  const { t } = useTranslation("dashboard");
  const [page, setPage] = useState(1);
  const { data, isLoading, isError, error, refetch, isFetching } = useRatingsList(kind, page);
  if (isLoading) return <ListSkeleton rows={3} />;
  if (isError || !data)
    return <ErrorState message={error instanceof Error ? error.message : undefined} onRetry={() => refetch()} />;
  if (data.items.length === 0) return <EmptyState title={kind === "given" ? t("ratings.given_empty") : t("ratings.received_empty")} />;
  return (
    <div>
      <ul className="divide-y rounded-xl border bg-card">
        {data.items.map((r) => (
          <RatingRow key={r.id} r={r} />
        ))}
      </ul>
      <Pager page={data.page} pages={data.pages} onChange={setPage} disabled={isFetching} />
    </div>
  );
}

export function RatingsView() {
  const { t } = useTranslation("dashboard");
  const [tab, setTab] = useState<"pending" | "received" | "given">("pending");
  return (
    <div className="space-y-4 pb-8 max-w-3xl animate-in fade-in duration-300">
      <div>
        <h1 className="text-xl sm:text-2xl font-bold tracking-tight">{t("ratings.title")}</h1>
        <p className="text-xs sm:text-sm text-muted-foreground">{t("ratings.subtitle")}</p>
      </div>
      <MyOrganizationRatingSummary />
      <SegmentedTabs
        value={tab}
        onChange={setTab}
        options={[
          { value: "pending", label: t("ratings.tabs.pending") },
          { value: "received", label: t("ratings.tabs.received") },
          { value: "given", label: t("ratings.tabs.given") },
        ]}
      />
      {tab === "pending" ? <PendingTab /> : <ListTab key={tab} kind={tab} />}
    </div>
  );
}
