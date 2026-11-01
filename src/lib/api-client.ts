/* =====================================================
   API CLIENT (single source of truth for auth + fetch)

   - tokenStorage: access/refresh tokens in localStorage ("wetruck_*").
   - authFetch:    fetch() with Bearer token, Accept-Language, one shared
                   (single-flight) refresh on 401 and a single retry.
   - apiFetchJson: authFetch + JSON parsing, throws ApiError on non-2xx.
   - request:      non-throwing legacy wrapper ({ data } | { error, code, status }).
===================================================== */

import { toast } from "sonner";
import i18n from "@/i18n";
import { extractErrorMessage as extractMessageFromBody } from "./utils/error-humanizer";

const rawApiUrl = process.env.NEXT_PUBLIC_API_URL;

if (!rawApiUrl) {
  throw new Error(
    "NEXT_PUBLIC_API_URL is not defined. Check your .env.local file.",
  );
}

/** Base URL of the backend API, e.g. https://dev-api.wetruck.ai/api/v1 (no trailing slash). */
export const API_URL = rawApiUrl.replace(/\/+$/, "");

/* ------------------------------------------------------------ tokens */

export const AUTH_STORAGE_KEYS = {
  user: "wetruck_user",
  accessToken: "wetruck_access_token",
  refreshToken: "wetruck_refresh_token",
} as const;

function storage(): Storage | null {
  if (typeof window === "undefined") return null;
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

/**
 * Token storage. The transporter app (web + Capacitor) keeps both tokens in
 * localStorage and sends the refresh token in the body of /auth/refresh.
 */
export const tokenStorage = {
  getAccessToken: (): string | null =>
    storage()?.getItem(AUTH_STORAGE_KEYS.accessToken) ?? null,

  getRefreshToken: (): string | null =>
    storage()?.getItem(AUTH_STORAGE_KEYS.refreshToken) ?? null,

  setTokens: (accessToken: string, refreshToken?: string | null) => {
    const store = storage();
    if (!store) return;
    store.setItem(AUTH_STORAGE_KEYS.accessToken, accessToken);
    if (refreshToken) store.setItem(AUTH_STORAGE_KEYS.refreshToken, refreshToken);
  },

  setAccessToken: (accessToken: string) => {
    storage()?.setItem(AUTH_STORAGE_KEYS.accessToken, accessToken);
  },

  setRefreshToken: (refreshToken: string) => {
    storage()?.setItem(AUTH_STORAGE_KEYS.refreshToken, refreshToken);
  },

  clearTokens: () => {
    const store = storage();
    if (!store) return;
    store.removeItem(AUTH_STORAGE_KEYS.accessToken);
    store.removeItem(AUTH_STORAGE_KEYS.refreshToken);
  },
};

/** Remove tokens and the cached user. */
export function clearAuthStorage(): void {
  tokenStorage.clearTokens();
  storage()?.removeItem(AUTH_STORAGE_KEYS.user);
}

/**
 * Store tokens from a login / refresh / password-change response.
 * Refresh tokens rotate: always keep the newest one.
 */
export function storeAuthTokens(data: {
  access_token?: string | null;
  refresh_token?: string | null;
}): void {
  if (data.access_token) tokenStorage.setAccessToken(data.access_token);
  if (data.refresh_token) tokenStorage.setRefreshToken(data.refresh_token);
}

/** Headers with `Authorization: Bearer` (for code that still builds its own fetch/XHR). */
export function getAuthHeaders(
  extra: Record<string, string> = {},
): Record<string, string> {
  const token = tokenStorage.getAccessToken();
  return {
    "Accept-Language": i18n.language || "en",
    ...extra,
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
  };
}

/* ------------------------------------------------------------ errors */

/**
 * Backend errors come in these shapes:
 *   FastAPI:             { "detail": "..." } | { "detail": [{ loc, msg }] }
 *   CustomHTTPException: { "error": "...", "code": "...", "status_code": 400 }
 *   Validation (422):    { "error": "Validation failed", "code": "VALIDATION_ERROR", "fields": { field: msg } }
 */
export class ApiError extends Error {
  status: number;
  code?: string;
  /** Field errors of a 422 response, keyed by field name. */
  fields?: Record<string, string>;
  /** Seconds from the `Retry-After` header (429). */
  retryAfter?: number;
  body?: unknown;

  constructor(
    message: string,
    status: number,
    extra: {
      code?: string;
      fields?: Record<string, string>;
      retryAfter?: number;
      body?: unknown;
    } = {},
  ) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.code = extra.code;
    this.fields = extra.fields;
    this.retryAfter = extra.retryAfter;
    this.body = extra.body;
  }
}

export function isApiError(err: unknown): err is ApiError {
  return err instanceof ApiError;
}

