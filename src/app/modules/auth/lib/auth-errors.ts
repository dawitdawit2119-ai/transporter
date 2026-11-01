import type { TFunction } from "i18next";
import type { FieldValues, Path, UseFormSetError } from "react-hook-form";
import {
  ApiError,
  CAPTCHA_ERROR_CODES,
  NETWORK_ERROR_CODE,
} from "@/lib/api-client";

/** "Try again in N minutes" for a 429 (generic message without Retry-After). */
export function tooManyAttemptsMessage(
  t: TFunction,
  retryAfterSeconds?: number,
): string {
  if (retryAfterSeconds && retryAfterSeconds > 0) {
    const minutes = Math.max(1, Math.ceil(retryAfterSeconds / 60));
    return t("auth:errors.too_many_attempts_retry", { count: minutes });
  }
  return t("auth:errors.too_many_attempts_generic");
}

/** 400 CAPTCHA_INVALID / CAPTCHA_EXPIRED / CAPTCHA_INCORRECT. */
export function isCaptchaError(err: unknown): boolean {
  if (!(err instanceof ApiError) || err.status !== 400) return false;
  if (err.code) {
    return (CAPTCHA_ERROR_CODES as readonly string[]).includes(err.code);
  }
  return /captcha/i.test(err.message);
}

/** Translated message for a captcha failure (expired vs wrong). */
export function captchaErrorMessage(err: unknown, t: TFunction): string {
  if (err instanceof ApiError && err.code === "CAPTCHA_EXPIRED") {
    return t("auth:errors.captcha_expired");
  }
  return t("auth:errors.captcha_incorrect");
}

/** Translated message for common error classes; `fallbackKey` for everything else. */
export function getApiErrorMessage(
  err: unknown,
  t: TFunction,
  fallbackKey = "auth:errors.generic",
): string {
  if (err instanceof ApiError) {
    if (err.status === 0 || err.code === NETWORK_ERROR_CODE) {
      return t("auth:errors.network_error");
    }
    if (err.status === 429) return tooManyAttemptsMessage(t, err.retryAfter);
    if (isCaptchaError(err)) return captchaErrorMessage(err, t);
    if (err.status >= 500) return t("auth:errors.server_error");
    if (err.status === 422) return t("auth:errors.validation_error");
  }
  return t(fallbackKey);
}

/**
 * Put 422 field errors from the backend on the matching form fields.
 * `map` renames backend fields to form fields. Returns true when at least one was set.
 */
export function applyFieldErrors<T extends FieldValues>(
  err: unknown,
  setError: UseFormSetError<T>,
  fieldNames: readonly string[],
  map: Record<string, string> = {},
): boolean {
  if (!(err instanceof ApiError) || !err.fields) return false;
  let applied = false;
  for (const [backendField, message] of Object.entries(err.fields)) {
    const field = map[backendField] ?? backendField;
    if (fieldNames.includes(field)) {
      // Pydantic messages start with "Value error, "; drop that prefix.
      setError(field as Path<T>, {
        type: "server",
        message: message.replace(/^Value error,\s*/i, ""),
      });
      applied = true;
    }
  }
  return applied;
}
