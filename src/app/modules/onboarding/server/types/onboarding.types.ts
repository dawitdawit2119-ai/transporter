import type { OnboardingStatus } from "@/app/modules/auth/server/types/auth.types";

export type { OnboardingStatus };

export type RequiredDocumentStateValue =
  | "missing"
  | "pending"
  | "approved"
  | "rejected"
  | "expired";

export type DocumentType =
  | "trade_licence"
  | "authorised_contact_person_company_id"
  | "libre"
  | "driver_id"
  | "driver_license"
  | "other";

export interface RequiredDocumentState {
  document_type: DocumentType | string;
  state: RequiredDocumentStateValue;
  document_id?: number | null;
  uploaded_at?: string | null;
  expired_at?: string | null;
  rejection_reason?: string | null;
}

export interface OnboardingOrganizationInfo {
  id: number;
  type: string;
  name?: string | null;
  email?: string | null;
  phone?: string | null;
}

/** GET /onboarding/me (CS-created organizations answer status "approved", is_owner false). */
export interface OnboardingMe {
  organization: OnboardingOrganizationInfo;
  status: OnboardingStatus;
  is_owner: boolean;
  tin?: string | null;
  trade_licence_number?: string | null;
  required_documents: RequiredDocumentState[];
  can_submit: boolean;
  review_reason?: string | null;
  email_verified_at?: string | null;
  submitted_at?: string | null;
  approved_at?: string | null;
  /** "/api/v1/organization/documents" (multipart: document_type, file) */
  upload_endpoint?: string;
}

export interface OnboardingMessage {
  status: boolean;
  message: string;
}

export interface VerifyEmailResult extends OnboardingMessage {
  onboarding_status: OnboardingStatus;
}

export interface OnboardingReviewResult {
  organization_id: number;
  status: OnboardingStatus;
  reviewed_at?: string | null;
  approved_at?: string | null;
}

export interface CudResponse<T> {
  status: boolean;
  success_message?: string | null;
  error_message?: string | null;
  result?: T | null;
}

/** POST /onboarding/signup (202, same answer whether or not the email exists) */
export interface SignupPayload {
  company_name: string;
  organization_type: "transporter";
  company_email: string;
  company_phone: string;
  tin: string;
  trade_licence_number: string;
  contact_first_name: string;
  contact_last_name: string;
  contact_email: string;
  contact_phone: string;
  password: string;
  captcha_id: string;
  captcha_solution: string;
}

export interface ResendVerificationPayload {
  email: string;
  captcha_id: string;
  captcha_solution: string;
}

export interface TeamInvitePayload {
  email: string;
  first_name?: string | null;
  last_name?: string | null;
}

export interface TeamInvitation {
  id: number;
  email: string;
  first_name?: string | null;
  last_name?: string | null;
  invited_by_user_id?: number | null;
  created_at: string;
  expires_at: string;
}

export interface TeamInvitationPreview {
  organization_name?: string | null;
  organization_type: string;
  email: string;
  first_name?: string | null;
  last_name?: string | null;
  expires_at: string;
}

export interface AcceptInvitePayload {
  token: string;
  first_name: string;
  last_name: string;
  phone?: string | null;
  password: string;
}
