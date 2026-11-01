"use client";

import Link from "next/link";
import { useTranslation } from "react-i18next";
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  Calendar,
  Lightbulb,
  MapPin,
  Package,
  RotateCcw,
  Truck as TruckIcon,
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { formatDate } from "@/lib/format";
import { ShipStatusBadge } from "@/app/modules/shipments/ui/components/ship-status-badge";
import { useBackhaulLoads } from "../../server/hooks/use-offers";
import type { BackhaulMatch } from "../../server/types/offer.types";
import { formatLocation } from "../components/offer-card";

function MatchCard({ match }: { match: BackhaulMatch }) {
  const { t } = useTranslation(["trips"]);
  return (
    <Card className="border border-border bg-card">
      <CardContent className="p-4 space-y-3">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <div className="flex items-center gap-2 text-sm font-semibold">
              <span className="truncate">{formatLocation(match.origin)}</span>
              <ArrowRight className="h-4 w-4 text-muted-foreground shrink-0" />
              <span className="truncate">{formatLocation(match.destination)}</span>
            </div>
            <p className="text-[11px] text-muted-foreground">{t("trips:offers.ship_n", { id: match.ship_id })}</p>
          </div>
          <span className="rounded-full bg-primary/10 px-2 py-0.5 text-[10px] font-bold text-primary whitespace-nowrap">
            {t("trips:backhaul.score", { score: Math.round(match.score) })}
          </span>
        </div>

        <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground">
          <span className="inline-flex items-center gap-1">
            <Calendar className="h-3.5 w-3.5" />
            {t("trips:offers.pickup")}: {formatDate(match.pickup_date)}
          </span>
          <span className="inline-flex items-center gap-1">
            <Calendar className="h-3.5 w-3.5" />
            {t("trips:offers.delivery")}: {formatDate(match.delivery_date)}
          </span>
        </div>

        <div className="rounded-lg border border-border bg-muted/30 p-2.5 space-y-1 text-xs">
          <p className="flex flex-wrap items-center gap-x-2 font-medium">
            <Package className="h-3.5 w-3.5 text-muted-foreground" />
            {t("trips:backhaul.containers", {
              count: match.container_count,
              twenty: match.twenty_feet_count,
              forty: match.forty_feet_count,
            })}
            <span className="text-muted-foreground">
              · {t("trips:backhaul.weight", { weight: Math.round(match.total_weight_kg).toLocaleString() })}
            </span>
          </p>
          {match.has_returning_containers && (
            <p className="flex items-center gap-1 text-blue-700 dark:text-blue-400">
              <RotateCcw className="h-3 w-3" />
              {t("trips:backhaul.returning")}
            </p>
          )}
          <p className="flex items-center gap-1 text-muted-foreground">
            <TruckIcon className="h-3 w-3" />
            {t("trips:backhaul.truck_position", {
              count: match.trucks_available,
              location: formatLocation(match.truck_position),
            })}{" "}
            · {t("trips:backhaul.free_from", { date: formatDate(match.truck_free_from) })}
          </p>
        </div>

        <div className="flex items-center gap-2 text-xs">
          <span className="text-muted-foreground">{t("trips:backhaul.status")}:</span>
          <ShipStatusBadge status={match.status} size="sm" />
        </div>

        {match.reasons.length > 0 && (
          <div className="space-y-1">
            <p className="flex items-center gap-1 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
              <Lightbulb className="h-3.5 w-3.5" />
              {t("trips:backhaul.why")}
            </p>
            <ul className="list-disc pl-5 text-xs space-y-0.5">
              {match.reasons.map((r) => (
                <li key={r}>{r}</li>
              ))}
            </ul>
          </div>
        )}

        {match.open_offer_id != null && (
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-emerald-500/10 px-3 py-2 text-xs text-emerald-800 dark:text-emerald-300">
            <span>{t("trips:backhaul.open_offer")}</span>
            <Link href="/offers" className="font-semibold underline underline-offset-2">
              {t("trips:backhaul.view_offer")}
            </Link>
          </div>
        )}
      </CardContent>
    </Card>
  );
}

export function BackhaulView() {
  const { t } = useTranslation(["trips"]);
  const { data, isLoading, isError, error, refetch } = useBackhaulLoads();
  const positions = data?.positions ?? [];
  const matches = data?.matches ?? [];

  return (
    <div className="flex flex-col space-y-4 pb-10 w-full overflow-x-hidden animate-in fade-in duration-300">
      <div className="space-y-2">
        <Link
          href="/offers"
          className="inline-flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          {t("trips:backhaul.back_to_offers")}
        </Link>
        <div>
          <h1 className="text-xl sm:text-2xl font-bold tracking-tight">{t("trips:backhaul.title")}</h1>
          <p className="text-xs sm:text-sm text-muted-foreground">{t("trips:backhaul.subtitle")}</p>
        </div>
      </div>

      {isLoading ? (
        <div className="space-y-3">
          <Skeleton className="h-20 w-full rounded-xl" />
          <div className="grid gap-3 md:grid-cols-2">
            <Skeleton className="h-64 w-full rounded-xl" />
            <Skeleton className="h-64 w-full rounded-xl" />
          </div>
        </div>
      ) : isError ? (
        <div className="flex flex-col items-center gap-3 rounded-xl border border-dashed p-8 text-center">
          <AlertCircle className="h-8 w-8 text-destructive" />
          <p className="text-sm text-muted-foreground">
            {t("trips:backhaul.load_error")} {error?.message ? `(${error.message})` : ""}
          </p>
          <Button size="sm" variant="outline" onClick={() => refetch()}>
            {t("trips:offers.retry")}
          </Button>
        </div>
      ) : (
        <>
          <Card className="border border-border bg-card">
            <CardHeader className="pb-2">
              <CardTitle className="flex items-center gap-2 text-sm font-semibold">
                <MapPin className="h-4 w-4 text-primary" />
                {t("trips:backhaul.positions_title")}
              </CardTitle>
            </CardHeader>
            <CardContent>
              {positions.length === 0 ? (
                <p className="text-sm text-muted-foreground">{t("trips:backhaul.no_positions")}</p>
              ) : (
                <div className="flex flex-wrap gap-2">
                  {positions.map((p) => (
                    <span
                      key={`${p.location}-${p.free_from}`}
                      className="inline-flex flex-col rounded-lg border border-border bg-muted/30 px-3 py-2 text-xs"
                    >
                      <span className="font-semibold">
                        {t("trips:backhaul.position", { count: p.trucks, location: formatLocation(p.location) })}
                      </span>
                      <span className="text-muted-foreground">
                        {t("trips:backhaul.free_from", { date: formatDate(p.free_from) })}
                      </span>
                    </span>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>

          {matches.length === 0 ? (
            <div className="rounded-xl border border-dashed p-10 text-center text-sm text-muted-foreground">
              {t("trips:backhaul.empty")}
            </div>
          ) : (
            <div className="grid gap-3 md:grid-cols-2">
              {matches.map((m) => (
                <MatchCard key={m.ship_id} match={m} />
              ))}
            </div>
          )}
        </>
      )}
    </div>
  );
}
