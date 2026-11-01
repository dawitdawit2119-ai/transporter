"use client";

import { useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { toast } from "sonner";
import {
  AlertCircle,
  CheckCircle2,
  Circle,
  Eye,
  FileText,
  Loader2,
  Lock,
  Package,
  PackageCheck,
  Truck as TruckIcon,
  Upload,
  User,
  Wallet,
} from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Alert, AlertDescription } from "@/components/ui/alert";
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { cn } from "@/lib/utils";
import { formatDate } from "@/lib/format";
import { openInApp } from "@/lib/utils/open-in-app";
import type { Container, ShipItem } from "@/types/ship";
import { useMarkAsDelivered } from "@/hooks/use-ships";
import {
  useMarkPickedUp,
  useShipItemDocuments,
} from "@/app/modules/shipments/server/hooks/use-trip";
import {
  SHIP_ITEM_PROGRESS_STEPS,
  canAssignResources,
  canMarkDelivered,
  canMarkPickedUp,
  canUploadDeliveryDocuments,
  isItemPaid,
  normalizeStatus,
} from "@/app/modules/shipments/server/types/ship-status";
import {
  buildDeliveryRequirements,
  documentTypeLabelKey,
  type DeliveryRequirement,
} from "@/app/modules/shipments/server/lib/delivery-requirements";
import { errorCode, errorMessage } from "@/app/modules/shipments/server/lib/action-error";
import { ShipItemStatusBadge } from "./ship-status-badge";
import { DeliveryDocumentUploadDialog } from "./delivery-document-upload-dialog";

export function itemContainers(item: ShipItem): Container[] {
  return item.containers || (item.container ? [item.container] : []);
}

export function itemTruck(item: ShipItem) {
  return item.truck || item.assigned_truck || null;
}

export function itemDriver(item: ShipItem) {
  return item.driver || item.assigned_driver || null;
}

function TripSteps({ status }: { status: string }) {
  const { t } = useTranslation(["trips"]);
  const current = SHIP_ITEM_PROGRESS_STEPS.indexOf(
    normalizeStatus(status) as (typeof SHIP_ITEM_PROGRESS_STEPS)[number],
  );
  return (
    <ol className="grid grid-cols-4 gap-1">
      {SHIP_ITEM_PROGRESS_STEPS.map((step, idx) => {
        const done = current >= 0 && idx <= current;
        return (
          <li key={step} className="flex flex-col items-center gap-1 text-center min-w-0">
            <div className="flex items-center w-full">
              <span
                className={cn(
                  "h-0.5 flex-1",
                  idx === 0 ? "bg-transparent" : done ? "bg-emerald-500" : "bg-border",
                )}
              />
              {done ? (
                <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0" />
              ) : (
                <Circle className="h-4 w-4 text-muted-foreground/40 shrink-0" />
              )}
              <span
                className={cn(
                  "h-0.5 flex-1",
                  idx === SHIP_ITEM_PROGRESS_STEPS.length - 1
                    ? "bg-transparent"
                    : current > idx
                      ? "bg-emerald-500"
                      : "bg-border",
                )}
              />
            </div>
            <span
              className={cn(
                "text-[10px] leading-tight",
                idx === current ? "font-semibold text-foreground" : "text-muted-foreground",
              )}
            >
              {t(`trips:trip.steps.${step}`)}
            </span>
          </li>
        );
      })}
    </ol>
  );
}

function RequirementRow({
  req,
  canUpload,
  onUpload,
}: {
  req: DeliveryRequirement;
  canUpload: boolean;
  onUpload: (req: DeliveryRequirement) => void;
}) {
  const { t } = useTranslation(["trips"]);
  const label = t(documentTypeLabelKey(req.documentType), {
    container: req.containerNumber ?? req.containerId ?? "",
  });
  return (
    <li className="flex items-center gap-2 py-2">
      {req.fulfilled ? (
        <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0" />
      ) : (
        <Circle className="h-4 w-4 text-amber-500 shrink-0" />
      )}
      <div className="min-w-0 flex-1">
        <p className="text-xs font-medium leading-tight break-words">{label}</p>
        <p className="text-[10px] text-muted-foreground">
          {req.fulfilled && req.document?.created_at
            ? t("trips:checklist.uploaded_at", { date: formatDate(req.document.created_at) })
            : req.containerId
              ? t("trips:checklist.container_level_hint")
              : t("trips:checklist.item_level_hint")}
        </p>
      </div>
      {req.document?.presigned_url && (
        <Button
          variant="ghost"
          size="sm"
          className="h-8 px-2"
          onClick={() => openInApp(req.document!.presigned_url)}
          aria-label={t("trips:trip.actions.view")}
        >
          <Eye className="h-3.5 w-3.5" />
        </Button>
      )}
      {canUpload && (
        <Button
          variant={req.fulfilled ? "ghost" : "outline"}
          size="sm"
          className="h-8 px-2.5 text-xs"
          onClick={() => onUpload(req)}
        >
          <Upload className="h-3.5 w-3.5 mr-1" />
          {req.fulfilled ? t("trips:trip.actions.replace") : t("trips:trip.actions.upload")}
        </Button>
      )}
    </li>
  );
}

