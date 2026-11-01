"use client";

import { Suspense } from "react";
import { Skeleton } from "@/components/ui/skeleton";
import { ClaimDetailView } from "@/app/modules/claims/ui/views/claim-detail-view";

/** Claim detail: /claims/claim?id=123 (query param keeps the static export working). */
export default function ClaimDetailPage() {
  return (
    <Suspense fallback={<Skeleton className="h-64 w-full rounded-xl" />}>
      <ClaimDetailView />
    </Suspense>
  );
}
