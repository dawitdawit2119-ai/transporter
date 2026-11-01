import { useEffect } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useAuth } from "@/components/providers/AuthProvider";
import { onboardingApi } from "../api/onboarding.api";
import type {
  OnboardingStatus,
  TeamInvitePayload,
} from "../types/onboarding.types";

export const onboardingKeys = {
  me: ["onboarding", "me"] as const,
  invitations: ["onboarding", "team", "invitations"] as const,
};

/** GET /onboarding/me; keeps the AuthProvider's approval flag in sync. */
export function useOnboardingMe(options: { enabled?: boolean } = {}) {
  const { isAuthenticated, setOnboardingState } = useAuth();
  const query = useQuery({
    queryKey: onboardingKeys.me,
    queryFn: onboardingApi.getMe,
    enabled: isAuthenticated && (options.enabled ?? true),
    staleTime: 30_000,
    retry: 1,
  });

  const status = query.data?.status;
  useEffect(() => {
    if (status) setOnboardingState(status, status === "approved");
  }, [status, setOnboardingState]);

  return query;
}

/**
 * Effective onboarding state for the dashboard: GET /onboarding/me when loaded,
 * otherwise what the login response said (CS-created organizations = approved).
 */
export function useOrganizationOnboarding() {
  const { user } = useAuth();
  const query = useOnboardingMe();
  const status: OnboardingStatus =
    query.data?.status ??
    (user?.organizationApproved === false
      ? (user.onboardingStatus ?? "documents_required")
      : "approved");
  return {
    status,
    approved: status === "approved",
    isOwner: !!query.data?.is_owner,
    query,
  };
}

export function useSubmitOnboarding() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: onboardingApi.submit,
    onSettled: () =>
      queryClient.invalidateQueries({ queryKey: onboardingKeys.me }),
  });
}

export function useTeamInvitations(enabled: boolean) {
  return useQuery({
    queryKey: onboardingKeys.invitations,
    queryFn: onboardingApi.listInvitations,
    enabled,
    retry: false,
  });
}

export function useInviteTeammate() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload: TeamInvitePayload) => onboardingApi.invite(payload),
    onSuccess: () =>
      queryClient.invalidateQueries({ queryKey: onboardingKeys.invitations }),
  });
}

export function useRevokeInvitation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: number) => onboardingApi.revokeInvitation(id),
    onSuccess: () =>
      queryClient.invalidateQueries({ queryKey: onboardingKeys.invitations }),
  });
}
