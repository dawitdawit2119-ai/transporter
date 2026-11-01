"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useTranslation } from "react-i18next";
import {
  AlertTriangle,
  ArrowRight,
  CalendarClock,
  Fuel,
  Gauge as GaugeIcon,
  HandCoins,
  Loader2,
  RotateCw,
  Route,
  Star,
  Tag,
  Truck,
  Users,
  Wallet,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";
import { useDrivers } from "@/app/modules/drivers/server/hooks/use-drivers";
import { useTransporterDashboard, type TransporterDashboard } from "../../server/dashboard";
import { toNumber } from "../../server/api-fetch";
import { ErrorState, SectionUnavailable } from "../components/state-blocks";
import { Gauge, KpiCard, StackedBar } from "../components/kpi-card";
import { PeriodPicker, presetPeriod, type PeriodValue } from "../components/period-picker";
import {
  driverHref,
  formatCompactMoney,
  formatDateTime,
  formatDay,
  formatMoney,
  formatNumber,
  formatPercent,
  humanize,
} from "../lib/display";

function SectionCard({
  title,
  icon: Icon,
  href,
  linkLabel,
  children,
  className,
}: {
  title: string;
  icon: React.ComponentType<{ className?: string }>;
  href?: string;
  linkLabel?: string;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <Card className={cn("border-border/60 gap-0 py-0", className)}>
      <CardHeader className="flex flex-row items-center justify-between gap-2 space-y-0 p-4 pb-2">
        <CardTitle className="flex items-center gap-2 text-sm font-semibold">
          <Icon className="h-4 w-4 text-primary" />
          {title}
        </CardTitle>
        {href && (
          <Link href={href} className="flex items-center gap-1 text-xs font-medium text-primary hover:underline">
            {linkLabel}
            <ArrowRight className="h-3 w-3" />
          </Link>
        )}
      </CardHeader>
      <CardContent className="p-4 pt-2">{children}</CardContent>
    </Card>
  );
}

function BarRow({ label, value, max, amount, className }: {
  label: string;
  value: number;
  max: number;
  amount: string;
  className: string;
}) {
  const pct = max > 0 ? Math.max(2, (value / max) * 100) : 0;
  return (
    <div className="space-y-1">
      <div className="flex items-center justify-between gap-2 text-xs">
        <span className="text-muted-foreground">{label}</span>
        <span className="font-semibold tabular-nums">{amount}</span>
      </div>
      <div className="h-2 w-full rounded-full bg-muted" aria-hidden>
        {value > 0 && <div className={cn("h-2 rounded-full", className)} style={{ width: `${pct}%` }} />}
      </div>
    </div>
  );
}

function DashboardSkeleton() {
  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {Array.from({ length: 4 }).map((_, i) => (
          <Skeleton key={i} className="h-28 rounded-xl" />
        ))}
      </div>
      <div className="grid grid-cols-1 gap-3 lg:grid-cols-3">
        {Array.from({ length: 3 }).map((_, i) => (
          <Skeleton key={i} className="h-56 rounded-xl" />
        ))}
      </div>
    </div>
  );
}

