"use client";

import Shell from "@/components/layout/Shell";
import { useAuth } from "@/components/providers/AuthProvider";
import { isPreApprovalPath } from "@/lib/api-client";
import { useOrganizationOnboarding } from "@/app/modules/onboarding/server/hooks/use-onboarding";
import { usePathname, useRouter } from "next/navigation";
import { useEffect } from "react";

export default function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const { isAuthenticated, isLoading } = useAuth();
  const { approved } = useOrganizationOnboarding();
  const router = useRouter();
  const pathname = usePathname();

  useEffect(() => {
    if (!isLoading && !isAuthenticated) {
      router.replace("/sign-in");
    }
  }, [isAuthenticated, isLoading, router]);

  // Business pages answer 403 ORGANIZATION_PENDING_APPROVAL until CS approves
  // the organization: keep unapproved users on onboarding / documents pages.
  useEffect(() => {
    if (!isLoading && isAuthenticated && !approved && !isPreApprovalPath(pathname)) {
      router.replace("/onboarding");
    }
  }, [approved, isAuthenticated, isLoading, pathname, router]);

  if (isLoading) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-brand-primary"></div>
      </div>
    );
  }

  if (!isAuthenticated) {
    return null;
  }

  return <Shell>{children}</Shell>;
}
