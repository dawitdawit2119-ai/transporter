/* =====================================================
   THROWING API HELPER (thin layer over api-client)

   Kept for existing callers (`apiRequest`, `ApiError` from "@/lib/api").
   New code should import `apiFetchJson` / `authFetch` / `ApiError`
   from "@/lib/api-client" directly.
===================================================== */

import {
  ApiError,
  apiFetchJson,
  logoutRequest,
  refreshAccessToken,
  type AuthFetchInit,
} from "./api-client";

export { ApiError };

export type RequestOptions = AuthFetchInit & {
  /** false = public endpoint: no Authorization header and no refresh on 401. */
  requireAuth?: boolean;
};

/**
 * JSON request that throws `ApiError` (status, code, fields, retryAfter) on non-2xx.
 * Goes through authFetch: Bearer token, shared token refresh on 401, one retry.
 * Returns `{ status: true }` for empty / 204 responses (old behaviour).
 */
export async function apiRequest<T>(
  endpoint: string,
  options: RequestOptions = {},
): Promise<T> {
  const { requireAuth = true, ...init } = options;
  const result = await apiFetchJson<T>(endpoint, {
    ...init,
    ...(requireAuth ? {} : { skipAuth: true, skipAuthRefresh: true }),
  });
  return (result ?? ({ status: true } as unknown)) as T;
}

/* ================= AUTH API =================
   Login / onboarding calls live in
   src/app/modules/auth/server/api/auth.api.ts
============================================= */

export const authApi = {
  /** Revokes the current session on the backend (sends the refresh token) and clears tokens. */
  logout: (all = false) => logoutRequest(all),

  me: () =>
    apiRequest<{
      id: number;
      email: string;
      first_name: string | null;
      last_name: string | null;
      full_name?: string | null;
      user_type: string;
      organization_id: number | null;
    }>("/auth/me"),

  /** Single-flight refresh; stores the rotated refresh token. */
  refresh: () => refreshAccessToken(),
};
