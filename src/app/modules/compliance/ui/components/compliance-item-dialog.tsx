"use client";

import { useEffect, useMemo } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { useTranslation } from "react-i18next";
import type { TFunction } from "i18next";
import { toast } from "sonner";
import { Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Field, NativeSelect, Textarea } from "@/app/modules/home/ui/components/form-bits";
import { isApiError } from "@/app/modules/home/server/api-fetch";
import { isoDay } from "@/app/modules/home/ui/lib/display";
import {
  COMPLIANCE_ENTITY_TYPES,
  COMPLIANCE_ITEM_TYPES,
  ITEM_TYPES_BY_ENTITY,
  useCreateComplianceItem,
  useUpdateComplianceItem,
  type ComplianceEntityType,
  type ComplianceItem,
  type ComplianceItemType,
} from "../../server/compliance";
import { useEntityOptions } from "../../server/entity-options";

export function complianceErrorMessage(t: TFunction, err: unknown): string {
  if (isApiError(err)) {
    if (err.code === "COMPLIANCE_ITEM_SYNCED") return t("compliance:errors.synced");
    if (err.code === "COMPLIANCE_ENTITY_NOT_FOUND") return t("compliance:errors.entity_not_found");
    return err.message;
  }
  return err instanceof Error ? err.message : t("compliance:errors.generic");
}

/**
 * Add (no `item`) or edit (with `item`) a manual compliance item.
 * `defaults` pre-selects the entity, e.g. from a truck or driver detail page.
 */
