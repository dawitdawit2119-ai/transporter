"use client";

import { Suspense } from "react";
import { Skeleton } from "@/components/ui/skeleton";
import { FinanceView } from "@/app/modules/finance/ui/views/finance-view";

// useSearchParams needs a Suspense boundary under `output: "export"`.
export default function FinancePage() {
  return (
    <Suspense fallback={<Skeleton className="h-64 w-full rounded-xl" />}>
      <FinanceView />
    </Suspense>
  );
}