export const NETWORK_ERROR_CODE = "NETWORK_ERROR";
export const ORGANIZATION_PENDING_APPROVAL = "ORGANIZATION_PENDING_APPROVAL";
export const EMAIL_NOT_VERIFIED = "EMAIL_NOT_VERIFIED";
export const INVALID_CREDENTIALS = "INVALID_CREDENTIALS";
export const CAPTCHA_ERROR_CODES = [
  "CAPTCHA_INVALID",
  "CAPTCHA_EXPIRED",
  "CAPTCHA_INCORRECT",
] as const;

export function extractErrorCode(body: unknown): string | undefined {
  if (!body || typeof body !== "object") return undefined;
  const b = body as Record<string, unknown>;
  if (typeof b.code === "string") return b.code;
  if (b.detail && typeof b.detail === "object" && !Array.isArray(b.detail)) {
    const code = (b.detail as Record<string, unknown>).code;
    if (typeof code === "string") return code;
  }
  return undefined;
}

function extractFields(body: unknown): Record<string, string> | undefined {
  if (!body || typeof body !== "object") return undefined;
  const b = body as Record<string, unknown>;
  if (b.fields && typeof b.fields === "object") {
    const out: Record<string, string> = {};
    for (const [k, v] of Object.entries(b.fields as Record<string, unknown>)) {
      out[k] = String(v);
    }
    return out;
  }
  if (Array.isArray(b.detail)) {
    const out: Record<string, string> = {};
    for (const item of b.detail as Array<{ loc?: unknown[]; msg?: string }>) {
      const field = Array.isArray(item?.loc)
        ? item.loc[item.loc.length - 1]
        : undefined;
      if (field !== undefined && item.msg) out[String(field)] = item.msg;
    }
    return Object.keys(out).length ? out : undefined;
  }
  return undefined;
}

/** Seconds to wait, from a `Retry-After` header (delta-seconds or HTTP date). */
export function parseRetryAfter(value: string | null): number | undefined {
  if (!value) return undefined;
  const seconds = Number(value);
  if (Number.isFinite(seconds)) return Math.max(0, Math.round(seconds));
  const date = Date.parse(value);
  if (!Number.isNaN(date)) {
    return Math.max(0, Math.round((date - Date.now()) / 1000));
  }
  return undefined;
}

/** Build an ApiError from a failed Response (reads a clone of the body). */
export async function toApiError(response: Response): Promise<ApiError> {
  const text = await response
    .clone()
    .text()
    .catch(() => "");
  let body: unknown = null;
  if (text) {
    try {
      body = JSON.parse(text);
    } catch {
      body = text;
    }
  }
  const message = body ? extractMessageFromBody(body) : "";
  return new ApiError(
    message || response.statusText || "Request failed",
    response.status,
    {
      code: extractErrorCode(body),
      fields: extractFields(body),
      retryAfter: parseRetryAfter(response.headers.get("Retry-After")),
      body,
    },
  );
}

/* ---------------------------------------------------- session / events */

export const AUTH_EVENTS = {
  /** Refresh failed and tokens were cleared. AuthProvider resets its state. */
  sessionExpired: "wetruck:session-expired",
  /** A business endpoint answered 403 ORGANIZATION_PENDING_APPROVAL. */
  organizationPending: "wetruck:organization-pending",
} as const;

/** Pages that work without a session (never redirected to /sign-in). */
export const PUBLIC_AUTH_PATHS = [
  "/sign-in",
  "/sign-up",
  "/forgot-password",
  "/reset-password",
  "/verify-email",
  "/resend-verification",
  "/onboarding/verify-email",
  "/onboarding/accept-invite",
];

export function isPublicAuthPath(pathname: string): boolean {
  return PUBLIC_AUTH_PATHS.some(
    (p) => pathname === p || pathname.startsWith(`${p}/`),
  );
}

/** Pages an organization still in KYC review may use. */
export const PRE_APPROVAL_PATHS = ["/onboarding", "/organization/documents"];

export function isPreApprovalPath(pathname: string): boolean {
  return PRE_APPROVAL_PATHS.some(
    (p) => pathname === p || pathname.startsWith(`${p}/`),
  );
}

type Navigate = (path: string) => void;
let navigateHandler: Navigate | null = null;

/** AuthProvider registers router.replace here so redirects stay client-side. */
export function setAuthNavigationHandler(handler: Navigate | null): void {
  navigateHandler = handler;
}

function navigate(path: string): void {
  if (typeof window === "undefined") return;
  if (navigateHandler) navigateHandler(path);
  else window.location.href = path;
}

function emit(name: string, detail?: unknown): void {
  if (typeof window === "undefined") return;
  window.dispatchEvent(new CustomEvent(name, { detail }));
}

