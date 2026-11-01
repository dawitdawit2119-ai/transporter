import { z } from "zod";
import type { VerificationSummary } from "@/components/verification/types";

export const driverDocumentSchema = z.object({
  id: z.number(),

  document_type: z.enum(["driver_id", "driver_license", "other"]),

  // Backend values: pending | approved | in_active | rejected. Kept as a plain
  // string so an unexpected value doesn't make the whole list fail to parse.
  status: z.string().optional().nullable(),

  file_path: z.string().optional().nullable(),

  // backend sends this for viewing
  presigned_url: z.string().optional().nullable(),

  created_at: z.string().optional().nullable(),

  rejection_reason: z.string().optional().nullable(),

  // Verification summary (document-verification contract §5); absent on old uploads.
  verification: z
    .custom<VerificationSummary | null>(
      (v) => v === null || (typeof v === "object" && !Array.isArray(v)),
    )
    .optional(),
});

export type DriverDocument = z.infer<typeof driverDocumentSchema>;
