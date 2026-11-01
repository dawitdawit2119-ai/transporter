"use client";

import { useTranslation } from "react-i18next";
import { AlertTriangle, ClipboardList } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";
import {
  DECLARED_FIELD_DEFS,
  hasDeclaredFields,
  type DeclaredFieldDef,
} from "./declared-fields";
import type { DeclaredFieldsState } from "./use-declared-fields";

interface DeclaredFieldsSectionProps {
  docType: string;
  state: DeclaredFieldsState;
  disabled?: boolean;
  /** Prefix for input ids (several forms can be mounted at once). */
  idPrefix?: string;
  className?: string;
}

function inputProps(
  def: DeclaredFieldDef,
): React.InputHTMLAttributes<HTMLInputElement> {
  switch (def.kind) {
    case "date":
      return { type: "date" };
    case "tin":
      return { inputMode: "numeric", maxLength: 10, autoComplete: "off" };
    case "vin":
      return { maxLength: 17, autoComplete: "off", className: "uppercase font-mono" };
    default:
      return { autoComplete: "off" };
  }
}

/**
 * The "document details" fields the uploader types from the document
 * (contract §2). Renders nothing for doc types without declared fields.
 */
export function DeclaredFieldsSection({
  docType,
  state,
  disabled,
  idPrefix = "declared",
  className,
}: DeclaredFieldsSectionProps) {
  const { t } = useTranslation(["organization"]);
  if (!hasDeclaredFields(docType)) return null;

  return (
    <div
      className={cn(
        "rounded-xl border border-border/60 bg-muted/20 p-4 space-y-3",
        className,
      )}
    >
      <div className="flex items-start gap-2">
        <ClipboardList className="h-4 w-4 mt-0.5 text-brand-primary shrink-0" />
        <div>
          <p className="text-sm font-semibold">
            {t("organization:declared.title")}
          </p>
          <p className="text-[11px] text-muted-foreground leading-snug">
            {t("organization:declared.hint")}
          </p>
        </div>
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        {DECLARED_FIELD_DEFS[docType].map((def) => {
          const id = `${idPrefix}-${def.key}`;
          const value = state.values[def.key] ?? "";
          const error = state.errors[def.key];
          const warning = state.warnings[def.key];
          const defaultValue = state.defaults[def.key];
          const prefilled = !!defaultValue && value === defaultValue;
          const { className: extraClass, ...rest } = inputProps(def);
          return (
            <div
              key={def.key}
              className={cn(
                "space-y-1.5",
                (def.kind === "text" && def.key.endsWith("name")) ||
                  def.kind === "vin"
                  ? "sm:col-span-2"
                  : undefined,
              )}
            >
              <Label htmlFor={id} className="text-xs">
                {t(`organization:declared.fields.${docType}.${def.key}`)}
                {def.required ? (
                  <span className="text-red-500"> *</span>
                ) : (
                  <span className="text-muted-foreground font-normal">
                    {" "}
                    ({t("organization:declared.optional")})
                  </span>
                )}
              </Label>
              <Input
                id={id}
                value={value}
                disabled={disabled}
                placeholder={t(`organization:declared.placeholders.${def.key}`, {
                  defaultValue: "",
                })}
                onChange={(e) => {
                  let next = e.target.value;
                  if (def.kind === "tin") next = next.replace(/\D/g, "");
                  if (def.kind === "vin") next = next.toUpperCase();
                  state.setValue(def.key, next);
                }}
                aria-invalid={!!error}
                className={cn("h-10 rounded-lg", extraClass, error && "border-red-500")}
                {...rest}
              />
              {error ? (
                <p className="text-[11px] text-red-500">{t(error)}</p>
              ) : warning ? (
                <p className="text-[11px] text-amber-600 flex items-start gap-1">
                  <AlertTriangle className="h-3 w-3 mt-0.5 shrink-0" />
                  <span>{t(warning)}</span>
                </p>
              ) : prefilled ? (
                <p className="text-[10px] text-muted-foreground">
                  {t("organization:declared.prefilled")}
                </p>
              ) : null}
            </div>
          );
        })}
      </div>
    </div>
  );
}
