"use client";

import { useState, Suspense, useEffect, useMemo, useRef } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { useParams, useSearchParams, useRouter } from "next/navigation";
import { Filesystem, Directory } from "@capacitor/filesystem";
import { FileOpener } from "@capacitor-community/file-opener";
import { Capacitor } from "@capacitor/core";
import { Browser } from "@capacitor/browser";
import { format } from "date-fns";
import { Container, Truck, Driver, PaymentResponse } from "@/types/ship";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  MapPin,
  FileText,
  CreditCard,
  Loader2,
  AlertCircle,
  Calendar,
  ArrowRight,
  Package,
  User,
  Eye,
  Wallet,
  Download,
  CheckCircle,
  Navigation2,
} from "lucide-react";
import { CompactBreadcrumb } from "@/components/ui/mobile-breadcrumb";
import Link from "next/link";
import {
  useShip,
  useAssignTruck,
  useAssignDriver,
  useShipPayments,
  useCreatePaymentOrder,
  useShipDocuments,
} from "@/hooks/use-ships";
import { useReceiptGeneration } from "@/hooks/use-receipt-generation";
import { useTrucksQuery } from "@/hooks/use-trucks-query";
import { useDrivers } from "@/hooks/use-drivers";
import { ContainersModal } from "./containers-modal";
import { ManualConfirmationModal } from "./manual-confirmation-modal";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { AssignModal, type AssignResult } from "./assign-modal";
import { ShipTrackingView } from "./ship-tracking-view";
import { toast } from "sonner";
import { shipApi } from "@/lib/api/ships";
import { cn } from "@/lib/utils";
import { ShipItem } from "@/types/ship";
import { useShipperInfo } from "@/hooks/use-shipper-info";
import { useTranslation } from "react-i18next";

import { OrganizationDocument } from "@/lib/api/organization";
import { shipKeys } from "@/hooks/use-ships";
import { ShipStatusBadge } from "@/app/modules/shipments/ui/components/ship-status-badge";
import { ShipItemTripCard } from "@/app/modules/shipments/ui/components/ship-item-trip-card";
import { ShipmentMilestonesCard } from "@/app/modules/shipments/ui/components/shipment-milestones-card";
import { CustomsDeclarationsCard } from "@/app/modules/shipments/ui/components/customs-declarations-card";
import { ShipDocumentsVaultCard } from "@/app/modules/shipments/ui/components/ship-documents-vault-card";
import {
  hasTrackingHistory,
  isAwaitingCommission,
} from "@/app/modules/shipments/server/types/ship-status";

// Loading Skeleton
function DetailSkeleton() {
  return (
    <div className="space-y-4 p-4 animate-in fade-in">
      <div className="flex items-center gap-3">
        <Skeleton className="h-8 w-8 rounded-lg" />
        <Skeleton className="h-6 w-32" />
      </div>
      <Skeleton className="h-24 w-full rounded-xl" />
      <div className="grid grid-cols-2 gap-3">
        <Skeleton className="h-32 rounded-xl" />
        <Skeleton className="h-32 rounded-xl" />
      </div>
      <Skeleton className="h-48 w-full rounded-xl" />
    </div>
  );
}

