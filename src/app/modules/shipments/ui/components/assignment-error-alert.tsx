"use client";

import Link from "next/link";
import { useTranslation } from "react-i18next";
import { AlertTriangle, CalendarClock, ChevronRight } from "lucide-react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import {
  errorCode,
  errorMessage,
  parseComplianceIssues,
} from "@/app/modules/shipments/server/lib/action-error";

/** Route of the compliance calendar (built by the compliance module). */
export const COMPLIANCE_CALENDAR_ROUTE = "/compliance";

/**
 * Shows why assigning a truck / driver failed. Compliance errors
 * (TRUCK_NOT_COMPLIANT / DRIVER_NOT_COMPLIANT) list each expired / missing item and link to
 * the compliance calendar; other known codes get a plain-language message.
 */
export function AssignmentErrorAlert({
  error,
  kind,
}: {
  error: unknown;
  kind: "truck" | "driver";
}) {
  const { t } = useTranslation(["trips"]);
  if (!error) return null;

  const code = errorCode(error);
  const raw = errorMessage(error, t("trips:trip.errors.generic"));
  const title = kind === "truck" ? t("trips:assign.truck_failed") : t("trips:assign.driver_failed");

  if (code === "TRUCK_NOT_COMPLIANT" || code === "DRIVER_NOT_COMPLIANT") {
    const issues = parseComplianceIssues(raw);
    return (
      <Alert variant="destructive" className="text-left">
        <AlertTriangle className="h-4 w-4" />
        <AlertTitle>
          {code === "TRUCK_NOT_COMPLIANT"
            ? t("trips:assign.compliance_title_truck")
            : t("trips:assign.compliance_title_driver")}
        </AlertTitle>
        <AlertDescription className="space-y-2">
          {issues.length > 0 ? (
            <>
              <p>{t("trips:assign.compliance_body")}</p>
              <ul className="list-disc pl-4 space-y-0.5">
                {issues.map((issue) => (
                  <li key={`${issue.itemType}-${issue.reason}`}>
                    <span className="font-semibold">
                      {t(`trips:assign.item_type.${issue.itemType}`, {
                        defaultValue: issue.itemType.replace(/_/g, " "),
                      })}
                    </span>{" "}
                    —{" "}
                    {t(`trips:assign.reason.${issue.reason}`, {
                      defaultValue: issue.reason,
                    })}
                  </li>
                ))}
              </ul>
            </>
          ) : (
            <p>{raw}</p>
          )}
          <Link
            href={COMPLIANCE_CALENDAR_ROUTE}
            className="inline-flex items-center gap-1.5 font-semibold underline underline-offset-2"
          >
            <CalendarClock className="h-3.5 w-3.5" />
            {t("trips:assign.open_calendar")}
            <ChevronRight className="h-3.5 w-3.5" />
          </Link>
        </AlertDescription>
      </Alert>
    );
  }

  const known: Record<string, string> = {
    MISSING_TRUCK_DOCUMENT: t("trips:assign.missing_truck_document"),
    MISSING_DRIVER_DOCUMENTS: t("trips:assign.missing_driver_documents"),
    INVALID_TRUCK_TYPE_FOR_CONTAINER: t("trips:assign.invalid_truck_type"),
    SHIP_ITEM_RESTRICTED_STATUS: t("trips:assign.already_assigned"),
  };

  return (
    <Alert variant="destructive" className="text-left">
      <AlertTriangle className="h-4 w-4" />
      <AlertTitle>{title}</AlertTitle>
      <AlertDescription>
        <p>{(code && known[code]) || raw}</p>
        {code && known[code] && raw && <p className="text-xs opacity-80 mt-1">{raw}</p>}
      </AlertDescription>
    </Alert>
  );
}