function endSession(): void {
  clearAuthStorage();
  emit(AUTH_EVENTS.sessionExpired);
  if (
    typeof window !== "undefined" &&
    !isPublicAuthPath(window.location.pathname)
  ) {
    navigate("/sign-in");
  }
}

let lastPendingNotice = 0;

function handleOrganizationPending(): void {
  emit(AUTH_EVENTS.organizationPending);
  const now = Date.now();
  if (now - lastPendingNotice > 5000) {
    lastPendingNotice = now;
    toast.warning(i18n.t("onboarding:pending_toast.title"), {
      description: i18n.t("onboarding:pending_toast.description"),
    });
  }
  if (
    typeof window !== "undefined" &&
    !isPreApprovalPath(window.location.pathname)
  ) {
    navigate("/onboarding");
  }
}

/* --------------------------------------------------------------- refresh */

let refreshPromise: Promise<boolean> | null = null;

async function postRefresh(): Promise<boolean> {
  const stored = tokenStorage.getRefreshToken();
  const headers: Record<string, string> = {
    Accept: "application/json",
    "Accept-Language": i18n.language || "en",
  };
  const init: RequestInit = { method: "POST", credentials: "include", headers };
  // A body token wins over the cookie and makes the backend return the rotated
  // refresh token in the body. Without a stored token, fall back to the cookie.
  if (stored) {
    headers["Content-Type"] = "application/json";
    init.body = JSON.stringify({ refresh_token: stored });
  }

  try {
    const response = await fetch(`${API_URL}/auth/refresh`, init);
    if (!response.ok) return false;
    const data = (await response.json().catch(() => null)) as {
      access_token?: string;
      refresh_token?: string;
    } | null;
    if (!data?.access_token) return false;
    // The refresh token rotates on every use; reusing the old one ends the session.
    storeAuthTokens(data);
    return true;
  } catch {
    return false;
  }
}

type LockManagerLike = {
  request: <T>(name: string, callback: () => Promise<T>) => Promise<T>;
};

async function doRefresh(): Promise<boolean> {
  const before = tokenStorage.getRefreshToken();
  const locks =
    typeof navigator !== "undefined"
      ? (navigator as Navigator & { locks?: LockManagerLike }).locks
      : undefined;
  if (!locks?.request) return postRefresh();

  // Serialize refreshes across tabs: if another tab rotated the token while
  // we waited for the lock, its new tokens are already in localStorage.
  return locks.request("wetruck-auth-refresh", async () => {
    const now = tokenStorage.getRefreshToken();
    if (before && now && now !== before) return true;
    return postRefresh();
  });
}

/**
 * Refresh the access token. Concurrent callers share one in-flight request,
 * because refresh tokens rotate and a second parallel refresh would reuse the
 * old token (the backend treats that as theft and revokes the session).
 */
export function refreshAccessToken(): Promise<boolean> {
  if (!refreshPromise) {
    refreshPromise = doRefresh().finally(() => {
      refreshPromise = null;
    });
  }
  return refreshPromise;
}

/* -------------------------------------------------------------- authFetch */

export type AuthFetchInit = RequestInit & {
  /** Don't refresh/retry on 401 and don't end the session (login, public endpoints). */
  skipAuthRefresh?: boolean;
  /** Don't run the global ORGANIZATION_PENDING_APPROVAL handling. */
  skipOnboardingRedirect?: boolean;
  /** Don't send the Authorization header (public endpoints). */
  skipAuth?: boolean;
};

const NO_REFRESH_ENDPOINTS = ["/auth/login", "/auth/refresh", "/auth/logout"];

