import { apiFetchJson, storeAuthTokens } from "@/lib/api-client";
import type {
  ChangePasswordRequest,
  LoginRequest,
  LoginResponse,
  MeResponse,
  MessageResponse,
  PasswordResetConfirmRequest,
  TokenResponse,
} from "../types/auth.types";

const PUBLIC = {
  skipAuth: true,
  skipAuthRefresh: true,
  skipOnboardingRedirect: true,
} as const;

/**
 * POST /auth/login. Throws ApiError:
 *   401 INVALID_CREDENTIALS, 400 CAPTCHA_INVALID / CAPTCHA_EXPIRED / CAPTCHA_INCORRECT,
 *   403 EMAIL_NOT_VERIFIED, 429 (Retry-After) when locked out.
 */
export async function login(payload: LoginRequest): Promise<LoginResponse> {
  return apiFetchJson<LoginResponse>("/auth/login", {
    method: "POST",
    body: JSON.stringify(payload),
    ...PUBLIC,
  });
}

export async function getMe(): Promise<MeResponse> {
  return apiFetchJson<MeResponse>("/auth/me");
}

/** Always answers 200 with the same message, whether or not the account exists. */
export async function requestPasswordReset(
  email: string,
): Promise<MessageResponse> {
  return apiFetchJson<MessageResponse>("/auth/password-reset/request", {
    method: "POST",
    body: JSON.stringify({ email: email.trim() }),
    ...PUBLIC,
  });
}

/** Needs email + 6-digit code (15 min, 5 attempts); 400 "Invalid or expired code". */
export async function confirmPasswordReset(
  payload: PasswordResetConfirmRequest,
): Promise<MessageResponse> {
  return apiFetchJson<MessageResponse>("/auth/password-reset/confirm", {
    method: "POST",
    body: JSON.stringify({
      email: payload.email.trim(),
      code: payload.code.trim(),
      new_password: payload.new_password,
    }),
    ...PUBLIC,
  });
}

/**
 * Change the password while signed in. The backend revokes every other session
 * and returns fresh tokens (incl. a new refresh token), which are stored here.
 * 403 = current password incorrect.
 */
export async function changePassword(
  payload: ChangePasswordRequest,
): Promise<TokenResponse> {
  const data = await apiFetchJson<TokenResponse>("/auth/password-reset", {
    method: "POST",
    body: JSON.stringify(payload),
    skipOnboardingRedirect: true,
  });
  if (data) storeAuthTokens(data);
  return data;
}
