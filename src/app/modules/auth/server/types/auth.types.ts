export type OnboardingStatus =
  | "email_unverified"
  | "documents_required"
  | "submitted"
  | "changes_requested"
  | "rejected"
  | "approved";

/** POST /auth/login */
export interface LoginRequest {
  email: string;
  password: string;
  role: "transporter";
  captcha_id: string;
  captcha_solution: string;
}

export interface LoginResponse {
  access_token: string;
  refresh_token?: string;
  token_type: string;
  expires_in: number;
  role: string;
  organization_id?: number | null;
  onboarding_status?: OnboardingStatus;
  organization_approved?: boolean;
}

/** POST /auth/refresh and POST /auth/password-reset (signed-in change) */
export interface TokenResponse {
  access_token: string;
  refresh_token?: string;
  token_type: string;
  expires_in: number;
  role: string;
  organization_id?: number | null;
  message?: string;
}

/** GET /auth/me */
export interface MeResponse {
  id: number;
  username: string;
  email: string;
  phone?: string | null;
  first_name?: string | null;
  last_name?: string | null;
  full_name?: string | null;
  user_type: string;
  status: string;
  organization_id?: number | null;
  created_at: string;
  updated_at?: string | null;
}

export interface MessageResponse {
  message: string;
}

/** POST /auth/password-reset/confirm: code is 6 digits, valid 15 min, 5 attempts. */
export interface PasswordResetConfirmRequest {
  email: string;
  code: string;
  new_password: string;
}

export interface ChangePasswordRequest {
  current_password: string;
  new_password: string;
}
