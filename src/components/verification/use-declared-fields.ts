"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  declaredFieldWarnings,
  hasDeclaredFields,
  initialDeclaredValues,
  toDeclaredFieldsPayload,
  validateDeclaredFields,
  type DeclaredFieldMessages,
  type DeclaredValues,
} from "./declared-fields";

/**
 * Local state for the declared-fields part of an upload form.
 *
 * - Re-initialises when the document type changes.
 * - Fills still-empty fields from `defaults` when they arrive later
 *   (e.g. the truck or organization query finishes after the modal opened).
 * - `validate()` returns the `declared_fields` payload, or `null` and shows
 *   errors. For doc types without declared fields it returns `undefined`.
 */
export function useDeclaredFields(
  docType: string,
  defaults?: Partial<DeclaredValues> | null,
) {
  const defaultsJson = JSON.stringify(defaults ?? {});
  const [values, setValues] = useState<DeclaredValues>(() =>
    initialDeclaredValues(docType, defaults),
  );
  const [errors, setErrors] = useState<DeclaredFieldMessages>({});
  const [initialisedFor, setInitialisedFor] = useState(docType);

  // Document type changed: start from the defaults for the new type.
  if (initialisedFor !== docType) {
    setInitialisedFor(docType);
    setValues(
      initialDeclaredValues(
        docType,
        JSON.parse(defaultsJson) as Partial<DeclaredValues>,
      ),
    );
    setErrors({});
  }

  // Defaults arrived/changed: only fill fields the user left empty.
  useEffect(() => {
    const parsed = JSON.parse(defaultsJson) as Partial<DeclaredValues>;
    setValues((prev) => {
      let changed = false;
      const next = { ...prev };
      for (const [key, value] of Object.entries(parsed)) {
        if (key in next && !next[key] && value) {
          next[key] = String(value);
          changed = true;
        }
      }
      return changed ? next : prev;
    });
  }, [defaultsJson]);

  const setValue = useCallback((key: string, value: string) => {
    setValues((prev) => ({ ...prev, [key]: value }));
    setErrors((prev) => {
      if (!prev[key]) return prev;
      const next = { ...prev };
      delete next[key];
      return next;
    });
  }, []);

  const warnings = useMemo(
    () =>
      hasDeclaredFields(docType) ? declaredFieldWarnings(docType, values) : {},
    [docType, values],
  );

  const validate = useCallback(():
    | Record<string, string>
    | null
    | undefined => {
    if (!hasDeclaredFields(docType)) return undefined;
    const found = validateDeclaredFields(docType, values);
    setErrors(found);
    if (Object.keys(found).length > 0) return null;
    return toDeclaredFieldsPayload(docType, values);
  }, [docType, values]);

  const reset = useCallback(() => {
    setValues(
      initialDeclaredValues(
        docType,
        JSON.parse(defaultsJson) as Partial<DeclaredValues>,
      ),
    );
    setErrors({});
  }, [docType, defaultsJson]);

  const defaultValues = useMemo(
    () => JSON.parse(defaultsJson) as Partial<DeclaredValues>,
    [defaultsJson],
  );

  return {
    values,
    errors,
    warnings,
    defaults: defaultValues,
    setValue,
    validate,
    reset,
  };
}

export type DeclaredFieldsState = ReturnType<typeof useDeclaredFields>;
