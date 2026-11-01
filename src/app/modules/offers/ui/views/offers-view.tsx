"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useTranslation } from "react-i18next";
import { toast } from "sonner";
import { AlertCircle, Inbox, Loader2, Repeat } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";
import { errorCode, errorMessage } from "@/app/modules/shipments/server/lib/action-error";
import {
  useAcceptOffer,
  useDeclineOffer,
  useLoadOffers,
  useNow,
} from "../../server/hooks/use-offers";
import {
  LOAD_OFFER_STATUSES,
  OFFER_ERROR_CODES,
  type LoadOffer,
  type LoadOfferStatus,
} from "../../server/types/offer.types";
import { OfferCard, formatLocation, formatMoney } from "../components/offer-card";

type Filter = LoadOfferStatus | "all";
const FILTERS: Filter[] = [...LOAD_OFFER_STATUSES, "all"];

export function OffersView() {
  const { t } = useTranslation(["trips", "common"]);
  const router = useRouter();
  const [filter, setFilter] = useState<Filter>("offered");
  const [page, setPage] = useState(1);
  const [toAccept, setToAccept] = useState<LoadOffer | null>(null);
  const [toDecline, setToDecline] = useState<LoadOffer | null>(null);
  const [reason, setReason] = useState("");
  const now = useNow(1000);

  const { data, isLoading, isError, error, refetch, isFetching } = useLoadOffers({
    status: filter === "all" ? undefined : [filter],
    page,
    per_page: 20,
  });
  const accept = useAcceptOffer();
  const decline = useDeclineOffer();
  const offers = data?.items ?? [];
  const pages = data?.pages ?? 1;

  /** Friendly text for 409s (someone else accepted first, expired, ...). */
  const offerErrorText = (err: unknown) => {
    const code = errorCode(err);
    if (code && (OFFER_ERROR_CODES as readonly string[]).includes(code)) {
      return t(`trips:offers.errors.${code}`);
    }
    return errorMessage(err, t("trips:offers.errors.generic"));
  };

  const confirmAccept = () => {
    if (!toAccept) return;
    const offer = toAccept;
    accept.mutate(offer.id, {
      onSuccess: (res) => {
        toast.success(t("trips:offers.accepted_toast"), {
          action: res?.result?.ship_id
            ? {
                label: t("trips:offers.view_shipment"),
                onClick: () => router.push(`/ships/placeholder?id=${res.result!.ship_id}`),
              }
            : undefined,
        });
        setToAccept(null);
      },
      onError: (err) => {
        toast.error(offerErrorText(err), { description: t("trips:offers.refreshed") });
        setToAccept(null);
      },
    });
  };

  const confirmDecline = () => {
    if (!toDecline) return;
    decline.mutate(
      { offerId: toDecline.id, reason },
      {
        onSuccess: () => {
          toast.success(t("trips:offers.declined_toast"));
          setToDecline(null);
          setReason("");
        },
        onError: (err) => {
          toast.error(offerErrorText(err));
          setToDecline(null);
          setReason("");
        },
      },
    );
  };

  return (
    <div className="flex flex-col space-y-4 pb-10 w-full overflow-x-hidden animate-in fade-in duration-300">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold tracking-tight">{t("trips:offers.title")}</h1>
          <p className="text-xs sm:text-sm text-muted-foreground">{t("trips:offers.subtitle")}</p>
        </div>
        <Link href="/offers/backhaul">
          <Button variant="outline" size="sm">
            <Repeat className="h-4 w-4 mr-1.5" />
            {t("trips:offers.backhaul_link")}
          </Button>
        </Link>
      </div>

      {/* Status filter */}
      <div className="-mx-4 px-4 sm:mx-0 sm:px-0 overflow-x-auto scrollbar-hide">
        <div className="inline-flex gap-1.5">
          {FILTERS.map((f) => (
            <button
              key={f}
              type="button"
              onClick={() => {
                setFilter(f);
                setPage(1);
              }}
              className={cn(
                "rounded-full border px-3 py-1.5 text-xs font-medium whitespace-nowrap transition-colors",
                filter === f
                  ? "border-primary bg-primary text-primary-foreground"
                  : "border-border bg-card text-muted-foreground hover:text-foreground",
              )}
            >
              {f === "all" ? t("trips:offers.filter_all") : t(`trips:offers.status.${f}`)}
            </button>
          ))}
          {isFetching && !isLoading && <Loader2 className="h-4 w-4 animate-spin text-muted-foreground self-center" />}
        </div>
      </div>

      {/* List */}
      {isLoading ? (
        <div className="grid gap-3 md:grid-cols-2">
          {[0, 1, 2, 3].map((i) => (
            <Skeleton key={i} className="h-64 w-full rounded-xl" />
          ))}
        </div>
      ) : isError ? (
        <div className="flex flex-col items-center gap-3 rounded-xl border border-dashed p-8 text-center">
          <AlertCircle className="h-8 w-8 text-destructive" />
          <p className="text-sm text-muted-foreground">
            {t("trips:offers.load_error")} {error?.message ? `(${error.message})` : ""}
          </p>
          <Button size="sm" variant="outline" onClick={() => refetch()}>
            {t("trips:offers.retry")}
          </Button>
        </div>
      ) : offers.length === 0 ? (
        <div className="flex flex-col items-center gap-3 rounded-xl border border-dashed p-10 text-center">
          <Inbox className="h-10 w-10 text-muted-foreground/50" />
          <p className="text-sm text-muted-foreground max-w-sm">
            {filter === "offered" ? t("trips:offers.empty_open") : t("trips:offers.empty")}
          </p>
        </div>
      ) : (
        <>
          <div className="grid gap-3 md:grid-cols-2">
            {offers.map((offer) => (
              <OfferCard
                key={offer.id}
                offer={offer}
                now={now}
                onAccept={setToAccept}
                onDecline={setToDecline}
                accepting={accept.isPending && accept.variables === offer.id}
                declining={decline.isPending && decline.variables?.offerId === offer.id}
              />
            ))}
          </div>
          {pages > 1 && (
            <div className="flex items-center justify-between text-xs">
              <Button size="sm" variant="ghost" disabled={page <= 1} onClick={() => setPage((p) => p - 1)}>
                {t("trips:alerts.previous")}
              </Button>
              <span className="text-muted-foreground">{t("trips:alerts.page_of", { page, pages })}</span>
              <Button size="sm" variant="ghost" disabled={page >= pages} onClick={() => setPage((p) => p + 1)}>
                {t("trips:alerts.next")}
              </Button>
            </div>
          )}
        </>
      )}

      {/* Accept confirmation */}
      <AlertDialog open={!!toAccept} onOpenChange={(open) => !open && !accept.isPending && setToAccept(null)}>
        <AlertDialogContent className="w-[95vw] sm:max-w-md rounded-2xl">
          {toAccept && (
            <>
              <AlertDialogHeader>
                <AlertDialogTitle>{t("trips:offers.accept_confirm_title", { id: toAccept.id })}</AlertDialogTitle>
                <AlertDialogDescription>
                  {t("trips:offers.accept_confirm_description", {
                    containers: t("trips:offers.containers", { count: toAccept.containers?.length ?? 0 }),
                    origin: formatLocation(toAccept.origin),
                    destination: formatLocation(toAccept.destination),
                    price: formatMoney(
                      toAccept.total_price ?? toAccept.offered_price,
                      toAccept.currency,
                    ),
                  })}
                </AlertDialogDescription>
              </AlertDialogHeader>
              <AlertDialogFooter>
                <AlertDialogCancel disabled={accept.isPending}>{t("common:buttons.cancel")}</AlertDialogCancel>
                <Button
                  className="bg-emerald-600 hover:bg-emerald-700 text-white"
                  onClick={confirmAccept}
                  disabled={accept.isPending || new Date(toAccept.expires_at).getTime() <= now}
                >
                  {accept.isPending && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}
                  {t("trips:offers.accept")}
                </Button>
              </AlertDialogFooter>
            </>
          )}
        </AlertDialogContent>
      </AlertDialog>

      {/* Decline with optional reason */}
      <Dialog
        open={!!toDecline}
        onOpenChange={(open) => {
          if (!open && !decline.isPending) {
            setToDecline(null);
            setReason("");
          }
        }}
      >
        <DialogContent className="w-[95vw] sm:max-w-md rounded-2xl">
          {toDecline && (
            <>
              <DialogHeader>
                <DialogTitle>{t("trips:offers.decline_title", { id: toDecline.id })}</DialogTitle>
                <DialogDescription>{t("trips:offers.decline_description")}</DialogDescription>
              </DialogHeader>
              <div className="grid gap-1.5">
                <Label htmlFor="decline-reason">{t("trips:offers.decline_reason")}</Label>
                <textarea
                  id="decline-reason"
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                  maxLength={500}
                  rows={3}
                  placeholder={t("trips:offers.decline_reason_placeholder")}
                  className="w-full rounded-md border border-input bg-transparent px-3 py-2 text-sm outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
                />
              </div>
              <DialogFooter className="flex flex-col-reverse sm:flex-row gap-2">
                <Button
                  variant="outline"
                  onClick={() => {
                    setToDecline(null);
                    setReason("");
                  }}
                  disabled={decline.isPending}
                >
                  {t("common:buttons.cancel")}
                </Button>
                <Button variant="destructive" onClick={confirmDecline} disabled={decline.isPending}>
                  {decline.isPending && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}
                  {t("trips:offers.decline")}
                </Button>
              </DialogFooter>
            </>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
