"use client";

import { useState } from "react";
import Link from "next/link";
import { useTranslation } from "react-i18next";
import { Activity, CheckCircle2, Clock, Gauge as GaugeIcon, Octagon, XCircle, Zap } from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";
import { ErrorState, Pager } from "@/app/modules/home/ui/components/state-blocks";
import { Gauge } from "@/app/modules/home/ui/components/kpi-card";
import { formatDay, formatNumber, formatPercent, shipHref } from "@/app/modules/home/ui/lib/display";
import {
  useDriverScorecards,
  useDriverTripScores,
  type DriverScorecardSummary,
  type DriverTripScore,
} from "../../server/driver-quality";

export function scoreTone(score: number | null | undefined) {
  if (score === null || score === undefined) return "bg-muted text-muted-foreground";
  if (score >= 85) return "bg-emerald-100 text-emerald-800 dark:bg-emerald-950/50 dark:text-emerald-300";
  if (score >= 70) return "bg-amber-100 text-amber-800 dark:bg-amber-950/50 dark:text-amber-300";
  return "bg-red-100 text-red-700 dark:bg-red-950/50 dark:text-red-300";
}

export function ScoreBadge({ score, className }: { score: number | null | undefined; className?: string }) {
  return (
    <span
      className={cn(
        "inline-flex min-w-[2.5rem] justify-center rounded-full px-2 py-0.5 text-xs font-bold tabular-nums",
        scoreTone(score),
        className,
      )}
    >
      {score === null || score === undefined ? "—" : Math.round(score)}
    </span>
  );
}

function Metric({ icon: Icon, label, value, warn }: { icon: React.ComponentType<{ className?: string }>; label: string; value: string | number; warn?: boolean }) {
  return (
    <div className="flex items-center gap-2 rounded-lg bg-muted/40 px-2.5 py-2">
      <Icon className={cn("h-3.5 w-3.5 shrink-0", warn ? "text-amber-600" : "text-muted-foreground")} />
      <div className="min-w-0">
        <p className="text-[10px] text-muted-foreground leading-tight">{label}</p>
        <p className="text-sm font-semibold tabular-nums leading-tight">{value}</p>
      </div>
    </div>
  );
}

export function ScorecardSummaryGrid({ s }: { s: DriverScorecardSummary }) {
  const { t } = useTranslation(["drivers"]);
  return (
    <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
      <div className="flex items-center gap-3">
        <Gauge value={s.average_score / 100} label={formatNumber(s.average_score)} size={72} />
        <div className="text-[11px] text-muted-foreground">
          <p>{t("drivers:scores.trips", { count: s.trips })}</p>
          <p>{t("drivers:scores.km", { km: formatNumber(s.total_km) })}</p>
          {s.last_computed_at && <p>{t("drivers:scores.updated", { date: formatDay(s.last_computed_at) })}</p>}
        </div>
      </div>
      <div className="grid flex-1 grid-cols-2 gap-2 sm:grid-cols-4">
        <Metric icon={Clock} label={t("drivers:scores.on_time")} value={formatPercent(s.on_time_rate)} />
        <Metric icon={Zap} label={t("drivers:scores.speeding")} value={s.speeding_events} warn={s.speeding_events > 0} />
        <Metric icon={Activity} label={t("drivers:scores.harsh")} value={s.harsh_events} warn={s.harsh_events > 0} />
        <Metric icon={Octagon} label={t("drivers:scores.long_stops")} value={s.long_unplanned_stops} warn={s.long_unplanned_stops > 0} />
      </div>
    </div>
  );
}