interface ShipItemTripCardProps {
  shipId: number | string;
  shipStatus?: string | null;
  item: ShipItem;
  onAssignClick: (item: ShipItem) => void;
  onViewContainers: (containers: Container[]) => void;
  /** Scroll to / open the commission payment (only shown while unpaid). */
  onPayCommission?: () => void;
}

/**
 * One trip (ship item): status steps, truck / driver, the next action
 * (assign → mark picked up → upload documents → mark delivered) and the delivery checklist.
 */
export function ShipItemTripCard({
  shipId,
  shipStatus,
  item,
  onAssignClick,
  onViewContainers,
  onPayCommission,
}: ShipItemTripCardProps) {
  const { t } = useTranslation(["trips", "shipments", "common"]);
  const status = normalizeStatus(item.status);
  const containers = useMemo(() => itemContainers(item), [item]);
  const truck = itemTruck(item);
  const driver = itemDriver(item);
  const paid = isItemPaid(status);
  const delivered = status === "delivered";

  const markPickedUp = useMarkPickedUp(shipId);
  const markDelivered = useMarkAsDelivered(shipId);
  const docsQuery = useShipItemDocuments(item.id, paid);

  const [confirmPickup, setConfirmPickup] = useState(false);
  const [confirmDelivered, setConfirmDelivered] = useState(false);
  const [uploadReq, setUploadReq] = useState<DeliveryRequirement | null>(null);

  const requirements = useMemo(
    () => buildDeliveryRequirements(containers, docsQuery.data ?? []),
    [containers, docsQuery.data],
  );
  const missing = requirements.filter((r) => !r.fulfilled);
  const doneCount = requirements.length - missing.length;

  const canUpload = canUploadDeliveryDocuments(status, shipStatus);
  const pickupAllowed = canMarkPickedUp(status, !!truck, !!driver);
  const deliverAllowed = canMarkDelivered(status) && missing.length === 0 && !docsQuery.isLoading;
  const totalWeight = containers.reduce((acc, c) => acc + (c.gross_weight || c.weight || 0), 0);
  const returning = containers.filter((c) => c.is_returning).length;

  const hint = (() => {
    if (status === "accepted_by_shipper") return t("trips:trip.hints.pay_first");
    if (status === "started") {
      return truck && driver ? t("trips:trip.hints.ready_pickup") : t("trips:trip.hints.assign_first");
    }
    if (status === "picked_up") return t("trips:trip.hints.in_transit");
    if (delivered) return t("trips:trip.hints.delivered");
    return t("trips:trip.hints.not_active");
  })();

  const actionErrorText = (err: unknown) => {
    const code = errorCode(err);
    if (code === "SHIP_ITEM_TRUCK_DRIVER_REQUIRED") return t("trips:trip.errors.truck_driver_required");
    if (code === "SHIP_ITEM_RESTRICTED_STATUS") return t("trips:trip.errors.restricted_status");
    return errorMessage(err, t("trips:trip.errors.generic"));
  };

  const handlePickedUp = () => {
    markPickedUp.mutate(item.id, {
      onSuccess: () => {
        toast.success(t("trips:trip.toasts.picked_up", { id: item.id }));
        setConfirmPickup(false);
      },
      onError: (err) => {
        toast.error(actionErrorText(err));
        setConfirmPickup(false);
      },
    });
  };

  const handleDelivered = () => {
    markDelivered.mutate(item.id, {
      onSuccess: () => {
        toast.success(t("trips:trip.toasts.delivered", { id: item.id }));
        setConfirmDelivered(false);
      },
      onError: (err) => {
        toast.error(actionErrorText(err));
        setConfirmDelivered(false);
        docsQuery.refetch();
      },
    });
  };

  return (
    <Card className="border border-border bg-card">
      <CardContent className="p-3 sm:p-4 space-y-3">
        {/* Header */}
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="text-sm font-bold">{t("trips:trip.item_n", { id: item.id })}</h3>
              <ShipItemStatusBadge status={status} size="sm" />
            </div>
            <button
              type="button"
              onClick={() => onViewContainers(containers)}
              className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] text-muted-foreground hover:text-foreground"
            >
              <Package className="h-3 w-3" />
              <span className="underline-offset-2 hover:underline">
                {t("trips:trip.containers", { count: containers.length })}
              </span>
              {totalWeight > 0 && <span>· {totalWeight.toLocaleString()} kg</span>}
              {returning > 0 && (
                <span className="text-blue-600 dark:text-blue-400">
                  · {t("trips:trip.returning")} ({returning})
                </span>
              )}
            </button>
          </div>
          {item.computed_price != null && (
            <div className="text-right shrink-0">
              <p className="text-[10px] uppercase tracking-wider text-muted-foreground">
                {t("trips:trip.price")}
              </p>
              <p className="text-sm font-bold">
                {Number(item.computed_price).toLocaleString(undefined, { maximumFractionDigits: 2 })}{" "}
                <span className="text-[10px] font-semibold text-muted-foreground">
                  {item.currency || "ETB"}
                </span>
              </p>
            </div>
          )}
        </div>

        <TripSteps status={status} />

        {/* Truck / driver */}
        <div className="grid grid-cols-2 gap-2">
          <div className="flex items-center gap-2 rounded-lg border border-border bg-muted/30 p-2 min-w-0">
            <TruckIcon className="h-4 w-4 text-muted-foreground shrink-0" />
            <div className="min-w-0">
              <p className="text-[10px] uppercase tracking-wider text-muted-foreground">
                {t("trips:trip.truck")}
              </p>
              <p className={cn("text-xs font-semibold truncate", !truck && "text-muted-foreground font-normal")}>
                {truck?.plate_number || t("trips:trip.not_assigned")}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2 rounded-lg border border-border bg-muted/30 p-2 min-w-0">
            <User className="h-4 w-4 text-muted-foreground shrink-0" />
            <div className="min-w-0">
              <p className="text-[10px] uppercase tracking-wider text-muted-foreground">
                {t("trips:trip.driver")}
              </p>
              <p className={cn("text-xs font-semibold truncate", !driver && "text-muted-foreground font-normal")}>
                {driver ? `${driver.first_name} ${driver.last_name}` : t("trips:trip.not_assigned")}
              </p>
            </div>
          </div>
        </div>

        <p className="text-xs text-muted-foreground">{hint}</p>

        {/* Actions */}
        <div className="flex flex-wrap gap-2">
          {status === "accepted_by_shipper" && onPayCommission && (
            <Button size="sm" className="bg-green-600 hover:bg-green-700 text-white" onClick={onPayCommission}>
              <Wallet className="h-3.5 w-3.5 mr-1.5" />
              {t("trips:trip.actions.pay_commission")}
            </Button>
          )}
          {canAssignResources(status) && (
            <Button
              size="sm"
              variant={truck && driver ? "outline" : "default"}
              onClick={() => onAssignClick(item)}
            >
              <TruckIcon className="h-3.5 w-3.5 mr-1.5" />
              {truck || driver ? t("trips:trip.actions.change_assignment") : t("trips:trip.actions.assign")}
            </Button>
          )}
          {status === "started" && (
            <Button
              size="sm"
              className="bg-amber-600 hover:bg-amber-700 text-white"
              disabled={!pickupAllowed || markPickedUp.isPending}
              onClick={() => setConfirmPickup(true)}
            >
              {markPickedUp.isPending ? (
                <Loader2 className="h-3.5 w-3.5 mr-1.5 animate-spin" />
              ) : (
                <PackageCheck className="h-3.5 w-3.5 mr-1.5" />
              )}
              {t("trips:trip.actions.mark_picked_up")}
            </Button>
          )}
          {canMarkDelivered(status) && (
            <Button
              size="sm"
              className="bg-emerald-600 hover:bg-emerald-700 text-white"
              disabled={!deliverAllowed || markDelivered.isPending}
              onClick={() => setConfirmDelivered(true)}
            >
              {markDelivered.isPending ? (
                <Loader2 className="h-3.5 w-3.5 mr-1.5 animate-spin" />
              ) : (
                <CheckCircle2 className="h-3.5 w-3.5 mr-1.5" />
              )}
              {t("trips:trip.actions.mark_delivered")}
            </Button>
          )}
        </div>

        {/* Delivery checklist */}
        <div className="rounded-lg border border-border">
          <div className="flex items-center justify-between gap-2 px-3 py-2 border-b border-border bg-muted/30">
            <span className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
              <FileText className="h-3.5 w-3.5" />
              {t("trips:checklist.title")}
            </span>
            {paid && !docsQuery.isLoading && !docsQuery.isError && (
              <span
                className={cn(
                  "text-[10px] font-semibold px-2 py-0.5 rounded-full",
                  missing.length === 0
                    ? "bg-emerald-500/10 text-emerald-700 dark:text-emerald-400"
                    : "bg-amber-500/10 text-amber-700 dark:text-amber-400",
                )}
              >
                {t("trips:checklist.progress", { done: doneCount, total: requirements.length })}
              </span>
            )}
          </div>
          <div className="px-3">
            {!paid ? (
              <p className="flex items-center gap-2 py-3 text-xs text-muted-foreground">
                <Lock className="h-3.5 w-3.5" />
                {t("trips:checklist.locked")}
              </p>
            ) : docsQuery.isLoading ? (
              <p className="flex items-center gap-2 py-3 text-xs text-muted-foreground">
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                {t("trips:checklist.loading")}
              </p>
            ) : docsQuery.isError ? (
              <p className="flex items-center gap-2 py-3 text-xs text-destructive">
                <AlertCircle className="h-3.5 w-3.5" />
                {t("trips:checklist.load_error")}
              </p>
            ) : (
              <>
                {!delivered && missing.length > 0 && canMarkDelivered(status) && (
                  <Alert className="mt-3 border-amber-500/30 bg-amber-500/5">
                    <AlertCircle className="h-4 w-4 text-amber-600" />
                    <AlertDescription className="text-xs">
                      <span className="font-semibold">{t("trips:checklist.missing_title")}:</span>{" "}
                      {missing
                        .map((r) =>
                          t(documentTypeLabelKey(r.documentType), {
                            container: r.containerNumber ?? r.containerId ?? "",
                          }),
                        )
                        .join(", ")}
                    </AlertDescription>
                  </Alert>
                )}
                {!delivered && missing.length === 0 && (
                  <p className="pt-3 text-xs text-emerald-700 dark:text-emerald-400">
                    {t("trips:checklist.all_done")}
                  </p>
                )}
                <ul className="divide-y divide-border">
                  {requirements.map((req) => (
                    <RequirementRow
                      key={req.key}
                      req={req}
                      canUpload={canUpload}
                      onUpload={setUploadReq}
                    />
                  ))}
                </ul>
              </>
            )}
          </div>
        </div>
      </CardContent>

      {/* Confirm: picked up */}
      <AlertDialog open={confirmPickup} onOpenChange={setConfirmPickup}>
        <AlertDialogContent className="w-[95vw] sm:max-w-md rounded-2xl">
          <AlertDialogHeader>
            <AlertDialogTitle>{t("trips:trip.confirm_picked_up.title", { id: item.id })}</AlertDialogTitle>
            <AlertDialogDescription>
              {t("trips:trip.confirm_picked_up.description", { truck: truck?.plate_number ?? "" })}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={markPickedUp.isPending}>
              {t("common:buttons.cancel")}
            </AlertDialogCancel>
            <Button onClick={handlePickedUp} disabled={markPickedUp.isPending}>
              {markPickedUp.isPending && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}
              {t("trips:trip.confirm_picked_up.confirm")}
            </Button>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Confirm: delivered */}
      <AlertDialog open={confirmDelivered} onOpenChange={setConfirmDelivered}>
        <AlertDialogContent className="w-[95vw] sm:max-w-md rounded-2xl">
          <AlertDialogHeader>
            <AlertDialogTitle>{t("trips:trip.confirm_delivered.title", { id: item.id })}</AlertDialogTitle>
            <AlertDialogDescription>{t("trips:trip.confirm_delivered.description")}</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={markDelivered.isPending}>
              {t("common:buttons.cancel")}
            </AlertDialogCancel>
            <Button
              className="bg-emerald-600 hover:bg-emerald-700 text-white"
              onClick={handleDelivered}
              disabled={markDelivered.isPending}
            >
              {markDelivered.isPending && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}
              {t("trips:trip.confirm_delivered.confirm")}
            </Button>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <DeliveryDocumentUploadDialog
        open={!!uploadReq}
        onOpenChange={(open) => !open && setUploadReq(null)}
        shipId={shipId}
        shipItemId={item.id}
        requirement={uploadReq}
      />
    </Card>
  );
}
