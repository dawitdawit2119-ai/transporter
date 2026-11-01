import type { ApiResponse } from "@/lib/api-client";

/**
 * Error thrown by the trip / offer hooks. Keeps the backend `code` and HTTP status so the UI
 * can show a specific message (compliance problems, 409 races, ...).
 */
export class TripActionError extends Error {
  status: number;
  code?: string;

  constructor(message: string, status: number, code?: string) {
    super(message);
    this.name = "TripActionError";
    this.status = status;
    this.code = code;
  }
}

/** Throw a TripActionError for a failed `request()` response; returns the data otherwise. */
export function unwrap<T>(response: ApiResponse<T>, fallbackMessage: string): T {
  if (response.error || response.status >= 400) {
    throw new TripActionError(
      response.error || fallbackMessage,
      response.status,
      response.errorCode || response.code,
    );
  }
  const data = response.data as unknown as Record<string, unknown> | undefined;
  if (data && data.status === false) {
    throw new TripActionError(
      (data.error_message as string) ||
        (data.error as string) ||
        (data.message as string) ||
        fallbackMessage,
      response.status,
      data.code as string | undefined,
    );
  }
  return response.data as T;
}

export function errorCode(error: unknown): string | undefined {
  if (error && typeof error === "object" && "code" in error) {
    const code = (error as { code?: unknown }).code;
    return typeof code === "string" ? code : undefined;
  }
  return undefined;
}

export function errorStatus(error: unknown): number | undefined {
  if (error && typeof error === "object" && "status" in error) {
    const status = (error as { status?: unknown }).status;
    return typeof status === "number" ? status : undefined;
  }
  return undefined;
}

export function errorMessage(error: unknown, fallback = ""): string {
  if (error instanceof Error && error.message) return error.message;
  if (typeof error === "string") return error;
  return fallback;
}

// ---------------------------------------------------------------- compliance

export const COMPLIANCE_ERROR_CODES = ["TRUCK_NOT_COMPLIANT", "DRIVER_NOT_COMPLIANT"] as const;

export interface ComplianceIssue {
  /** compliance item type, e.g. "insurance", "libre", "driver_license", "gps_subscription" */
  itemType: string;
  /** "expired" | "missing" */
  reason: string;
}

/**
 * The backend reports compliance problems as one message:
 *   "Truck has expired or missing compliance items: insurance (expired), libre (missing)"
 * Parse it into a list so each item can be shown (and translated) separately.
 */
export function parseComplianceIssues(message: string): ComplianceIssue[] {
  const tail = message.includes(":") ? message.slice(message.indexOf(":") + 1) : message;
  const issues: ComplianceIssue[] = [];
  const re = /([a-z0-9_]+)\s*\(([a-z_]+)\)/gi;
  let match: RegExpExecArray | null;
  while ((match = re.exec(tail)) !== null) {
    issues.push({ itemType: match[1].toLowerCase(), reason: match[2].toLowerCase() });
  }
  return issues;
}

export function isComplianceError(error: unknown): boolean {
  const code = errorCode(error);
  return !!code && (COMPLIANCE_ERROR_CODES as readonly string[]).includes(code);
}
