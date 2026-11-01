"use client";

import { Suspense } from "react";
import { Skeleton } from "@/components/ui/skeleton";
import { ClaimsView } from "@/app/modules/claims/ui/views/claims-view";

export default function ClaimsPage() {
  return (
    <Suspense fallback={<Skeleton className="h-64 w-full rounded-xl" />}>
      <ClaimsView />
    </Suspense>
  );
}
