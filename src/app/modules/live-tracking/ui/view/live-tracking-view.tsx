"use client";

import { useEffect, useState } from "react";
import dynamic from "next/dynamic";
import { useTranslation } from "react-i18next";
import { Loader2 } from "lucide-react";
import { mockTrucks } from "../../mock/trucks.mock";
import { Truck } from "../../server/types/truck";
import { TruckAlertsPanel } from "@/app/modules/shipments/ui/components/truck-alerts-panel";

// Leaflet touches `window`, so the map is client-only
const LiveTrackingMap = dynamic(
  () => import("../components/live-tracking-map").then((mod) => mod.LiveTrackingMap),
  {
    ssr: false,
    loading: () => (
      <div className="h-full w-full flex items-center justify-center bg-muted/20 animate-pulse">
        <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
      </div>
    ),
  },
);

export function LiveTrackingView() {
  const { t } = useTranslation(["trips"]);
  const [trucks, setTrucks] = useState<Truck[]>(mockTrucks);

  // Simulate live movement (the fleet-wide live feed is not wired yet; per-shipment
  // tracking with real GPS lives on the shipment's "Track shipment" view)
  useEffect(() => {
    const interval = setInterval(() => {
      setTrucks((prev) =>
        prev.map((truck) =>
          truck.status === "moving"
            ? {
                ...truck,
                lat: truck.lat + Math.random() * 0.0002,
                lng: truck.lng + Math.random() * 0.0002,
                heading: (truck.heading + 10) % 360,
              }
            : truck,
        ),
      );
    }, 2000);

    return () => clearInterval(interval);
  }, []);

  return (
    <div className="w-full space-y-4 pb-6">
      {/* Header */}
      <div>
        <h1 className="text-xl font-semibold">{t("trips:tracking.page_title")}</h1>
        <p className="text-sm text-muted-foreground">{t("trips:tracking.page_subtitle")}</p>
      </div>

      <div className="grid gap-4 lg:grid-cols-3 items-start">
        {/* Map */}
        <div className="lg:col-span-2 space-y-1">
          <div className="h-[45vh] lg:h-[calc(100vh-200px)] w-full rounded-lg border overflow-hidden">
            <LiveTrackingMap trucks={trucks} />
          </div>
          <p className="text-[11px] text-muted-foreground">{t("trips:tracking.demo_data")}</p>
        </div>

        {/* Alerts (route deviation, unusual / night stop, late, GPS offline) */}
        <TruckAlertsPanel />
      </div>
    </div>
  );
}