export function TripScoreRow({ trip }: { trip: DriverTripScore }) {
  const { t } = useTranslation(["drivers"]);
  const m = trip.metrics ?? {};
  const n = (v: unknown) => (typeof v === "number" ? v : 0);
  return (
    <li className="space-y-2 px-3 py-3">
      <div className="flex items-center justify-between gap-2">
        <div className="min-w-0">
          <Link href={shipHref(trip.ship_id)} className="text-sm font-medium hover:underline">
            {t("drivers:scores.trip_label", { item: trip.ship_item_id, ship: trip.ship_id })}
          </Link>
          <p className="text-[11px] text-muted-foreground">
            {formatDay(trip.trip_started_at)} → {formatDay(trip.trip_ended_at)} · {formatNumber(trip.total_km)} km
          </p>
        </div>
        <ScoreBadge score={trip.score} />
      </div>
      <div className="flex flex-wrap gap-x-3 gap-y-1 text-[11px] text-muted-foreground">
        <span className="inline-flex items-center gap-1">
          {trip.on_time === true ? (
            <CheckCircle2 className="h-3 w-3 text-emerald-600" />
          ) : trip.on_time === false ? (
            <XCircle className="h-3 w-3 text-red-600" />
          ) : (
            <Clock className="h-3 w-3" />
          )}
          {trip.on_time === true
            ? t("drivers:scores.on_time_yes")
            : trip.on_time === false
              ? t("drivers:scores.on_time_no", { hours: formatNumber(typeof m.hours_late === "number" ? m.hours_late : null, 1) })
              : t("drivers:scores.on_time_unknown")}
        </span>
        <span>{t("drivers:scores.speeding_n", { count: n(m.speeding_events) })}</span>
        <span>{t("drivers:scores.braking_n", { count: n(m.harsh_braking_events) })}</span>
        <span>{t("drivers:scores.accel_n", { count: n(m.harsh_acceleration_events) })}</span>
        <span>{t("drivers:scores.long_stops_n", { count: n(m.long_unplanned_stops) })}</span>
        {n(m.night_stops) > 0 && <span>{t("drivers:scores.night_stops_n", { count: n(m.night_stops) })}</span>}
        {typeof m.max_speed_kmh === "number" && (
          <span>{t("drivers:scores.max_speed", { speed: formatNumber(m.max_speed_kmh) })}</span>
        )}
      </div>
    </li>
  );
}

export function TripScoreList({ driverId }: { driverId?: number }) {
  const { t } = useTranslation(["drivers"]);
  const [page, setPage] = useState(1);
  const { data, isLoading, isError, error, refetch, isFetching } = useDriverTripScores({ driver_id: driverId, page, per_page: 10 });
  if (isLoading) return <Skeleton className="h-24 w-full rounded-lg" />;
  if (isError || !data)
    return <ErrorState message={error instanceof Error ? error.message : undefined} onRetry={() => refetch()} />;
  if (data.items.length === 0) return <p className="text-xs text-muted-foreground">{t("drivers:scores.no_trips")}</p>;
  return (
    <div>
      <ul className="divide-y rounded-lg border">
        {data.items.map((trip) => (
          <TripScoreRow key={trip.id} trip={trip} />
        ))}
      </ul>
      <Pager page={data.page} pages={data.pages} onChange={setPage} disabled={isFetching} />
    </div>
  );
}

/** Scorecard section for a driver detail page: aggregate + per-trip scores. */
export function DriverScorecard({ driverId }: { driverId: number }) {
  const { t } = useTranslation(["drivers"]);
  const { data, isLoading, isError, error, refetch } = useDriverScorecards({ driver_id: driverId, per_page: 1 });
  const summary = data?.items?.[0];

  return (
    <section className="rounded-xl border border-border/50 bg-card shadow-sm overflow-hidden">
      <div className="flex items-center gap-2 border-b border-border/50 bg-muted/30 p-3">
        <div className="rounded-lg bg-sky-500/10 p-1.5 text-sky-600">
          <GaugeIcon className="h-3.5 w-3.5" />
        </div>
        <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">{t("drivers:scores.title")}</span>
        {summary && <ScoreBadge score={summary.average_score} className="ml-auto" />}
      </div>
      <div className="space-y-4 p-4">
        {isLoading ? (
          <Skeleton className="h-20 w-full rounded-lg" />
        ) : isError ? (
          <ErrorState message={error instanceof Error ? error.message : undefined} onRetry={() => refetch()} />
        ) : !summary ? (
          <p className="text-xs text-muted-foreground">{t("drivers:scores.none_yet")}</p>
        ) : (
          <>
            <ScorecardSummaryGrid s={summary} />
            <div>
              <p className="mb-2 text-xs font-medium">{t("drivers:scores.per_trip")}</p>
              <TripScoreList driverId={driverId} />
            </div>
          </>
        )}
        <p className="text-[11px] text-muted-foreground">{t("drivers:scores.explain")}</p>
      </div>
    </section>
  );
}
