"use client";

import { Suspense } from "react";
import { Skeleton } from "@/components/ui/skeleton";
import { IncidentDetailView } from "@/app/modules/claims/ui/views/incident-detail-view";

/** Incident detail: /claims/incident?id=123 (query param keeps the static export working). */
export default function IncidentDetailPage() {
  return (
    <Suspense fallback={<Skeleton className="h-64 w-full rounded-xl" />}>
      <IncidentDetailView />
    </Suspense>
  );
}