function ShipDetailsContent() {
  const params = useParams();
  const searchParams = useSearchParams();
  const rawId = searchParams.get("id") || (params.id as string);
  const id = rawId && rawId !== "placeholder" ? rawId : "";
  const router = useRouter();
  const { t } = useTranslation(["shipments", "common", "trips"]);
  const queryClient = useQueryClient();
  const paymentCardRef = useRef<HTMLDivElement>(null);

  // State
  const [paymentModalOpen, setPaymentModalOpen] = useState(false);
  const [manualConfirmModalOpen, setManualConfirmModalOpen] = useState(false);
  const [showContainersModal, setShowContainersModal] = useState(false);
  const [modalContainers, setModalContainers] = useState<Container[]>([]);
  const [assignModalOpen, setAssignModalOpen] = useState(false);
  const [selectedShipItem, setSelectedShipItem] = useState<ShipItem | null>(
    null,
  );
  const [isDownloadingInvoice, setIsDownloadingInvoice] = useState(false);
  const [showTracking, setShowTracking] = useState(false);

  // Hooks
  const {
    data: ship,
    isLoading: isShipLoading,
    error: shipError,
  } = useShip(id || "0");

  const { data: documentsResponse } = useShipDocuments(id || "0");
  const documents = useMemo(() => {
    return (
      (documentsResponse as { documents?: OrganizationDocument[] })
        ?.documents || []
    );
  }, [documentsResponse]);

  useEffect(() => {
    if (ship) {
      console.log("📦 [Debug] Full Shipment Data:", ship);
      console.log("📊 [Debug] Shipment Details:", ship.shipment_details);
    }
  }, [ship]);

  useEffect(() => {
    if (documentsResponse) {
      console.log(
        "📄 [Debug] Dedicated Documents Response:",
        documentsResponse,
      );
      console.log("📑 [Debug] Extracted Documents Array:", documents);
    }
  }, [documentsResponse, documents]);

  const { data: trucksData } = useTrucksQuery(
    { per_page: 100 },
    assignModalOpen,
  );
  const { data: driversData } = useDrivers({ per_page: 100 }, assignModalOpen);
  const { data: payments, isLoading: isPaymentsLoading } = useShipPayments(
    id || "0",
  );
  const createPaymentOrder = useCreatePaymentOrder(id || "0");
  const assignTruck = useAssignTruck(id || "0");
  const assignDriver = useAssignDriver(id || "0");
  const { generateReceipt, isGenerating: isGeneratingReceipt } =
    useReceiptGeneration();

  const paymentsList = useMemo(() => {
    if (!payments) return [];
    if (Array.isArray(payments)) return payments as PaymentResponse[];
    const p = payments as Record<string, unknown>;
    return (
      (p.items as PaymentResponse[]) ||
      (p.result as PaymentResponse[]) ||
      (p.data as PaymentResponse[]) ||
      []
    );
  }, [payments]);

  const paidPayment = paymentsList.find((p: PaymentResponse) => p.paid);
  const { data: shipperInfoResponse, isLoading: isShipperLoading } =
    useShipperInfo({
      ship_id: id,
      payment_id: paidPayment?.id || null,
      enabled: !!paidPayment,
    });
  const shipperInfo = shipperInfoResponse?.result;

  useEffect(() => {
    if (shipperInfo) {
      console.log("👤 [Debug] Shipper Info:", shipperInfo);
    }
  }, [shipperInfo]);

  useEffect(() => {
    if (!id) router.replace("/ships");
  }, [id, router]);
  // const [showTracking, setShowTracking] = useState(false);
  // Navigate to payment page when URL is received
  useEffect(() => {
    const telebirrPaymentUrl = createPaymentOrder.data?.result?.payment_url;
    if (telebirrPaymentUrl && createPaymentOrder.isSuccess) {
      // Close the modal
      setPaymentModalOpen(false);
      const encodedUrl = encodeURIComponent(telebirrPaymentUrl);

      const API_URL = process.env.NEXT_PUBLIC_API_URL;
      const baseUrl = API_URL?.replace(/\/api\/v1\/?$/, "/");
      const paymentUrl = `${baseUrl}pay/index.html?url=${encodedUrl}`;

      if (Capacitor.isNativePlatform()) {
        // On mobile, use Capacitor Browser to open in-app browser overlay
        // Uses SFSafariViewController (iOS) / Chrome Custom Tabs (Android)
        // This provides a browser context that Telebirr accepts while staying "in-app"
        Browser.open({
          url: paymentUrl,
          presentationStyle: "popover", // Shows as overlay, feels more "in-app"
          toolbarColor: "#4ba94d", // Match app's brand color
        }).catch(() => {
          // Fallback to window.open
          window.open(paymentUrl, "_blank");
        });

        // Listen for browser close event to refresh payment status
        // (once the commission is paid the ship moves to "allocated")
        let listenerHandle: { remove: () => void } | null = null;
        void Browser.addListener("browserFinished", () => {
          listenerHandle?.remove();
          queryClient.invalidateQueries({ queryKey: shipKeys.payments(id) });
          queryClient.invalidateQueries({ queryKey: shipKeys.detail(id) });
          queryClient.invalidateQueries({ queryKey: shipKeys.lists() });
        }).then((handle) => {
          listenerHandle = handle;
        });
      } else {
        // On web, redirect to the payment page
        window.location.href = paymentUrl;
      }
    }
  }, [createPaymentOrder.data, createPaymentOrder.isSuccess, router, queryClient, id]);

  if (!id) return <DetailSkeleton />;

  const trucks = Array.isArray(trucksData)
    ? trucksData
    : (trucksData as unknown as { items: Truck[] })?.items || [];
  const drivers = Array.isArray(driversData)
    ? driversData
    : (driversData as unknown as { items: Driver[] })?.items || [];
  const error = shipError ? (shipError as Error).message : null;
  const unpaidPayment = paymentsList.find((p: PaymentResponse) => !p.paid);
  const hasUnpaidPayment = !!unpaidPayment;

  const handlePayNow = () => {
    if (!unpaidPayment) {
      toast.error(t("shipments:details.errors.no_unpaid"));
      return;
    }
    setPaymentModalOpen(true);
    createPaymentOrder.mutate({
      payment_id: unpaidPayment.id,
      ship_id: Number(id),
      title: t("shipments:details.payment.title"),
    });
  };

  const handleDownloadInvoice = async () => {
    try {
      setIsDownloadingInvoice(true);
      toast.loading(t("shipments:details.errors.loading_invoice"));
      console.log("📄 [Invoice] Starting for ship:", id);

      const blob = await shipApi.getInvoice(id);
      const fileName = `invoice-ship-${id}.pdf`;

      // Check if we're on a native platform (Android/iOS)
      if (Capacitor.isNativePlatform()) {
        console.log("📄 [Invoice] Native platform detected, using Filesystem");

        // Convert blob to base64
        const reader = new FileReader();
        const base64Data = await new Promise<string>((resolve, reject) => {
          reader.onloadend = () => {
            const result = reader.result as string;
            // Remove the data URL prefix to get just the base64 data
            const base64 = result.split(",")[1];
            resolve(base64);
          };
          reader.onerror = () => reject(new Error("Failed to read file"));
          reader.readAsDataURL(blob);
        });

        console.log("📄 [Invoice] Converted to base64, saving file...");

        // Save file to device cache
        const savedFile = await Filesystem.writeFile({
          path: fileName,
          data: base64Data,
          directory: Directory.Cache,
        });

        console.log("📄 [Invoice] File saved:", savedFile.uri);
        toast.dismiss();

        // Open the file directly with the device's PDF viewer
        await FileOpener.open({
          filePath: savedFile.uri,
          contentType: "application/pdf",
        });

        console.log("📄 [Invoice] Opened with PDF viewer");
        toast.success(t("shipments:details.errors.invoice_opened"));
      } else {
        console.log("📄 [Invoice] Web platform, using download link");
        // Web fallback - use traditional download approach
        const url = window.URL.createObjectURL(blob);
        const link = document.createElement("a");
        link.href = url;
        link.download = fileName;
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        window.URL.revokeObjectURL(url);
        toast.dismiss();
        toast.success(t("shipments:details.errors.invoice_downloaded"));
      }
    } catch (err) {
      console.error("📄 [Invoice] Error:", err);
      toast.dismiss();
      toast.error(
        err instanceof Error
          ? err.message
          : t("shipments:details.errors.failed_download"),
      );
    } finally {
      setIsDownloadingInvoice(false);
    }
  };

  const handleViewShipItemContainers = (containers: Container[]) => {
    setModalContainers(containers);
    setShowContainersModal(true);
  };

  const handleAssignClick = (shipItem: ShipItem) => {
    setSelectedShipItem(shipItem);
    setAssignModalOpen(true);
  };

  const scrollToPayment = () => {
    paymentCardRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  const handleAssign = async (
    shipItemId: number,
    truckId: number | null,
    driverId: number | null,
  ): Promise<AssignResult> => {
    const result: AssignResult = {};
    if (!selectedShipItem) return result;

    // Get current IDs for comparison
    const currentTruckId =
      selectedShipItem.truck_id ||
      selectedShipItem.assigned_truck_id ||
      selectedShipItem.assigned_truck?.id ||
      selectedShipItem.truck?.id;
    const currentDriverId =
      selectedShipItem.driver_id ||
      selectedShipItem.assigned_driver_id ||
      selectedShipItem.assigned_driver?.id ||
      selectedShipItem.driver?.id;

    // Only trigger truck assignment if changed. Errors (e.g. TRUCK_NOT_COMPLIANT) are
    // returned to the modal, which lists the expired / missing compliance items.
    if (truckId && Number(truckId) !== Number(currentTruckId)) {
      try {
        await assignTruck.mutateAsync({ shipItemId, data: { truck_id: truckId } });
      } catch (err) {
        result.truckError = err;
      }
    }

    // Only trigger driver assignment if changed
    if (driverId && Number(driverId) !== Number(currentDriverId)) {
      try {
        await assignDriver.mutateAsync({ shipItemId, data: { driver_id: driverId } });
      } catch (err) {
        result.driverError = err;
      }
    }
    return result;
  };

  if (error) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[300px] gap-4 p-6">
        <div className="p-4 rounded-full bg-red-500/10">
          <AlertCircle className="h-8 w-8 text-red-500" />
        </div>
        <p className="text-sm text-muted-foreground text-center">{error}</p>
        <Link href="/ships">
          <Button variant="outline" size="sm">
            {t("shipments:details.buttons.go_to_ships")}
          </Button>
        </Link>
      </div>
    );
  }

  const shipItems = ship?.ship_items || [];

  // Get driver and truck from first ship item that has them
  const firstShipItemWithDriver = shipItems.find(
    (item) => item.assigned_driver || item.driver,
  );
  const firstShipItemWithTruck = shipItems.find(
    (item) => item.assigned_truck || item.truck,
  );
  const driver =
    firstShipItemWithDriver?.assigned_driver || firstShipItemWithDriver?.driver;
  const truck =
    firstShipItemWithTruck?.assigned_truck || firstShipItemWithTruck?.truck;

  // Format invoice ID
  const invoiceId = unpaidPayment
    ? `#INV-${new Date().getFullYear()}-${String(unpaidPayment.id).padStart(
        3,
        "0",
      )}`
    : paidPayment
    ? `#INV-${new Date().getFullYear()}-${String(paidPayment.id).padStart(
        3,
        "0",
      )}`
    : null;

  return (
    <div className="flex flex-col h-full animate-in fade-in duration-300">
      {/* Header */}
      <div className="sticky top-0 z-10 bg-background/95 backdrop-blur-sm border-b border-border/50 py-3">
        <div className="space-y-2">
          <CompactBreadcrumb
            parentLabel={t("common:navigation.shipments")}
            parentHref="/ships"
            currentLabel={
              isShipLoading
                ? t("shipments:details.loading")
                : t("shipments:details.ship_id_label", { id: ship?.id })
            }
          />
          <div className="flex items-center justify-between">
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-lg font-bold">
                  {isShipLoading ? (
                    <Skeleton className="h-6 w-24" />
                  ) : (
                    t("shipments:details.ship_id_label", { id: ship?.id })
                  )}
                </h1>
                {!isShipLoading && ship && <ShipStatusBadge status={ship.status} />}
              </div>
            </div>
            {!isShipLoading && ship && !showTracking && (
              <Button
                size="sm"
                className="bg-emerald-600 hover:bg-emerald-700 text-white"
                onClick={() => setShowTracking(true)}
              >
                <Navigation2 className="h-4 w-4 mr-1.5" />
                {t("shipments:details.track_shipment")}
              </Button>
            )}
          </div>
        </div>
      </div>

      {/* Content */}
      <div className="flex-1 overflow-y-auto">
        <div className="space-y-4 sm:space-y-6">
          {showTracking && id ? (
            <ShipTrackingView
              shipId={id}
              onBack={() => setShowTracking(false)}
            />
          ) : isShipLoading ? (
            <DetailSkeleton />
          ) : (
            <>
              {/* Next step: pay the commission to allocate the shipment */}
              {ship && isAwaitingCommission(ship.status) && hasUnpaidPayment && (
                <Alert className="border-amber-500/30 bg-amber-500/5">
                  <Wallet className="h-4 w-4 text-amber-600" />
                  <AlertDescription className="text-xs">
                    {t("shipments:details.next_step.pay_commission")}
                  </AlertDescription>
                </Alert>
              )}

              {/* Payment Card */}
              <div ref={paymentCardRef} className="scroll-mt-24">
              <Card className="border border-border bg-card">
                <CardContent className="p-4">
                  <div className="flex flex-col sm:flex-row items-start justify-between gap-4">
                    {/* Left: Icon + Label + Amount */}
                    <div className="flex items-start gap-3 w-full sm:flex-1 min-w-0">
                      <div className="p-2 rounded-lg bg-green-500/10 border border-green-500/20 shrink-0">
                        <Wallet className="h-5 w-5 text-green-600" />
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-2">
                          {t("shipments:details.payment.title")}
                        </p>
                        {isPaymentsLoading ? (
                          <Skeleton className="h-9 w-32" />
                        ) : unpaidPayment || paidPayment ? (
                          <div className="space-y-1">
                            {(() => {
                              const activePayment =
                                unpaidPayment || paidPayment;
                              const grandTotal = parseFloat(
                                activePayment?.total_str || "0",
                              );
                              const vat = parseFloat(
                                activePayment?.vat_str || "0",
                              );
                              const subtotal = grandTotal - vat;
                              return (
                                <>
                                  <div className="flex items-baseline gap-1.5 flex-wrap">
                                    <span className="text-2xl sm:text-3xl font-bold text-foreground tracking-tight">
                                      {grandTotal.toLocaleString(undefined, {
                                        minimumFractionDigits: 2,
                                        maximumFractionDigits: 2,
                                      })}
                                    </span>
                                    <span className="text-sm font-semibold text-muted-foreground">
                                      ETB
                                    </span>
                                  </div>
                                  <div className="flex flex-col gap-0.5">
                                    <p className="text-[10px] text-muted-foreground flex items-center gap-1.5">
                                      <span className="w-1.5 h-1.5 rounded-full bg-muted-foreground/30" />
                                      {t("shipments:details.payment.fees")}:{" "}
                                      {subtotal.toLocaleString(undefined, {
                                        minimumFractionDigits: 2,
                                        maximumFractionDigits: 2,
                                      })}{" "}
                                      ETB
                                    </p>
                                    <p className="text-[10px] text-muted-foreground flex items-center gap-1.5">
                                      <span className="w-1.5 h-1.5 rounded-full bg-green-500/30" />
                                      {t("shipments:details.payment.vat")}:{" "}
                                      {vat.toLocaleString(undefined, {
                                        minimumFractionDigits: 2,
                                        maximumFractionDigits: 2,
                                      })}{" "}
                                      ETB
                                    </p>
                                  </div>
                                </>
                              );
                            })()}
                          </div>
                        ) : null}
                      </div>
                    </div>

                    {/* Middle & Right Container for Mobile */}
                    <div className="flex flex-row sm:flex-row items-center justify-between w-full sm:w-auto sm:gap-4 flex-wrap">
                      {/* Status Badge + Invoice ID */}
                      {(hasUnpaidPayment || paidPayment) && invoiceId && (
                        <div className="flex flex-col items-start sm:items-end gap-2 shrink-0">
                          <span
                            className={cn(
                              "text-xs font-semibold px-2.5 py-1 rounded-md",
                              hasUnpaidPayment
                                ? "bg-amber-500 text-white"
                                : "bg-green-600 text-white",
                            )}
                          >
                            {hasUnpaidPayment
                              ? t("shipments:details.payment.pending")
                              : t("shipments:details.payment.paid")}
                          </span>
                          <div className="text-left sm:text-right">
                            <p className="text-xs text-muted-foreground">
                              {t("shipments:details.payment.invoice_id")}
                            </p>
                            <p className="text-sm font-semibold text-foreground">
                              {invoiceId}
                            </p>
                          </div>
                        </div>
                      )}

                      {/* Action Buttons */}
                      <div className="flex items-center gap-2 shrink-0">
                        {/* Invoice Button - Show if priced or later, independent of payments data */}
                        {!isShipLoading &&
                          ship &&
                          hasUnpaidPayment &&
                          [
                            "priced",
                            "accepted_by_shipper",
                            "allocated",
                            "ready_for_pickup",
                            "in_transit",
                            "delivered",
                            "completed",
                          ].includes(ship.status.toLowerCase()) && (
                            <Button
                              variant="outline"
                              size="sm"
                              className="hover:bg-primary/5 hover:text-primary transition-colors"
                              onClick={handleDownloadInvoice}
                              disabled={isDownloadingInvoice}
                            >
                              {isDownloadingInvoice ? (
                                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                              ) : (
                                <Download className="h-3.5 w-3.5" />
                              )}
                              <span className="ml-1.5 gap-1.5 flex items-center">
                                {t("shipments:details.payment.invoice")}
                              </span>
                            </Button>
                          )}

                        {isPaymentsLoading ? (
                          <div className="flex gap-2">
                            <Skeleton className="h-8 w-24 border border-border" />
                            <Skeleton className="h-8 w-20 border border-border" />
                          </div>
                        ) : (
                          <>
                            {/* Payment Actions for Unpaid */}
                            {hasUnpaidPayment && (
                              <>
                                <Button
                                  variant="outline"
                                  size="sm"
                                  className={cn(
                                    "hover:bg-primary/5 hover:text-primary transition-colors",
                                    unpaidPayment.confirmation_method ===
                                      "manual" && "opacity-70",
                                  )}
                                  onClick={() =>
                                    setManualConfirmModalOpen(true)
                                  }
                                  disabled={
                                    unpaidPayment.confirmation_method ===
                                    "manual"
                                  }
                                >
                                  {unpaidPayment.confirmation_method ===
                                  "manual" ? (
                                    <>
                                      <CheckCircle className="h-3.5 w-3.5 mr-1.5 text-green-600" />
                                      {t("shipments:details.payment.submitted")}
                                    </>
                                  ) : (
                                    t("shipments:details.payment.confirm")
                                  )}
                                </Button>
                                <Button
                                  size="sm"
                                  className="bg-green-600 hover:bg-green-700 text-white"
                                  onClick={handlePayNow}
                                  disabled={createPaymentOrder.isPending}
                                >
                                  {t("shipments:details.payment.pay_now")}
                                </Button>
                              </>
                            )}

                            {/* Receipt for Paid */}
                            {!hasUnpaidPayment && paidPayment && (
                              <Button
                                size="sm"
                                className="bg-primary hover:bg-primary/90 text-white"
                                onClick={() => generateReceipt(paidPayment)}
                                disabled={isGeneratingReceipt}
                              >
                                {isGeneratingReceipt ? (
                                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                                ) : (
                                  <FileText className="h-3.5 w-3.5" />
                                )}
                                <span className="ml-1.5">Receipt</span>
                              </Button>
                            )}
                          </>
                        )}
                      </div>
                    </div>
                  </div>
                </CardContent>
              </Card>
              </div>

              {/* Route, Pickup & Delivery */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                {/* Route Card */}
                <Card className="border border-border bg-card">
                  <CardContent className="p-3">
                    <div className="flex items-center gap-2 mb-3">
                      <div className="p-1.5 rounded-md bg-purple-500/10 border border-purple-500/20">
                        <MapPin className="h-3.5 w-3.5 text-purple-600" />
                      </div>
                      <span className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                        {t("shipments:details.route.title")}
                      </span>
                    </div>
                    {!isShipLoading && ship && (
                      <div className="space-y-2">
                        {/* FROM */}
                        <div>
                          <p className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground mb-1">
                            {t("shipments:details.route.from")}
                          </p>
                          <p className="text-sm font-bold text-foreground capitalize leading-tight">
                            {ship.origin?.replace(/_/g, " ") || "—"}
                          </p>
                          {ship.pickup_facility?.name && (
                            <p className="text-xs text-muted-foreground mt-0.5">
                              {ship.pickup_facility.name}
                            </p>
                          )}
                        </div>
                        {/* Arrow */}
                        <div className="flex items-center justify-center py-1">
                          <div className="p-1 rounded-full bg-muted/50">
                            <ArrowRight className="h-3.5 w-3.5 text-muted-foreground/60" />
                          </div>
                        </div>
                        {/* TO */}
                        <div>
                          <p className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground mb-1">
                            {t("shipments:details.route.to")}
                          </p>
                          <p className="text-sm font-bold text-foreground capitalize leading-tight">
                            {ship.destination?.replace(/_/g, " ") || "—"}
                          </p>
                          {ship.delivery_facility?.name && (
                            <p className="text-xs text-muted-foreground mt-0.5">
                              {ship.delivery_facility.name}
                            </p>
                          )}
                        </div>
                      </div>
                    )}
                  </CardContent>
                </Card>

                {/* Pickup Card */}
                <Card className="border border-border bg-card">
                  <CardContent className="p-3">
                    <div className="flex items-center gap-2 mb-3">
                      <div className="p-1.5 rounded-md bg-blue-500/10 border border-blue-500/20">
                        <Calendar className="h-3.5 w-3.5 text-blue-600" />
                      </div>
                      <span className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                        {t("shipments:details.pickup.title")}
                      </span>
                    </div>
                    {ship?.pickup_date && (
                      <div className="space-y-1.5">
                        <p className="text-lg font-bold text-foreground">
                          {format(new Date(ship.pickup_date), "MMM d, yyyy")}
                        </p>
                        {firstShipItemWithDriver?.pickup_scheduled_time && (
                          <p className="text-xs text-muted-foreground">
                            {format(
                              new Date(
                                firstShipItemWithDriver.pickup_scheduled_time,
                              ),
                              "hh:mm a",
                            )}
                          </p>
                        )}
                        {driver && (
                          <div className="pt-2 mt-2">
                            <div className="inline-flex flex-col gap-0.5 px-2.5 py-1.5 rounded-md bg-blue-500/10 border border-blue-500/20">
                              <p className="text-[10px] font-semibold uppercase tracking-wider text-blue-600">
                                {t("shipments:details.pickup.driver")}
                              </p>
                              <p className="text-sm font-bold text-blue-700">
                                {driver.first_name} {driver.last_name}
                              </p>
                            </div>
                          </div>
                        )}
                      </div>
                    )}
                  </CardContent>
                </Card>

                {/* Delivery Card */}
                <Card className="border border-border bg-card">
                  <CardContent className="p-3">
                    <div className="flex items-center gap-2 mb-3">
                      <div className="p-1.5 rounded-md bg-emerald-500/10 border border-emerald-500/20">
                        <CheckCircle className="h-3.5 w-3.5 text-emerald-600" />
                      </div>
                      <span className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                        {t("shipments:details.delivery.title")}
                      </span>
                    </div>
                    {ship?.delivery_date && (
                      <div className="space-y-1.5">
                        <p className="text-lg font-bold text-foreground">
                          {format(new Date(ship.delivery_date), "MMM d, yyyy")}
                        </p>
                        {firstShipItemWithTruck?.delivery_scheduled_time && (
                          <p className="text-xs text-muted-foreground">
                            {format(
                              new Date(
                                firstShipItemWithTruck.delivery_scheduled_time,
                              ),
                              "h:mm a",
                            )}
                          </p>
                        )}
                        {truck && (
                          <div className="pt-2 mt-2">
                            <div className="inline-flex flex-col gap-0.5 px-2.5 py-1.5 rounded-md bg-emerald-500/10 border border-emerald-500/20">
                              <p className="text-[10px] font-semibold uppercase tracking-wider text-emerald-600">
                                {t("shipments:details.delivery.truck_id")}
                              </p>
                              <p className="text-sm font-bold text-emerald-700">
                                {truck.plate_number}
                              </p>
                            </div>
                          </div>
                        )}
                      </div>
                    )}
                  </CardContent>
                </Card>
              </div>

              {/* Shipment Details Card */}
              <Card className="border border-border bg-card">
                <CardHeader className="pb-2">
                  <CardTitle className="flex items-center gap-3 text-sm font-semibold uppercase tracking-wider text-muted-foreground">
                    <div className="p-2 rounded-lg bg-orange-500/10 text-orange-600">
                      <FileText className="h-4 w-4" />
                    </div>
                    {t("shipments:details.shipment_info.title")}
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-5 pt-2">
                  <div className="grid grid-cols-1 gap-3">
                    {/* Bill of Lading */}
                    {(ship?.shipment_details?.bill_of_lading_number ||
                      documents.some(
                        (d) => d.document_type === "BILL_OF_LADING",
                      )) && (
                      <div className="p-3 rounded-lg bg-card border border-border hover:border-orange-500/30 transition-colors">
                        <div className="flex justify-between items-start">
                          <div>
                            <p className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground/60 mb-1">
                              Bill of Lading
                            </p>
                            <p className="font-mono text-sm font-bold text-foreground">
                              {ship?.shipment_details?.bill_of_lading_number ||
                                "Document Only"}
                            </p>
                          </div>
                          {documents.find(
                            (d) =>
                              d.document_type === "BILL_OF_LADING" &&
                              d.presigned_url,
                          ) && (
                            <a
                              href={
                                documents.find(
                                  (d) => d.document_type === "BILL_OF_LADING",
                                )?.presigned_url || "#"
                              }
                              target="_blank"
                              rel="noopener noreferrer"
                              className="p-1.5 rounded-lg bg-orange-500/10 text-orange-600 hover:bg-orange-500/20 transition-colors"
                              title="View Bill of Lading"
                            >
                              <Eye className="h-4 w-4" />
                            </a>
                          )}
                        </div>
                      </div>
                    )}

                    {/* Packing List */}
                    {documents.some(
                      (d) => d.document_type === "PACKING_LIST",
                    ) && (
                      <div className="p-3 rounded-lg bg-card border border-border hover:border-orange-500/30 transition-colors">
                        <div className="flex justify-between items-start">
                          <div>
                            <p className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground/60 mb-1">
                              Packing List
                            </p>
                            <p className="font-mono text-sm font-bold text-foreground">
                              Available
                            </p>
                          </div>
                          {documents.find(
                            (d) =>
                              d.document_type === "PACKING_LIST" &&
                              d.presigned_url,
                          ) && (
                            <a
                              href={
                                documents.find(
                                  (d) => d.document_type === "PACKING_LIST",
                                )?.presigned_url || "#"
                              }
                              target="_blank"
                              rel="noopener noreferrer"
                              className="p-1.5 rounded-lg bg-orange-500/10 text-orange-600 hover:bg-orange-500/20 transition-colors"
                              title="View Packing List"
                            >
                              <Eye className="h-4 w-4" />
                            </a>
                          )}
                        </div>
                      </div>
                    )}

                    {/* Pickup Number */}
                    {ship?.shipment_details?.pickup_number && (
                      <div className="p-3 rounded-lg bg-card border border-border hover:border-orange-500/30 transition-colors">
                        <p className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground/60 mb-1">
                          {t("shipments:details.shipment_info.pickup_number")}
                        </p>
                        <p className="font-mono text-sm font-bold text-foreground">
                          {ship.shipment_details.pickup_number}
                        </p>
                      </div>
                    )}

                    {/* Delivery Number */}
                    {ship?.shipment_details?.delivery_number && (
                      <div className="p-3 rounded-lg bg-card border border-border hover:border-orange-500/30 transition-colors">
                        <p className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground/60 mb-1">
                          {t("shipments:details.shipment_info.delivery_number")}
                        </p>
                        <p className="font-mono text-sm font-bold text-foreground">
                          {ship.shipment_details.delivery_number}
                        </p>
                      </div>
                    )}
                  </div>
                </CardContent>
              </Card>

              {/* Shipper Details Card - Only show if paid */}
              {(shipperInfo || isShipperLoading) && (
                <Card className="border border-border bg-card">
                  <CardHeader className="pb-2">
                    <CardTitle className="flex items-center gap-3 text-sm font-semibold uppercase tracking-wider text-muted-foreground">
                      <div className="p-2 rounded-lg bg-blue-500/10 text-blue-600">
                        <User className="h-4 w-4" />
                      </div>
                      {t("shipments:details.shipper_details.title")}
                    </CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-4 pt-2">
                    {isShipperLoading ? (
                      <div className="space-y-3">
                        <Skeleton className="h-4 w-24" />
                        <Skeleton className="h-6 w-full" />
                        <Skeleton className="h-4 w-full" />
                      </div>
                    ) : shipperInfo ? (
                      <>
                        <div className="space-y-1">
                          <p className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground/60">
                            {t("shipments:details.shipper_details.name")}
                          </p>
                          <p className="font-bold text-foreground text-lg">
                            {shipperInfo.name}
                          </p>
                        </div>
                        <div className="space-y-3 pt-2">
                          <div className="flex items-center gap-2">
                            <div className="p-1.5 rounded-md bg-blue-500/10 text-blue-600">
                              <FileText className="h-3 w-3" />
                            </div>
                            <div>
                              <p className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground/60">
                                {t("shipments:details.shipper_details.email")}
                              </p>
                              <p className="text-sm font-medium">
                                {shipperInfo.email}
                              </p>
                            </div>
                          </div>
                          <div className="flex items-center gap-2">
                            <div className="p-1.5 rounded-md bg-blue-500/10 text-blue-600">
                              <User className="h-3 w-3" />
                            </div>
                            <div>
                              <p className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground/60">
                                {t("shipments:details.shipper_details.phone")}
                              </p>
                              <p className="text-sm font-medium">
                                {shipperInfo.phone}
                              </p>
                            </div>
                          </div>
                        </div>
                      </>
                    ) : (
                      <div className="text-sm text-muted-foreground">
                        {t("shipments:details.shipper_details.no_details")}
                      </div>
                    )}
                  </CardContent>
                </Card>
              )}

              {/* Trips (ship items): assign -> picked up -> documents -> delivered */}
              {shipItems.length > 0 && (
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <div className="p-2 rounded-xl bg-purple-500/10 text-purple-500">
                        <Package className="h-4 w-4" />
                      </div>
                      <div>
                        <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                          {t("trips:trip.section_title")}
                        </span>
                        <p className="text-[11px] text-muted-foreground">
                          {t("trips:trip.section_subtitle")}
                        </p>
                      </div>
                    </div>
                    <span className="text-xs font-bold text-foreground bg-muted px-2 py-1 rounded-full">
                      {shipItems.length}
                    </span>
                  </div>
                  <div className="grid gap-3 lg:grid-cols-2">
                    {shipItems.map((item) => (
                      <ShipItemTripCard
                        key={item.id}
                        shipId={id}
                        shipStatus={ship?.status}
                        item={item}
                        onAssignClick={handleAssignClick}
                        onViewContainers={handleViewShipItemContainers}
                        onPayCommission={hasUnpaidPayment ? scrollToPayment : undefined}
                      />
                    ))}
                  </div>
                </div>
              )}

              {/* Milestones + ETA (after pickup / while active) */}
              {ship && hasTrackingHistory(ship.status) && (
                <ShipmentMilestonesCard shipId={id} shipStatus={ship.status} />
              )}

              {/* Read-only extras: customs status and my documents */}
              {ship && (
                <div className="grid gap-3 lg:grid-cols-2">
                  <CustomsDeclarationsCard shipId={id} />
                  <ShipDocumentsVaultCard shipId={id} />
                </div>
              )}
            </>
          )}
        </div>
      </div>

      {/* Modals */}
      <ContainersModal
        containers={modalContainers}
        open={showContainersModal}
        onOpenChange={setShowContainersModal}
      />

      <AssignModal
        open={assignModalOpen}
        onOpenChange={setAssignModalOpen}
        shipItem={selectedShipItem}
        trucks={trucks}
        drivers={drivers}
        onAssign={handleAssign}
        isAssigning={assignTruck.isPending || assignDriver.isPending}
        allShipItems={shipItems}
      />

      {unpaidPayment && (
        <ManualConfirmationModal
          open={manualConfirmModalOpen}
          onOpenChange={setManualConfirmModalOpen}
          paymentId={unpaidPayment.id}
          shipId={Number(id)}
          amountDue={unpaidPayment.total_str ?? unpaidPayment.total}
        />
      )}

      <Dialog open={paymentModalOpen} onOpenChange={setPaymentModalOpen}>
        <DialogContent className="max-w-sm rounded-2xl">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <CreditCard className="h-5 w-5 text-primary" />
              Payment
            </DialogTitle>
            <DialogDescription>
              {t("shipments:details.payment.gateway_description")}
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            {createPaymentOrder.isPending && (
              <div className="flex flex-col items-center py-8 gap-3">
                <Loader2 className="h-8 w-8 animate-spin text-primary" />
                <p className="text-sm text-muted-foreground">
                  Preparing payment gateway...
                </p>
              </div>
            )}
            {createPaymentOrder.isError && (
              <>
                <Alert variant="destructive">
                  <AlertCircle className="h-4 w-4" />
                  <AlertDescription>
                    {createPaymentOrder.error?.message ??
                      t("shipments:details.errors.generic")}
                  </AlertDescription>
                </Alert>
                <DialogFooter>
                  <Button
                    variant="outline"
                    onClick={() => setPaymentModalOpen(false)}
                  >
                    {t("common:buttons.cancel")}
                  </Button>
                </DialogFooter>
              </>
            )}
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}

export default function ShipDetailsClient() {
  return (
    <Suspense fallback={<DetailSkeleton />}>
      <ShipDetailsContent />
    </Suspense>
  );
}
