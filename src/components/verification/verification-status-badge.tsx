"use client";

import { useTranslation } from "react-i18next";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import { VERIFICATION_STATUS_STYLES } from "./verification-feedback";
import { normalizeVerification, problemChecks } from "./types";

interface VerificationStatusBadgeProps {
  /** Status of the underlying document (pending / approved / in_active / rejected). */
  documentStatus?: string | null;
  /** `verification` summary from the API; old uploads don't have one. */
  verification?: unknown;
  rejectionReason?: string | null;
  className?: string;
}

/** Map an old document status onto the verification status vocabulary. */
function fromDocumentStatus(status: string | null | undefined): string | null {
  const s = (status || "").toLowerCase().replace(/_/g, "");
  if (!s) return null;
  if (s === "approved") return "approved";
  if (s === "pending") return "pending_review";
  if (s === "inactive" || s === "rejected") return "rejected";
  return null;
}

/**
 * Verification state for a document row: pending review / auto-approved /
 * approved / rejected (with reason). Falls back to the document status for
 * uploads that have no verification data.
 */
export function VerificationStatusBadge({
  documentStatus,
  verification,
  rejectionReason,
  className,
}: VerificationStatusBadgeProps) {
  const { t } = useTranslation(["organization"]);
  const v = normalizeVerification(verification);
  const fromDoc = fromDocumentStatus(documentStatus);
  // A decision on the document itself (e.g. by the old CS endpoint) wins over a stale record.
  let status =
    v && v.status !== "superseded" ? v.status : (fromDoc ?? documentStatus ?? "");
  if (fromDoc === "rejected" || (fromDoc === "approved" && status === "pending_review")) {
    status = fromDoc;
  }
  if (!status) return <span className="text-muted-foreground">—</span>;

  const issues = v && status === "pending_review" ? problemChecks(v) : [];
  const failCount = issues.filter((c) => c.status === "fail").length;

  const reasonCode = v?.rejection_reason_code;
  const reason =
    status === "rejected"
      ? rejectionReason ||
        (reasonCode
          ? t(`organization:verification.reasons.${reasonCode}`, {
              defaultValue: reasonCode.replace(/_/g, " "),
            })
          : v?.decision_note || "")
      : "";

  return (
    <div className={cn("flex flex-col gap-0.5 min-w-0", className)}>
      <div className="flex flex-wrap items-center gap-1">
        <Badge
          variant="outline"
          className={cn(
            "px-2 py-0.5 text-[10px]",
            VERIFICATION_STATUS_STYLES[status] ?? VERIFICATION_STATUS_STYLES.superseded,
          )}
        >
          {t(`organization:verification.status.${status}`, {
            defaultValue: status.replace(/_/g, " "),
          })}
        </Badge>
        {failCount > 0 && (
          <Badge
            variant="outline"
            className="px-1.5 py-0.5 text-[10px] bg-rose-500/10 text-rose-600 border-rose-500/20"
          >
            {t("organization:verification.issues_count", { count: failCount })}
          </Badge>
        )}
      </div>
      {reason && (
        <span
          className="text-[10px] text-rose-600 truncate max-w-[220px]"
          title={reason}
        >
          {t("organization:verification.rejection_reason", { reason })}
        </span>
      )}
    </div>
  );
}
