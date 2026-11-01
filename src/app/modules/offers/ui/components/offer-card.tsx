"use client";

import Link from "next/link";
import { useTranslation } from "react-i18next";
import { ArrowRight, Calendar, Check, Clock, Loader2, Package, RotateCcw, X } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { formatDate, formatDateTime } from "@/lib/format";
import type { LoadOffer, LoadOfferStatus } from "../../server/types/offer.types";

export function formatLocation(value?: string | null): string {
  if (!value) return "—";
  return value.replace(/_/g, " ").replace(/\b\w/g, (l) => l.toUpperCase());
}

export function formatMoney(value: string | number | null | undefined, currency = "ETB"): string {
  const n = Number(value ?? 0);
  return `${n.toLocaleString(undefined, { maximumFractionDigits: 2 })} ${currency}`;
}

/** "2h 05m", "4m 09s" — the time left until `expiresAt`. */
export function formatCountdown(msLeft: number): string {
  const total = Math.max(0, Math.floor(msLeft / 1000));
  const d = Math.floor(total / 86400);
  const h = Math.floor((total % 86400) / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  const pad = (x: number) => String(x).padStart(2, "0");
  if (d > 0) return `${d}d ${h}h`;
  if (h > 0) return `${h}h ${pad(m)}m`;
  return `${m}m ${pad(s)}s`;
}

const STATUS_CLASS: Record<LoadOfferStatus, string> = {
  offered: "bg-blue-500/10 text-blue-700 dark:text-blue-400",
  accepted: "bg-emerald-500/10 text-emerald-700 dark:text-emerald-400",
  declined: "bg-slate-400/10 text-slate-700 dark:text-slate-300",
  expired: "bg-amber-500/10 text-amber-700 dark:text-amber-400",
  cancelled: "bg-red-500/10 text-red-700 dark:text-red-400",
};

export function OfferStatusBadge({ status }: { status: LoadOfferStatus }) {
  const { t } = useTranslation(["trips"]);
  return (
    <span
      className={cn(
        "inline-flex items-center rounded-full px-2 py-0.5 text-[10px] font-semibold whitespace-nowrap",
        STATUS_CLASS[status] ?? STATUS_CLASS.declined,
      )}
    >
      {t(`trips:offers.status.${status}`, { defaultValue: status })}
    </span>
  );
}

interface OfferCardProps {
  offer: LoadOffer;
  now: number;
  onAccept: (offer: LoadOffer) => void;
  onDecline: (offer: LoadOffer) => void;
  accepting?: boolean;
  declining?: boolean;
  highlighted?: boolean;
}

export function OfferCard({
  offer,
  now,
  onAccept,
  onDecline,
  accepting,
  declining,
  highlighted,
}: OfferCardProps) {
  const { t } = useTranslation(["trips"]);
  const msLeft = new Date(offer.expires_at).getTime() - now;
  const isOpen = offer.status === "offered" && msLeft > 0;
  const urgent = isOpen && msLeft < 10 * 60 * 1000;
  const containers = offer.containers ?? [];
  const returning = containers.filter((c) => c.is_returning).length;
  const twenty = containers.filter((c) => c.container_size?.startsWith("twenty")).length;
  const forty = containers.filter((c) => c.container_size?.startsWith("forty")).length;
  const weight = containers.reduce((acc, c) => acc + (Number(c.gross_weight) || 0), 0);
  const hasReturningFee = Number(offer.returning_price ?? 0) > 0;
  const total = offer.total_price ?? Number(offer.offered_price) + Number(offer.returning_price ?? 0);

  return (
    <Card
      id={`offer-${offer.id}`}
      className={cn(
        "border bg-card transition-shadow",
        isOpen ? "border-blue-500/30 shadow-sm" : "border-border opacity-90",
        highlighted && "ring-2 ring-primary",
      )}
    >
      <CardContent className="p-4 space-y-3">
        {/* Header: status + countdown */}
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <p className="text-sm font-bold">{t("trips:offers.offer_n", { id: offer.id })}</p>
              <OfferStatusBadge status={isOpen || offer.status !== "offered" ? offer.status : "expired"} />
            </div>
            <p className="text-[11px] text-muted-foreground">
              {t("trips:offers.ship_n", { id: offer.ship_id })} ·{" "}
              {t(`trips:offers.price_source.${offer.price_source}`, { defaultValue: offer.price_source })}
            </p>
          </div>
          {offer.status === "offered" && (
            <span
              className={cn(
                "inline-flex items-center gap-1 rounded-lg px-2 py-1 text-xs font-semibold tabular-nums whitespace-nowrap",
                !isOpen
                  ? "bg-muted text-muted-foreground"
                  : urgent
                    ? "bg-red-500/10 text-red-700 dark:text-red-400"
                    : "bg-blue-500/10 text-blue-700 dark:text-blue-400",
              )}
            >
              <Clock className="h-3.5 w-3.5" />
              {isOpen
                ? t("trips:offers.expires_in", { time: formatCountdown(msLeft) })
                : t("trips:offers.expired_ago")}
            </span>
          )}
        </div>

        {/* Route */}
        <div className="flex items-center gap-2 text-sm font-semibold">
          <span className="truncate">{formatLocation(offer.origin)}</span>
          <ArrowRight className="h-4 w-4 text-muted-foreground shrink-0" />
          <span className="truncate">{formatLocation(offer.destination)}</span>
        </div>
        <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground">
          {offer.pickup_date && (
            <span className="inline-flex items-center gap-1">
              <Calendar className="h-3.5 w-3.5" />
              {t("trips:offers.pickup")}: {formatDate(offer.pickup_date)}
            </span>
          )}
          {offer.delivery_date && (
            <span className="inline-flex items-center gap-1">
              <Calendar className="h-3.5 w-3.5" />
              {t("trips:offers.delivery")}: {formatDate(offer.delivery_date)}
            </span>
          )}
        </div>

        {/* Containers */}
        <div className="rounded-lg border border-border bg-muted/30 p-2.5 space-y-1.5">
          <p className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs font-medium">
            <Package className="h-3.5 w-3.5 text-muted-foreground" />
            {t("trips:offers.containers", { count: containers.length })}
            {(twenty > 0 || forty > 0) && (
              <span className="text-muted-foreground">
                ({[twenty ? `${twenty}×20ft` : "", forty ? `${forty}×40ft` : ""].filter(Boolean).join(", ")})
              </span>
            )}
            {weight > 0 && <span className="text-muted-foreground">· {weight.toLocaleString()} kg</span>}
            {returning > 0 && (
              <span className="inline-flex items-center gap-1 text-blue-700 dark:text-blue-400">
                <RotateCcw className="h-3 w-3" />
                {t("trips:offers.returning")} ({returning})
              </span>
            )}
          </p>
          {containers.length > 0 && (
            <p className="text-[11px] text-muted-foreground break-words">
              {containers.map((c) => c.container_number).join(", ")}
            </p>
          )}
        </div>

        {/* Price */}
        <div className="flex items-end justify-between gap-2">
          <div>
            <p className="text-[10px] uppercase tracking-wider text-muted-foreground">{t("trips:offers.price")}</p>
            <p className="text-xl font-bold tracking-tight">{formatMoney(offer.offered_price, offer.currency)}</p>
            {hasReturningFee && (
              <p className="text-[11px] text-muted-foreground">
                {t("trips:offers.returning_fee", { amount: formatMoney(offer.returning_price, offer.currency) })} ·{" "}
                {t("trips:offers.total")}: <span className="font-semibold">{formatMoney(total, offer.currency)}</span>
              </p>
            )}
          </div>
          {offer.responded_at && (
            <p className="text-[11px] text-muted-foreground text-right">
              {t("trips:offers.responded", { date: formatDateTime(offer.responded_at) })}
            </p>
          )}
        </div>

        {/* Actions */}
        {isOpen && (
          <div className="grid grid-cols-2 gap-2">
            <Button
              variant="outline"
              className="h-11"
              onClick={() => onDecline(offer)}
              disabled={accepting || declining}
            >
              {declining ? <Loader2 className="h-4 w-4 mr-1.5 animate-spin" /> : <X className="h-4 w-4 mr-1.5" />}
              {declining ? t("trips:offers.declining") : t("trips:offers.decline")}
            </Button>
            <Button
              className="h-11 bg-emerald-600 hover:bg-emerald-700 text-white"
              onClick={() => onAccept(offer)}
              disabled={accepting || declining}
            >
              {accepting ? <Loader2 className="h-4 w-4 mr-1.5 animate-spin" /> : <Check className="h-4 w-4 mr-1.5" />}
              {accepting ? t("trips:offers.accepting") : t("trips:offers.accept")}
            </Button>
          </div>
        )}
        {offer.status === "accepted" && (
          <Link
            href={`/ships/placeholder?id=${offer.ship_id}`}
            className="inline-flex text-xs font-semibold text-primary hover:underline"
          >
            {t("trips:offers.view_shipment")}
          </Link>
        )}
      </CardContent>
    </Card>
  );
}
