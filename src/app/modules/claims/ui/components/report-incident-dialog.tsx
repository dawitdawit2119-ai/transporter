"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { useTranslation } from "react-i18next";
import { toast } from "sonner";
import { Loader2, LocateFixed, X } from "lucide-react";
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
import {
  claimsApi,
  INCIDENT_SEVERITIES,
  INCIDENT_TYPES,
  useMyShipItemOptions,
  useReportIncident,
  type IncidentSeverity,
  type IncidentType,
} from "../../server/claims";
import { FilePicker } from "./file-picker";
import { uploadFiles } from "./incident-attachments";

function localNow(): string {
  const d = new Date();
  d.setMinutes(d.getMinutes() - d.getTimezoneOffset());
  return d.toISOString().slice(0, 16);
}

export function incidentDetailHref(id: number) {
  return `/claims/incident?id=${id}`;
}

/**
 * Report an incident on one of my ship items. Pass `shipId` + `shipItemId` to lock the item
 * (e.g. from the ship detail page); otherwise the form shows a picker of my recent ship items.
 */
export function ReportIncidentDialog({
  open,
  onOpenChange,
  shipId,
  shipItemId,
  navigateOnSuccess = true,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  shipId?: number;
  shipItemId?: number;
  navigateOnSuccess?: boolean;
}) {
  const { t } = useTranslation(["claims"]);
  const router = useRouter();
  const report = useReportIncident();
  const locked = !!shipId && !!shipItemId;
  const options = useMyShipItemOptions(open && !locked);
  const [files, setFiles] = useState<File[]>([]);
  const [coords, setCoords] = useState<{ lat: number; lng: number } | null>(null);
  const [locating, setLocating] = useState(false);
  const [uploading, setUploading] = useState(false);

  const schema = useMemo(
    () =>
      z.object({
        item: z.string().min(1, t("claims:report.errors.item_required")),
        type: z.enum(INCIDENT_TYPES),
        severity: z.enum(INCIDENT_SEVERITIES),
        title: z.string().max(255, t("claims:report.errors.too_long")),
        description: z.string().max(2000, t("claims:report.errors.too_long")),
        occurred_at: z
          .string()
          .refine((v) => !v || new Date(v).getTime() <= Date.now() + 60_000, t("claims:report.errors.future")),
        location_description: z.string().max(500, t("claims:report.errors.too_long")),
      }),
    [t],
  );
  type FormValues = z.infer<typeof schema>;

  const defaults = useMemo<FormValues>(
    () => ({
      item: locked ? `${shipId}:${shipItemId}` : "",
      type: "breakdown",
      severity: "medium",
      title: "",
      description: "",
      occurred_at: localNow(),
      location_description: "",
    }),
    [locked, shipId, shipItemId],
  );

  const { register, handleSubmit, reset, formState } = useForm<FormValues>({ resolver: zodResolver(schema), defaultValues: defaults });

  useEffect(() => {
    if (open) {
      reset(defaults);
      setFiles([]);
      setCoords(null);
    }
  }, [open, defaults, reset]);

  const busy = report.isPending || uploading;

  const locate = () => {
    if (!navigator.geolocation) {
      toast.error(t("claims:report.location_unavailable"));
      return;
    }
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setCoords({ lat: Number(pos.coords.latitude.toFixed(6)), lng: Number(pos.coords.longitude.toFixed(6)) });
        setLocating(false);
      },
      () => {
        toast.error(t("claims:report.location_denied"));
        setLocating(false);
      },
      { enableHighAccuracy: true, timeout: 15_000 },
    );
  };

  const onSubmit = handleSubmit((v) => {
    const [sid, iid] = v.item.split(":").map(Number);
    report.mutate(
      {
        ship_id: sid,
        ship_item_id: iid,
        type: v.type as IncidentType,
        severity: v.severity as IncidentSeverity,
        title: v.title.trim() || null,
        description: v.description.trim() || null,
        occurred_at: v.occurred_at ? new Date(v.occurred_at).toISOString() : null,
        location_description: v.location_description.trim() || null,
        latitude: coords?.lat ?? null,
        longitude: coords?.lng ?? null,
      },
      {
        onSuccess: async (incident) => {
          if (files.length) {
            setUploading(true);
            const { ok, failed } = await uploadFiles(
              ({ file }) => claimsApi.uploadAttachment(incident.id, file),
              files,
              t,
            );
            setUploading(false);
            if (failed.length) toast.error(t("claims:report.some_uploads_failed", { count: failed.length }));
            else if (ok) toast.success(t("claims:attachments.uploaded", { count: ok }));
          }
          toast.success(t("claims:report.reported"));
          onOpenChange(false);
          if (navigateOnSuccess) router.push(incidentDetailHref(incident.id));
        },
        onError: (e) => {
          if (isApiError(e) && e.status === 404) toast.error(t("claims:report.errors.item_not_found"));
          else toast.error(e.message);
        },
      },
    );
  });

  return (
    <Dialog open={open} onOpenChange={(o) => !busy && onOpenChange(o)}>
      <DialogContent className="max-h-[92vh] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{t("claims:report.title")}</DialogTitle>
          <DialogDescription>{t("claims:report.subtitle")}</DialogDescription>
        </DialogHeader>
        <form onSubmit={onSubmit} className="space-y-4" noValidate>
          {!locked && (
            <Field label={t("claims:report.ship_item")} htmlFor="ri-item" error={formState.errors.item?.message}>
              <NativeSelect id="ri-item" disabled={busy || options.isLoading} aria-invalid={!!formState.errors.item} {...register("item")}>
                <option value="">{options.isLoading ? t("claims:report.loading") : t("claims:report.choose_item")}</option>
                {(options.data ?? []).map((o) => (
                  <option key={o.ship_item_id} value={`${o.ship_id}:${o.ship_item_id}`}>
                    {o.label}
                  </option>
                ))}
              </NativeSelect>
            </Field>
          )}
          {locked && (
            <p className="rounded-md bg-muted px-3 py-2 text-xs">
              {t("claims:report.locked_item", { ship: shipId, item: shipItemId })}
            </p>
          )}

          <div className="grid grid-cols-2 gap-3">
            <Field label={t("claims:report.type")} htmlFor="ri-type">
              <NativeSelect id="ri-type" disabled={busy} {...register("type")}>
                {INCIDENT_TYPES.map((x) => (
                  <option key={x} value={x}>
                    {t(`claims:incident_types.${x}`)}
                  </option>
                ))}
              </NativeSelect>
            </Field>
            <Field label={t("claims:report.severity")} htmlFor="ri-sev">
              <NativeSelect id="ri-sev" disabled={busy} {...register("severity")}>
                {INCIDENT_SEVERITIES.map((x) => (
                  <option key={x} value={x}>
                    {t(`claims:severities.${x}`)}
                  </option>
                ))}
              </NativeSelect>
            </Field>
          </div>

          <Field label={t("claims:report.title_label")} htmlFor="ri-title" error={formState.errors.title?.message}>
            <Input id="ri-title" disabled={busy} placeholder={t("claims:report.title_ph")} {...register("title")} />
          </Field>

          <Field label={t("claims:report.description")} htmlFor="ri-desc" error={formState.errors.description?.message}>
            <Textarea id="ri-desc" rows={3} disabled={busy} placeholder={t("claims:report.description_ph")} {...register("description")} />
          </Field>

          <Field label={t("claims:report.occurred_at")} htmlFor="ri-when" error={formState.errors.occurred_at?.message}>
            <Input id="ri-when" type="datetime-local" max={localNow()} disabled={busy} {...register("occurred_at")} />
          </Field>

          <Field label={t("claims:report.location")} htmlFor="ri-loc" error={formState.errors.location_description?.message}>
            <Input id="ri-loc" disabled={busy} placeholder={t("claims:report.location_ph")} {...register("location_description")} />
          </Field>
          <div className="flex flex-wrap items-center gap-2">
            <Button type="button" variant="outline" size="sm" className="gap-2" disabled={busy || locating} onClick={locate}>
              {locating ? <Loader2 className="h-4 w-4 animate-spin" /> : <LocateFixed className="h-4 w-4" />}
              {t("claims:report.use_location")}
            </Button>
            {coords && (
              <span className="inline-flex items-center gap-1 rounded-full bg-muted px-2 py-1 font-mono text-[11px]">
                {coords.lat}, {coords.lng}
                <button type="button" aria-label={t("claims:report.clear_location")} onClick={() => setCoords(null)}>
                  <X className="h-3 w-3" />
                </button>
              </span>
            )}
          </div>

          <div className="space-y-1.5">
            <p className="text-xs font-medium">{t("claims:report.photos")}</p>
            <FilePicker files={files} onChange={setFiles} disabled={busy} />
          </div>

          <DialogFooter className="flex-col-reverse gap-2 sm:flex-row">
            <Button type="button" variant="outline" disabled={busy} onClick={() => onOpenChange(false)}>
              {t("claims:report.cancel")}
            </Button>
            <Button type="submit" disabled={busy} className="gap-2">
              {busy && <Loader2 className="h-4 w-4 animate-spin" />}
              {uploading ? t("claims:report.uploading") : t("claims:report.submit")}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

/** Button + dialog. Embed on a ship / ship item: `<ReportIncidentButton shipId={..} shipItemId={..} />`. */
export function ReportIncidentButton({
  shipId,
  shipItemId,
  label,
  size = "sm",
  variant = "outline",
  className,
}: {
  shipId?: number;
  shipItemId?: number;
  label?: string;
  size?: "sm" | "default";
  variant?: "outline" | "default" | "destructive";
  className?: string;
}) {
  const { t } = useTranslation(["claims"]);
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button size={size} variant={variant} className={className} onClick={() => setOpen(true)}>
        {label ?? t("claims:report.button")}
      </Button>
      <ReportIncidentDialog open={open} onOpenChange={setOpen} shipId={shipId} shipItemId={shipItemId} />
    </>
  );
}