function resolveUrl(input: string): string {
  if (/^https?:\/\//i.test(input)) return input;
  return `${API_URL}${input.startsWith("/") ? input : `/${input}`}`;
}

function buildHeaders(init: RequestInit, token: string | null): Headers {
  const headers = new Headers(init.headers);
  if (!headers.has("Accept-Language")) {
    headers.set("Accept-Language", i18n.language || "en");
  }
  if (!headers.has("Accept")) headers.set("Accept", "application/json");
  if (typeof init.body === "string" && !headers.has("Content-Type")) {
    headers.set("Content-Type", "application/json");
  }
  if (token) headers.set("Authorization", `Bearer ${token}`);
  return headers;
}

/**
 * fetch() for the backend API.
 *
 *   - `input`: an endpoint path ("/ship/transporter") resolved against API_URL, or an absolute URL.
 *   - adds `Authorization: Bearer <token>`, `Accept-Language`, `credentials: "include"`,
 *     and `Content-Type: application/json` when the body is a string (FormData is left alone).
 *   - on 401: one shared refresh, then retries the request once; if that fails,
 *     clears the session and goes to /sign-in.
 *   - on 403 ORGANIZATION_PENDING_APPROVAL: toast + redirect to /onboarding.
 *
 * Returns the raw Response (callers keep their own parsing). Network failures
 * reject with ApiError(status 0, code NETWORK_ERROR).
 */
export async function authFetch(
  input: string,
  init: AuthFetchInit = {},
): Promise<Response> {
  const { skipAuthRefresh, skipOnboardingRedirect, skipAuth, ...requestInit } =
    init;
  const url = resolveUrl(input);
  const path = url.startsWith(API_URL)
    ? url.slice(API_URL.length).split("?")[0]
    : url;
  const canRefresh =
    !skipAuth &&
    !skipAuthRefresh &&
    !NO_REFRESH_ENDPOINTS.some((p) => path.startsWith(p));

  const send = async (): Promise<{
    response: Response;
    token: string | null;
  }> => {
    const token = skipAuth ? null : tokenStorage.getAccessToken();
    try {
      const response = await fetch(url, {
        ...requestInit,
        headers: buildHeaders(requestInit, token),
        credentials: "include",
      });
      return { response, token };
    } catch (err) {
      if ((err as { name?: string } | null)?.name === "AbortError") throw err;
      throw new ApiError(i18n.t("auth:errors.network_error"), 0, {
        code: NETWORK_ERROR_CODE,
      });
    }
  };

  let { response, token: usedToken } = await send();

  if (response.status === 401 && canRefresh) {
    // Another request (or tab) may already have refreshed while this one was in flight.
    const current = tokenStorage.getAccessToken();
    const refreshed =
      (current !== null && current !== usedToken) ||
      (await refreshAccessToken());
    if (refreshed) {
      ({ response, token: usedToken } = await send());
    }
    if (response.status === 401) {
      endSession();
    }
  }

  if (
    response.status === 403 &&
    !skipOnboardingRedirect &&
    !path.startsWith("/onboarding") &&
    !path.startsWith("/auth/")
  ) {
    const body = await response
      .clone()
      .json()
      .catch(() => null);
    if (extractErrorCode(body) === ORGANIZATION_PENDING_APPROVAL) {
      handleOrganizationPending();
    }
  }

  return response;
}

/**
 * JSON helper on top of authFetch that throws ApiError on non-2xx.
 * Returns `undefined` for 204 / empty bodies.
 */
export async function apiFetchJson<T>(
  endpoint: string,
  init: AuthFetchInit = {},
): Promise<T> {
  const response = await authFetch(endpoint, init);
  if (!response.ok) throw await toApiError(response);
  if (response.status === 204) return undefined as T;
  const text = await response.text();
  if (!text) return undefined as T;
  try {
    return JSON.parse(text) as T;
  } catch {
    return text as unknown as T;
  }
}

/* ------------------------------------------------- legacy request() API */

export type ApiResponse<T> = {
  data?: T;
  error?: string;
  status: number;
  /** Backend error code (e.g. MISSING_DOCUMENTS, ORGANIZATION_PENDING_APPROVAL). */
  errorCode?: string;
  code?: string;
  fields?: Record<string, string>;
  retryAfter?: number;
};

/**
 * Non-throwing wrapper kept for existing callers: `{ data, status }` or
 * `{ error, code, errorCode, fields, status }`. Uses authFetch (shared refresh).
 */
export async function request<T>(
  endpoint: string,
  options: AuthFetchInit = {},
): Promise<ApiResponse<T>> {
  try {
    const response = await authFetch(endpoint, options);
    if (!response.ok) throw await toApiError(response);
    const text = response.status === 204 ? "" : await response.text();
    let data: unknown;
    if (text) {
      try {
        data = JSON.parse(text);
      } catch {
        data = text;
      }
    }
    return { data: (data ?? { status: true }) as T, status: response.status };
  } catch (err) {
    if (err instanceof ApiError) {
      return {
        error: err.message,
        status: err.status,
        code: err.code,
        errorCode: err.code,
        fields: err.fields,
        retryAfter: err.retryAfter,
      };
    }
    if ((err as { name?: string } | null)?.name === "AbortError") throw err;
    return {
      error: i18n.t("auth:errors.network_error"),
      code: NETWORK_ERROR_CODE,
      errorCode: NETWORK_ERROR_CODE,
      status: 0,
    };
  }
}

/* ------------------------------------------------------------- logout */

/**
 * Revoke the session on the backend and clear local tokens.
 * `all` = sign out of every device (`?all=true`).
 */
export async function logoutRequest(all = false): Promise<void> {
  const refreshToken = tokenStorage.getRefreshToken();
  try {
    await authFetch(`/auth/logout${all ? "?all=true" : ""}`, {
      method: "POST",
      body: JSON.stringify(refreshToken ? { refresh_token: refreshToken } : {}),
      skipAuthRefresh: true,
      skipOnboardingRedirect: true,
    });
  } catch {
    // Clear local data even if the backend is unreachable.
  } finally {
    clearAuthStorage();
  }
}
