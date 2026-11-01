"use client";

import { useState } from "react";
import Link from "next/link";
import { useTranslation } from "react-i18next";
import { ChevronDown, ChevronUp, Gauge as GaugeIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { CompactBreadcrumb } from "@/components/ui/mobile-breadcrumb";
import { EmptyState, ErrorState, ListSkeleton, Pager } from "@/app/modules/home/ui/components/state-blocks";
import { driverHref, formatNumber, formatPercent } from "@/app/modules/home/ui/lib/display";
import { useDriverScorecards, type DriverScorecardSummary } from "../../server/driver-quality";
import { ScoreBadge, ScorecardSummaryGrid, TripScoreList } from "../components/driver-scorecard";

function Row({ s }: { s: DriverScorecardSummary }) {
  const { t } = useTranslation(["drivers"]);
  const [open, setOpen] = useState(false);
  return (
    <li className="rounded-xl border bg-card">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        className="flex w-full items-center gap-3 p-3 text-left"
      >
        <ScoreBadge score={s.average_score} />
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-medium">{s.driver_name || t("drivers:scores.driver_n", { id: s.driver_id })}</p>
          <p className="text-[11px] text-muted-foreground">
            {t("drivers:scores.trips", { count: s.trips })} · {formatNumber(s.total_km)} km · {t("drivers:scores.on_time")}{" "}
            {formatPercent(s.on_time_rate)}
          </p>
        </div>
        {open ? <ChevronUp className="h-4 w-4 text-muted-foreground" /> : <ChevronDown className="h-4 w-4 text-muted-foreground" />}
      </button>
      {open && (
        <div className="space-y-3 border-t p-3">
          <ScorecardSummaryGrid s={s} />
          <TripScoreList driverId={s.driver_id} />
          <Button asChild variant="outline" size="sm">
            <Link href={driverHref(s.driver_id)}>{t("drivers:scores.open_driver")}</Link>
          </Button>
        </div>
      )}
    </li>
  );
}

export function DriverScorecardsView() {
  const { t } = useTranslation(["drivers"]);
  const [page, setPage] = useState(1);
  const { data, isLoading, isError, error, refetch, isFetching } = useDriverScorecards({ page, per_page: 20 });

  return (
    <div className="space-y-4 pb-8 animate-in fade-in duration-300">
      <div className="space-y-2">
        <CompactBreadcrumb parentLabel={t("drivers:labels.drivers")} parentHref="/drivers" currentLabel={t("drivers:scores.page_title")} />
        <h1 className="text-xl sm:text-2xl font-bold tracking-tight">{t("drivers:scores.page_title")}</h1>
        <p className="text-xs sm:text-sm text-muted-foreground">{t("drivers:scores.page_subtitle")}</p>
      </div>
      {isLoading ? (
        <ListSkeleton rows={4} />
      ) : isError || !data ? (
        <ErrorState message={error instanceof Error ? error.message : undefined} onRetry={() => refetch()} />
      ) : data.items.length === 0 ? (
        <EmptyState icon={<GaugeIcon className="h-10 w-10" />} title={t("drivers:scores.none_yet")} description={t("drivers:scores.explain")} />
      ) : (
        <>
          <ul className="space-y-2">
            {data.items.map((s) => (
              <Row key={s.driver_id} s={s} />
            ))}
          </ul>
          <Pager page={data.page} pages={data.pages} onChange={setPage} disabled={isFetching} />
          <p className="text-[11px] text-muted-foreground">{t("drivers:scores.explain")}</p>
        </>
      )}
    </div>
  );
}
