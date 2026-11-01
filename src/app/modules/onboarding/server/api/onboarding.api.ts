import { apiFetchJson } from "@/lib/api-client";
import type {
  AcceptInvitePayload,
  CudResponse,
  OnboardingMe,
  OnboardingMessage,
  OnboardingReviewResult,
  ResendVerificationPayload,
  SignupPayload,
  TeamInvitation,
  TeamInvitationPreview,
  TeamInvitePayload,
  VerifyEmailResult,
} from "../types/onboarding.types";

const PUBLIC = {
  skipAuth: true,
  skipAuthRefresh: true,
  skipOnboardingRedirect: true,
} as const;

export const onboardingApi = {
  /* ---------------------------------------------------------- public */

  /** 202 with the same message whether or not the email exists. Captcha required. */
  signup: (payload: SignupPayload) =>
    apiFetchJson<OnboardingMessage>("/onboarding/signup", {
      method: "POST",
      body: JSON.stringify(payload),
      ...PUBLIC,
    }),

  resendVerification: (payload: ResendVerificationPayload) =>
    apiFetchJson<OnboardingMessage>("/onboarding/resend-verification", {
      method: "POST",
      body: JSON.stringify(payload),
      ...PUBLIC,
    }),

  /** 400 INVALID_OR_EXPIRED_TOKEN when the link is bad / used. */
  verifyEmail: (token: string) =>
    apiFetchJson<VerifyEmailResult>("/onboarding/verify-email", {
      method: "POST",
      body: JSON.stringify({ token }),
      ...PUBLIC,
    }),

  previewInvitation: (token: string) =>
    apiFetchJson<TeamInvitationPreview>("/onboarding/team/invitation/preview", {
      method: "POST",
      body: JSON.stringify({ token }),
      ...PUBLIC,
    }),

  acceptInvitation: (payload: AcceptInvitePayload) =>
    apiFetchJson<OnboardingMessage>("/onboarding/team/accept", {
      method: "POST",
      body: JSON.stringify(payload),
      ...PUBLIC,
    }),

  /* ------------------------------------------------------- signed in */

  getMe: () => apiFetchJson<OnboardingMe>("/onboarding/me"),

  /** 400 REQUIRED_DOCUMENTS_MISSING, 409 ALREADY_SUBMITTED / ALREADY_APPROVED / INVALID_ONBOARDING_STATE. */
  submit: () =>
    apiFetchJson<CudResponse<OnboardingReviewResult>>("/onboarding/submit", {
      method: "POST",
    }),

  /** Owner only, approved organizations only. */
  invite: (payload: TeamInvitePayload) =>
    apiFetchJson<OnboardingMessage>("/onboarding/team/invite", {
      method: "POST",
      body: JSON.stringify(payload),
    }),

  listInvitations: () =>
    apiFetchJson<TeamInvitation[]>("/onboarding/team/invitations"),

  revokeInvitation: (id: number) =>
    apiFetchJson<void>(`/onboarding/team/invitations/${id}`, {
      method: "DELETE",
    }),
};
