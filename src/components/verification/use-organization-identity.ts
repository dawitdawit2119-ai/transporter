"use client";

import { useAuth } from "@/components/providers/AuthProvider";
import { useOnboardingMe } from "@/app/modules/onboarding/server/hooks/use-onboarding";

/**
 * What we already know about the organization / signed-in user, used to
 * pre-fill declared fields (organization name, TIN, licence number, user name).
 */
export function useOrganizationIdentity() {
  const { user } = useAuth();
  const { data } = useOnboardingMe();
  return {
    organizationName: data?.organization?.name?.trim() || "",
    tin: data?.tin?.trim() || "",
    tradeLicenceNumber: data?.trade_licence_number?.trim() || "",
    userName: user?.name?.includes("@") ? "" : user?.name?.trim() || "",
  };
}
