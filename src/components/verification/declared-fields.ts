/* =====================================================
   Declared fields (contract §2): what the uploader types from the
   document. Sent as ONE multipart field `declared_fields` (JSON string).
   Dates are YYYY-MM-DD.
===================================================== */

import { z } from "zod";

export type DeclaredDocType =
  | "trade_licence"
  | "authorised_contact_person_company_id"
  | "driver_id"
  | "driver_license"
  | "libre";

export type DeclaredFieldKind = "text" | "date" | "tin" | "vin";

export interface DeclaredFieldDef {
  key: string;
  kind: DeclaredFieldKind;
  required: boolean;
}

export const DECLARED_FIELD_DEFS: Record<DeclaredDocType, DeclaredFieldDef[]> =
  {
    trade_licence: [
      { key: "licence_number", kind: "text", required: true },
      { key: "tin", kind: "tin", required: true },
      { key: "registered_name", kind: "text", required: true },
      { key: "expiry_date", kind: "date", required: true },
    ],
    authorised_contact_person_company_id: [
      { key: "id_number", kind: "text", required: true },
      { key: "full_name", kind: "text", required: true },
      { key: "expiry_date", kind: "date", required: false },
    ],
    driver_id: [
      { key: "id_number", kind: "text", required: true },
      { key: "full_name", kind: "text", required: true },
      { key: "expiry_date", kind: "date", required: false },
    ],
    driver_license: [
      { key: "licence_number", kind: "text", required: true },
      { key: "licence_class", kind: "text", required: true },
      { key: "expiry_date", kind: "date", required: true },
    ],
    libre: [
      { key: "plate_number", kind: "text", required: true },
      { key: "vin", kind: "vin", required: true },
      { key: "owner_name", kind: "text", required: true },
    ],
  };

export type DeclaredValues = Record<string, string>;
/** Field key → i18n key (organization namespace). */
export type DeclaredFieldMessages = Record<string, string>;

export function hasDeclaredFields(
  docType: string | null | undefined,
): docType is DeclaredDocType {
  return !!docType && docType in DECLARED_FIELD_DEFS;
}

/** VIN shape: 17 characters, letters/digits, no I, O or Q (ISO 3779). */
export function isVinShapeValid(vin: string): boolean {
  return /^[A-HJ-NPR-Z0-9]{17}$/.test(vin.trim().toUpperCase());
}

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const ERR = {
  required: "organization:declared.errors.required",
  tin: "organization:declared.errors.tin_format",
  date: "organization:declared.errors.date_format",
} as const;

function fieldSchema(def: DeclaredFieldDef) {
  let schema = z.string().trim();
  if (def.required) schema = schema.min(1, ERR.required);
  if (def.kind === "tin") schema = schema.regex(/^\d{10}$/, ERR.tin);
  if (def.kind === "date") {
    schema = schema
      .regex(DATE_RE, ERR.date)
      .refine((v) => !Number.isNaN(Date.parse(v)), ERR.date);
  }
  return def.required ? schema : schema.optional();
}

function schemaFor(docType: DeclaredDocType) {
  const shape: Record<string, z.ZodType> = {};
  for (const def of DECLARED_FIELD_DEFS[docType]) {
    shape[def.key] = fieldSchema(def);
  }
  return z.object(shape);
}

/** Hard errors (block submit), keyed by field, values are i18n keys. */
export function validateDeclaredFields(
  docType: DeclaredDocType,
  values: DeclaredValues,
): DeclaredFieldMessages {
  const input: DeclaredValues = {};
  for (const def of DECLARED_FIELD_DEFS[docType]) {
    const value = values[def.key] ?? "";
    // Empty optional fields are simply not sent.
    if (def.required || value.trim()) input[def.key] = value;
  }
  const result = schemaFor(docType).safeParse(input);
  const errors: DeclaredFieldMessages = {};
  if (!result.success) {
    for (const issue of result.error.issues) {
      const key = String(issue.path[0] ?? "");
      if (key && !errors[key]) {
        errors[key] = issue.message.startsWith("organization:")
          ? issue.message
          : ERR.required;
      }
    }
  }
  return errors;
}

/** Soft warnings (shown, never block): VIN shape, expired / expiring soon. */
export function declaredFieldWarnings(
  docType: DeclaredDocType,
  values: DeclaredValues,
): DeclaredFieldMessages {
  const warnings: DeclaredFieldMessages = {};
  for (const def of DECLARED_FIELD_DEFS[docType]) {
    const value = (values[def.key] ?? "").trim();
    if (!value) continue;
    if (def.kind === "vin" && !isVinShapeValid(value)) {
      warnings[def.key] = "organization:declared.warnings.vin_shape";
    }
    if (def.key === "expiry_date" && DATE_RE.test(value)) {
      const expiry = new Date(`${value}T23:59:59`).getTime();
      const now = Date.now();
      if (expiry < now) {
        warnings[def.key] = "organization:declared.warnings.expired";
      } else if (expiry - now < 30 * 24 * 60 * 60 * 1000) {
        warnings[def.key] = "organization:declared.warnings.expiring_soon";
      }
    }
  }
  return warnings;
}

/** Build the `declared_fields` object: trimmed, empty optional fields dropped. */
export function toDeclaredFieldsPayload(
  docType: DeclaredDocType,
  values: DeclaredValues,
): Record<string, string> {
  const out: Record<string, string> = {};
  for (const def of DECLARED_FIELD_DEFS[docType]) {
    let value = (values[def.key] ?? "").trim();
    if (def.kind === "vin") value = value.toUpperCase().replace(/\s+/g, "");
    if (def.kind === "tin") value = value.replace(/\D/g, "");
    if (value) out[def.key] = value;
  }
  return out;
}

/** Values for a doc type: defaults first, empty strings for the rest. */
export function initialDeclaredValues(
  docType: string,
  defaults?: Partial<DeclaredValues> | null,
): DeclaredValues {
  if (!hasDeclaredFields(docType)) return {};
  const out: DeclaredValues = {};
  for (const def of DECLARED_FIELD_DEFS[docType]) {
    out[def.key] = defaults?.[def.key]?.toString() ?? "";
  }
  return out;
}
