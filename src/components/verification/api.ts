import { apiFetchJson, isApiError } from "@/lib/api-client";
import {
  unwrapVerificationResponse,
  type VerificationSubjectType,
  type VerificationSummary,
} from "./types";

/**
 * GET /verifications/subject/{subject_type}/{subject_id} (owner org only).
 * Returns `null` when the backend has no record / no such endpoint yet
 * (404, 405, 501), so callers simply stop polling.
 */
export async function fetchSubjectVerification(
  subjectType: VerificationSubjectType,
  subjectId: number | string,
): Promise<VerificationSummary | null> {
  try {
    const raw = await apiFetchJson<unknown>(
      `/verifications/subject/${subjectType}/${subjectId}`,
      { skipOnboardingRedirect: true },
    );
    return unwrapVerificationResponse(raw);
  } catch (err) {
    if (isApiError(err) && [404, 405, 501].includes(err.status)) return null;
    throw err;
  }
}

/** Add the contract's single `declared_fields` multipart field (JSON string). */
export function appendDeclaredFields(
  formData: FormData,
  declaredFields?: Record<string, unknown> | null,
): void {
  if (declaredFields && Object.keys(declaredFields).length > 0) {
    formData.append("declared_fields", JSON.stringify(declaredFields));
  }
}