export function ComplianceItemDialog({
  open,
  onOpenChange,
  item,
  defaults,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  item?: ComplianceItem | null;
  defaults?: { entity_type: ComplianceEntityType; entity_id?: number };
}) {
  const { t } = useTranslation(["compliance"]);
  const isEdit = !!item;
  const create = useCreateComplianceItem();
  const update = useUpdateComplianceItem();

  const schema = useMemo(
    () =>
      z
        .object({
          entity_type: z.enum(COMPLIANCE_ENTITY_TYPES),
          entity_id: z.string(),
          item_type: z.enum(COMPLIANCE_ITEM_TYPES),
          expires_at: z.string().min(1, t("compliance:form.errors.expires_required")),
          title: z.string().max(255, t("compliance:form.errors.too_long")),
          reference_number: z.string().max(100, t("compliance:form.errors.too_long")),
          notes: z.string().max(4000, t("compliance:form.errors.too_long")),
        })
        .refine((v) => isEdit || v.entity_type === "organization" || v.entity_id !== "", {
          path: ["entity_id"],
          message: t("compliance:form.errors.entity_required"),
        }),
    [t, isEdit],
  );
  type FormValues = z.infer<typeof schema>;

  const initial: FormValues = useMemo(
    () => ({
      entity_type: item?.entity_type ?? defaults?.entity_type ?? "truck",
      entity_id: item ? String(item.entity_id) : defaults?.entity_id ? String(defaults.entity_id) : "",
      item_type: item?.item_type ?? ITEM_TYPES_BY_ENTITY[defaults?.entity_type ?? "truck"][0],
      expires_at: item ? isoDay(new Date(item.expires_at)) : "",
      title: item?.title ?? "",
      reference_number: item?.reference_number ?? "",
      notes: item?.notes ?? "",
    }),
    [item, defaults],
  );

  const form = useForm<FormValues>({ resolver: zodResolver(schema), defaultValues: initial });
  const { register, handleSubmit, watch, setValue, reset, formState } = form;

  useEffect(() => {
    if (open) reset(initial);
  }, [open, initial, reset]);

  const entityType = watch("entity_type");
  const lockedEntity = isEdit || !!defaults?.entity_id;
  const options = useEntityOptions(entityType, open && !lockedEntity);

  const busy = create.isPending || update.isPending;

  const onSubmit = handleSubmit((v) => {
    // Noon UTC keeps the chosen calendar day in every timezone.
    const expires = `${v.expires_at}T12:00:00Z`;
    const common = {
      item_type: v.item_type as ComplianceItemType,
      expires_at: expires,
      title: v.title.trim() || null,
      reference_number: v.reference_number.trim() || null,
      notes: v.notes.trim() || null,
    };
    const onError = (e: unknown) => toast.error(complianceErrorMessage(t, e));
    if (isEdit && item) {
      update.mutate(
        { id: item.id, payload: common },
        {
          onSuccess: () => {
            toast.success(t("compliance:form.updated"));
            onOpenChange(false);
          },
          onError,
        },
      );
    } else {
      create.mutate(
        {
          ...common,
          entity_type: v.entity_type,
          entity_id: v.entity_type === "organization" ? null : Number(v.entity_id),
        },
        {
          onSuccess: () => {
            toast.success(t("compliance:form.created"));
            onOpenChange(false);
          },
          onError,
        },
      );
    }
  });

  return (
    <Dialog open={open} onOpenChange={(o) => !busy && onOpenChange(o)}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{isEdit ? t("compliance:form.edit_title") : t("compliance:form.add_title")}</DialogTitle>
          <DialogDescription>{t("compliance:form.subtitle")}</DialogDescription>
        </DialogHeader>
        <form onSubmit={onSubmit} className="space-y-4" noValidate>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <Field label={t("compliance:form.entity_type")} htmlFor="ci-entity-type">
              <NativeSelect
                id="ci-entity-type"
                disabled={lockedEntity || busy}
                {...register("entity_type", {
                  onChange: (e) => {
                    const et = e.target.value as ComplianceEntityType;
                    setValue("entity_id", "");
                    setValue("item_type", ITEM_TYPES_BY_ENTITY[et][0]);
                  },
                })}
              >
                {COMPLIANCE_ENTITY_TYPES.map((e) => (
                  <option key={e} value={e}>
                    {t(`compliance:entity_types.${e}`)}
                  </option>
                ))}
              </NativeSelect>
            </Field>

            {entityType !== "organization" && (
              <Field
                label={t(`compliance:form.entity_label.${entityType}`)}
                htmlFor="ci-entity-id"
                error={formState.errors.entity_id?.message}
              >
                {lockedEntity ? (
                  <Input
                    id="ci-entity-id"
                    disabled
                    value={item?.entity_label || `#${item?.entity_id ?? defaults?.entity_id ?? ""}`}
                  />
                ) : (
                  <NativeSelect
                    id="ci-entity-id"
                    disabled={busy || options.isLoading}
                    aria-invalid={!!formState.errors.entity_id}
                    {...register("entity_id")}
                  >
                    <option value="">
                      {options.isLoading ? t("compliance:form.loading") : t("compliance:form.choose")}
                    </option>
                    {(options.data ?? []).map((o) => (
                      <option key={o.id} value={String(o.id)}>
                        {o.label}
                      </option>
                    ))}
                  </NativeSelect>
                )}
              </Field>
            )}

            <Field label={t("compliance:form.item_type")} htmlFor="ci-item-type">
              <NativeSelect id="ci-item-type" disabled={busy} {...register("item_type")}>
                {COMPLIANCE_ITEM_TYPES.map((it) => (
                  <option key={it} value={it}>
                    {t(`compliance:item_types.${it}`)}
                  </option>
                ))}
              </NativeSelect>
            </Field>

            <Field label={t("compliance:form.expires_at")} htmlFor="ci-expires" error={formState.errors.expires_at?.message}>
              <Input
                id="ci-expires"
                type="date"
                disabled={busy}
                aria-invalid={!!formState.errors.expires_at}
                {...register("expires_at")}
              />
            </Field>

            <Field label={t("compliance:form.title")} htmlFor="ci-title" error={formState.errors.title?.message}>
              <Input id="ci-title" disabled={busy} placeholder={t("compliance:form.title_ph")} {...register("title")} />
            </Field>

            <Field
              label={t("compliance:form.reference")}
              htmlFor="ci-ref"
              error={formState.errors.reference_number?.message}
            >
              <Input id="ci-ref" disabled={busy} {...register("reference_number")} />
            </Field>
          </div>

          <Field label={t("compliance:form.notes")} htmlFor="ci-notes" error={formState.errors.notes?.message}>
            <Textarea id="ci-notes" rows={3} disabled={busy} {...register("notes")} />
          </Field>

          <DialogFooter className="flex-col-reverse gap-2 sm:flex-row">
            <Button type="button" variant="outline" disabled={busy} onClick={() => onOpenChange(false)}>
              {t("compliance:form.cancel")}
            </Button>
            <Button type="submit" disabled={busy} className="gap-2">
              {busy && <Loader2 className="h-4 w-4 animate-spin" />}
              {isEdit ? t("compliance:form.save") : t("compliance:form.add")}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