function Body({ data }: { data: TransporterDashboard }) {
  const { t } = useTranslation(["dashboard", "fleet", "compliance", "claims"]);
  const router = useRouter();
  const { data: drivers } = useDrivers({ per_page: 100 });
  const driverName = useMemo(() => {
    const map = new Map<number, string>();
    for (const d of drivers?.items ?? []) map.set(d.id, `${d.first_name ?? ""} ${d.last_name ?? ""}`.trim());
    return (id: number) => map.get(id) || t("dashboard:home.driver_n", { id });
  }, [drivers, t]);

  const { trips, trucks, offers, earnings, next_payout, fuel_advances, open_alerts, on_time, compliance, driver_scores, ratings } = data;

  const earningsRows = earnings
    ? [
        { label: t("dashboard:home.earnings.pending"), value: toNumber(earnings.pending_amount), count: earnings.pending_count, className: "bg-sky-500" },
        { label: t("dashboard:home.earnings.approved"), value: toNumber(earnings.approved_amount), count: earnings.approved_count, className: "bg-emerald-500" },
        { label: t("dashboard:home.earnings.on_hold"), value: toNumber(earnings.on_hold_amount), count: earnings.on_hold_count, className: "bg-amber-500" },
        { label: t("dashboard:home.earnings.overdue"), value: toNumber(earnings.overdue_amount), count: earnings.overdue_count, className: "bg-red-500" },
        { label: t("dashboard:home.earnings.paid"), value: toNumber(earnings.paid_in_period_amount), count: earnings.paid_in_period_count, className: "bg-green-700" },
      ]
    : [];
  const earningsMax = Math.max(0, ...earningsRows.map((r) => r.value));
  const ratingMax = Math.max(0, ...(ratings?.distribution ?? []).map((d) => d.count));

  return (
    <div className="space-y-4">
      {/* KPI row */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <KpiCard
          title={t("dashboard:home.kpi.active_trips")}
          icon={Route}
          unavailable={!trips}
          value={trips ? formatNumber(trips.active_trips) : undefined}
          hint={
            trips
              ? t("dashboard:home.kpi.active_trips_hint", { in_transit: trips.in_transit, awaiting: trips.awaiting_pickup })
              : undefined
          }
          tone={trips && trips.without_truck > 0 ? "warn" : "default"}
          onClick={() => router.push("/ships")}
        >
          {trips && (trips.without_truck > 0 || trips.awaiting_commission_payment > 0) && (
            <div className="mt-1 space-y-0.5 text-[11px]">
              {trips.without_truck > 0 && (
                <p className="text-amber-700 dark:text-amber-400">
                  {t("dashboard:home.kpi.without_truck", { count: trips.without_truck })}
                </p>
              )}
              {trips.awaiting_commission_payment > 0 && (
                <p className="text-muted-foreground">
                  {t("dashboard:home.kpi.awaiting_commission", { count: trips.awaiting_commission_payment })}
                </p>
              )}
            </div>
          )}
        </KpiCard>

        <KpiCard
          title={t("dashboard:home.kpi.trucks")}
          icon={Truck}
          unavailable={!trucks}
          value={trucks ? t("dashboard:home.kpi.trucks_free", { free: trucks.free, total: trucks.active }) : undefined}
          onClick={() => router.push("/fleet")}
        >
          {trucks && (
            <StackedBar
              className="mt-2"
              segments={[
                { value: trucks.free, className: "bg-emerald-500", label: t("dashboard:home.kpi.free", { count: trucks.free }) },
                { value: trucks.assigned, className: "bg-sky-500", label: t("dashboard:home.kpi.assigned", { count: trucks.assigned }) },
                {
                  value: Math.max(0, trucks.total - trucks.active),
                  className: "bg-muted-foreground/40",
                  label: t("dashboard:home.kpi.inactive", { count: Math.max(0, trucks.total - trucks.active) }),
                },
              ]}
            />
          )}
        </KpiCard>

        <KpiCard
          title={t("dashboard:home.kpi.open_offers")}
          icon={Tag}
          unavailable={!offers}
          tone={offers && offers.open_count > 0 ? "warn" : "default"}
          value={offers ? formatNumber(offers.open_count) : undefined}
          hint={
            offers
              ? offers.open_count > 0
                ? t("dashboard:home.kpi.offers_value", {
                    value: formatCompactMoney(offers.open_value),
                    time: formatDateTime(offers.next_expires_at),
                  })
                : t("dashboard:home.kpi.offers_rate", { rate: formatPercent(offers.acceptance_rate) })
              : undefined
          }
        />

        <KpiCard title={t("dashboard:home.kpi.on_time")} icon={GaugeIcon} unavailable={!on_time}>
          {on_time && (
            <div className="flex items-center gap-3">
              <Gauge value={on_time.on_time_rate} label={formatPercent(on_time.on_time_rate)} size={64} />
              <div className="text-[11px] text-muted-foreground leading-tight">
                {t("dashboard:home.kpi.on_time_hint", { on_time: on_time.on_time_items, total: on_time.delivered_items })}
              </div>
            </div>
          )}
        </KpiCard>
      </div>

      <div className="grid grid-cols-1 gap-3 lg:grid-cols-3">
        {/* Earnings */}
        <SectionCard title={t("dashboard:home.earnings.title")} icon={Wallet} className="lg:col-span-2">
          {!earnings ? (
            <SectionUnavailable />
          ) : (
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              <div className="space-y-3">
                {earningsRows.map((r) => (
                  <BarRow
                    key={r.label}
                    label={`${r.label} (${r.count})`}
                    value={r.value}
                    max={earningsMax}
                    amount={formatMoney(r.value)}
                    className={r.className}
                  />
                ))}
              </div>
              <div className="space-y-3">
                <div className="rounded-lg border border-emerald-200 bg-emerald-50/60 p-3 dark:border-emerald-900 dark:bg-emerald-950/20">
                  <p className="flex items-center gap-1.5 text-xs font-medium text-emerald-800 dark:text-emerald-300">
                    <HandCoins className="h-3.5 w-3.5" />
                    {t("dashboard:home.payout.title")}
                  </p>
                  {next_payout ? (
                    <>
                      <p className="mt-1 text-xl font-bold tabular-nums">{formatMoney(next_payout.estimated_amount)}</p>
                      <p className="text-[11px] text-muted-foreground">
                        {next_payout.earliest_due_at
                          ? t("dashboard:home.payout.due", {
                              count: next_payout.approved_payables,
                              date: formatDateTime(next_payout.earliest_due_at),
                            })
                          : t("dashboard:home.payout.none_due")}
                      </p>
                      {toNumber(next_payout.awaiting_approval_amount) > 0 && (
                        <p className="mt-1 text-[11px] text-muted-foreground">
                          {t("dashboard:home.payout.awaiting", {
                            amount: formatMoney(next_payout.awaiting_approval_amount),
                          })}
                        </p>
                      )}
                      <p className="mt-1 text-[11px] text-muted-foreground">
                        {t("dashboard:home.payout.sla", { hours: next_payout.sla_hours })}
                      </p>
                    </>
                  ) : (
                    <SectionUnavailable className="mt-2 py-2" />
                  )}
                </div>
                <div className="rounded-lg border p-3">
                  <p className="flex items-center gap-1.5 text-xs font-medium">
                    <Fuel className="h-3.5 w-3.5 text-orange-500" />
                    {t("dashboard:home.fuel.title")}
                  </p>
                  {fuel_advances ? (
                    <dl className="mt-1 grid grid-cols-2 gap-x-2 gap-y-1 text-[11px]">
                      <dt className="text-muted-foreground">{t("dashboard:home.fuel.outstanding")}</dt>
                      <dd className="text-right font-semibold tabular-nums">
                        {formatMoney(fuel_advances.outstanding_amount)} ({fuel_advances.outstanding_count})
                      </dd>
                      <dt className="text-muted-foreground">{t("dashboard:home.fuel.requested")}</dt>
                      <dd className="text-right tabular-nums">
                        {formatMoney(fuel_advances.requested_amount)} ({fuel_advances.requested_count})
                      </dd>
                      <dt className="text-muted-foreground">{t("dashboard:home.fuel.disbursed")}</dt>
                      <dd className="text-right tabular-nums">
                        {formatMoney(fuel_advances.disbursed_in_period_amount)} ({fuel_advances.disbursed_in_period_count})
                      </dd>
                    </dl>
                  ) : (
                    <SectionUnavailable className="mt-2 py-2" />
                  )}
                </div>
              </div>
            </div>
          )}
        </SectionCard>

        {/* Alerts */}
        <SectionCard
          title={t("dashboard:home.alerts.title")}
          icon={AlertTriangle}
          href="/claims?tab=alerts"
          linkLabel={t("dashboard:home.view")}
        >
          {!open_alerts ? (
            <SectionUnavailable />
          ) : open_alerts.total === 0 ? (
            <p className="py-4 text-center text-xs text-muted-foreground">{t("dashboard:home.alerts.none")}</p>
          ) : (
            <div className="space-y-2">
              <p className="text-2xl font-bold tabular-nums text-red-600 dark:text-red-400">{open_alerts.total}</p>
              <ul className="space-y-1.5">
                {open_alerts.by_type.map((a) => (
                  <li key={a.key ?? "none"} className="flex items-center justify-between text-xs">
                    <span>{t(`claims:alert_types.${a.key}`, { defaultValue: humanize(a.key) })}</span>
                    <span className="tabular-nums text-muted-foreground">
                      {t("dashboard:home.alerts.count_trucks", { count: a.count, trucks: a.trucks })}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </SectionCard>

        {/* Compliance */}
        <SectionCard
          title={t("dashboard:home.compliance.title")}
          icon={CalendarClock}
          href="/compliance"
          linkLabel={t("dashboard:home.view")}
        >
          {!compliance ? (
            <SectionUnavailable />
          ) : (
            <div className="space-y-3">
              <div className="grid grid-cols-2 gap-2">
                <div className={cn("rounded-lg p-2 text-center", compliance.expired > 0 ? "bg-red-50 dark:bg-red-950/30" : "bg-muted/50")}>
                  <p className={cn("text-xl font-bold tabular-nums", compliance.expired > 0 && "text-red-600 dark:text-red-400")}>
                    {compliance.expired}
                  </p>
                  <p className="text-[11px] text-muted-foreground">{t("dashboard:home.compliance.expired")}</p>
                </div>
                <div className={cn("rounded-lg p-2 text-center", compliance.expiring > 0 ? "bg-amber-50 dark:bg-amber-950/30" : "bg-muted/50")}>
                  <p className={cn("text-xl font-bold tabular-nums", compliance.expiring > 0 && "text-amber-600 dark:text-amber-400")}>
                    {compliance.expiring}
                  </p>
                  <p className="text-[11px] text-muted-foreground">
                    {t("dashboard:home.compliance.expiring", { days: compliance.window_days })}
                  </p>
                </div>
              </div>
              {compliance.soonest.length > 0 && (
                <ul className="divide-y text-xs">
                  {compliance.soonest.slice(0, 5).map((s) => {
                    const expired = new Date(s.expires_at).getTime() < Date.now();
                    return (
                      <li key={s.id} className="flex items-center justify-between gap-2 py-1.5">
                        <span className="min-w-0 truncate">
                          {s.title || t(`compliance:item_types.${s.item_type}`, { defaultValue: humanize(s.item_type) })}
                          <span className="text-muted-foreground">
                            {" · "}
                            {t(`compliance:entity_types.${s.entity_type}`, { defaultValue: humanize(s.entity_type) })} #{s.entity_id}
                          </span>
                        </span>
                        <span className={cn("shrink-0 tabular-nums", expired ? "text-red-600 dark:text-red-400" : "text-amber-700 dark:text-amber-400")}>
                          {formatDay(s.expires_at)}
                        </span>
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>
          )}
        </SectionCard>

        {/* Driver scores */}
        <SectionCard
          title={t("dashboard:home.drivers.title")}
          icon={Users}
          href="/drivers/scorecards"
          linkLabel={t("dashboard:home.view")}
        >
          {!driver_scores ? (
            <SectionUnavailable />
          ) : driver_scores.trips_scored === 0 ? (
            <p className="py-4 text-center text-xs text-muted-foreground">{t("dashboard:home.drivers.none")}</p>
          ) : (
            <div className="space-y-3">
              <div className="flex items-center gap-3">
                <Gauge
                  value={driver_scores.avg_score !== null ? driver_scores.avg_score / 100 : null}
                  label={formatNumber(driver_scores.avg_score, 0)}
                  size={64}
                />
                <div className="text-[11px] text-muted-foreground space-y-0.5">
                  <p>{t("dashboard:home.drivers.range", { min: formatNumber(driver_scores.min_score), max: formatNumber(driver_scores.max_score) })}</p>
                  <p>{t("dashboard:home.drivers.trips", { count: driver_scores.trips_scored, drivers: driver_scores.drivers })}</p>
                  <p>{t("dashboard:home.drivers.km", { km: formatNumber(driver_scores.total_km) })}</p>
                </div>
              </div>
              {driver_scores.lowest_drivers.length > 0 && (
                <div>
                  <p className="mb-1 text-[11px] font-medium text-muted-foreground">{t("dashboard:home.drivers.lowest")}</p>
                  <ul className="divide-y text-xs">
                    {driver_scores.lowest_drivers.map((d) => (
                      <li key={d.driver_id} className="flex items-center justify-between py-1.5">
                        <Link href={driverHref(d.driver_id)} className="truncate hover:underline">
                          {driverName(d.driver_id)}
                        </Link>
                        <span className="tabular-nums text-muted-foreground">
                          {formatNumber(d.avg_score)} · {t("dashboard:home.drivers.trips_short", { count: d.trips })}
                        </span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          )}
        </SectionCard>

        {/* Ratings */}
        <SectionCard title={t("dashboard:home.ratings.title")} icon={Star} href="/ratings" linkLabel={t("dashboard:home.view")}>
          {!ratings ? (
            <SectionUnavailable />
          ) : ratings.count === 0 ? (
            <p className="py-4 text-center text-xs text-muted-foreground">{t("dashboard:home.ratings.none")}</p>
          ) : (
            <div className="space-y-3">
              <div className="flex items-baseline gap-2">
                <span className="text-2xl font-bold tabular-nums">{formatNumber(ratings.avg_stars, 1)}</span>
                <Star className="h-4 w-4 fill-amber-400 text-amber-400" />
                <span className="text-xs text-muted-foreground">{t("dashboard:home.ratings.count", { count: ratings.count })}</span>
              </div>
              <ul className="space-y-1">
                {[5, 4, 3, 2, 1].map((s) => {
                  const c = ratings.distribution.find((d) => d.stars === s)?.count ?? 0;
                  return (
                    <li key={s} className="flex items-center gap-2 text-[11px]">
                      <span className="w-3 tabular-nums">{s}</span>
                      <div className="h-1.5 flex-1 rounded-full bg-muted">
                        {c > 0 && <div className="h-1.5 rounded-full bg-amber-400" style={{ width: `${(c / ratingMax) * 100}%` }} />}
                      </div>
                      <span className="w-6 text-right tabular-nums text-muted-foreground">{c}</span>
                    </li>
                  );
                })}
              </ul>
              {ratings.in_period_count > 0 && (
                <p className="text-[11px] text-muted-foreground">
                  {t("dashboard:home.ratings.in_period", {
                    count: ratings.in_period_count,
                    avg: formatNumber(ratings.in_period_avg_stars, 1),
                  })}
                </p>
              )}
            </div>
          )}
        </SectionCard>
      </div>
    </div>
  );
}

export function TransporterDashboardView() {
  const { t } = useTranslation("dashboard");
  const [period, setPeriod] = useState<PeriodValue>(() => presetPeriod(30));
  const { data, isLoading, isError, error, refetch, isFetching } = useTransporterDashboard(period);

  return (
    <div className="space-y-4 pb-8 animate-in fade-in duration-300">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold tracking-tight">{t("home.title")}</h1>
          <p className="text-xs sm:text-sm text-muted-foreground">
            {data?.period
              ? t("home.period", { from: formatDay(data.period.date_from), to: formatDay(data.period.date_to) })
              : t("home.subtitle")}
          </p>
        </div>
        <div className="flex items-start gap-2">
          <PeriodPicker value={period} onChange={setPeriod} />
          <Button
            variant="outline"
            size="icon-sm"
            aria-label={t("ui.refresh")}
            onClick={() => refetch()}
            disabled={isFetching}
          >
            {isFetching ? <Loader2 className="h-4 w-4 animate-spin" /> : <RotateCw className="h-4 w-4" />}
          </Button>
        </div>
      </div>

      {data && data.errors.length > 0 && (
        <div className="flex items-start gap-2 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-900 dark:border-amber-900 dark:bg-amber-950/30 dark:text-amber-200">
          <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" />
          <span>{t("home.partial", { count: data.errors.length })}</span>
        </div>
      )}

      {isLoading ? (
        <DashboardSkeleton />
      ) : isError || !data ? (
        <ErrorState message={error instanceof Error ? error.message : undefined} onRetry={() => refetch()} />
      ) : (
        <Body data={data} />
      )}
    </div>
  );
}
