/* =====================================================
   Document verification types (backend contract:
   platform-backend/docs/document-verification.md §3 and §5).

   Every field is optional on purpose: documents uploaded before
   verification existed have no `verification` object at all, and the
   backend may add fields later.
===================================================== */

export type VerificationSubjectType =
  | "org_document"
  | "ship_document"
  | "manual_payment";

export type VerificationCheckStatus = "pass" | "warn" | "fail" | "skipped";

export type VerificationStatus =
  | "pending_review"
  | "auto_approved"
  | "approved"
  | "rejected"
  | "superseded";

export type VerificationRiskLevel = "low" | "medium" | "high";

export interface VerificationCheck {
  code: string;
  status: VerificationCheckStatus | string;
  /** English message from the backend; frontends translate by code + status and fall back to it. */
  message?: string | null;
  details?: Record<string, unknown> | null;
}

/** Summary object embedded in document responses as `verification` (§5). */
export interface VerificationSummary {
  id?: number;
  status: VerificationStatus | string;
  risk_level?: VerificationRiskLevel | string | null;
  checks?: VerificationCheck[] | null;
  failed_checks?: string[] | null;
  due_at?: string | null;
  /** Not in the summary contract, but read when the backend sends it. */
  checks_ran_at?: string | null;
  rejection_reason_code?: string | null;
  decision_note?: string | null;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return !!value && typeof value === "object" && !Array.isArray(value);
}

/** Validate/normalize one summary object; `null` when it isn't one. */
export function normalizeVerification(
  value: unknown,
): VerificationSummary | null {
  if (!isRecord(value) || typeof value.status !== "string") return null;
  const checks = Array.isArray(value.checks)
    ? (value.checks.filter(
        (c) => isRecord(c) && typeof c.code === "string",
      ) as unknown as VerificationCheck[])
    : null;
  return {
    ...(value as unknown as VerificationSummary),
    checks,
    failed_checks: Array.isArray(value.failed_checks)
      ? (value.failed_checks as string[])
      : null,
  };
}

/**
 * Find the `verification` summary in an upload / list response. Handles the
 * plain document, `{ result: doc }`, `{ data: doc }` and the summary itself
 * (GET /verifications/subject/... answers with the summary).
 */
export function extractVerification(raw: unknown): VerificationSummary | null {
  if (!isRecord(raw)) return null;
  const direct = normalizeVerification(raw.verification);
  if (direct) return direct;
  for (const key of ["result", "data", "item"]) {
    const nested = raw[key];
    if (isRecord(nested)) {
      const found = normalizeVerification(nested.verification);
      if (found) return found;
    }
  }
  return null;
}

/** Unwrap a GET /verifications/subject/... response into a summary. */
export function unwrapVerificationResponse(
  raw: unknown,
): VerificationSummary | null {
  if (!isRecord(raw)) return null;
  return (
    normalizeVerification(raw) ??
    normalizeVerification(raw.result) ??
    normalizeVerification(raw.data) ??
    extractVerification(raw)
  );
}

/**
 * True while the automatic checks have not run yet: no summary, an explicit
 * `checks_ran_at: null`, or an empty check list.
 */
export function verificationChecksPending(
  v: VerificationSummary | null | undefined,
): boolean {
  if (!v) return true;
  if (v.status !== "pending_review") return false; // decided ⇒ checks ran
  if ("checks_ran_at" in v && v.checks_ran_at === null) return true;
  return !v.checks || v.checks.length === 0;
}

/** Checks the uploader should look at (fail first, then warn). */
export function problemChecks(
  v: VerificationSummary | null | undefined,
): VerificationCheck[] {
  const checks = v?.checks ?? [];
  const failed = checks.filter((c) => c.status === "fail");
  const warned = checks.filter((c) => c.status === "warn");
  // failed_checks may name codes whose check object is missing; keep them visible.
  const known = new Set(checks.map((c) => c.code));
  const extra = (v?.failed_checks ?? [])
    .filter((code) => !known.has(code))
    .map((code) => ({ code, status: "fail" }) as VerificationCheck);
  return [...failed, ...extra, ...warned];
}
