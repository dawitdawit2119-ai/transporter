"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useTranslation } from "react-i18next";
import { toast } from "sonner";
import {
  AlertCircle,
  Check,
  Download,
  FileText,
  Image as ImageIcon,
  Loader2,
  MessageCircle,
  X,
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Label } from "@/components/ui/label";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { cn } from "@/lib/utils";
import { formatDateTime } from "@/lib/format";
import { useShip } from "@/hooks/use-ships";
import { ShipItemDocumentTypeEnum, type Container } from "@/types/ship";
import { errorMessage } from "@/app/modules/shipments/server/lib/action-error";
import { saveBlob } from "@/app/modules/shipments/server/lib/blob";
import {
  useReviewTelegramUpload,
  useTelegramUploadFile,
  useTelegramUploads,
} from "../../server/hooks/use-telegram-uploads";
import type {
  TelegramUpload,
  TelegramUploadStatus,
} from "../../server/api/telegram-uploads.api";

const STATUS_CLASS: Record<TelegramUploadStatus, string> = {
  pending: "bg-amber-500/10 text-amber-700 dark:text-amber-400",
  confirmed: "bg-emerald-500/10 text-emerald-700 dark:text-emerald-400",
  rejected: "bg-red-500/10 text-red-700 dark:text-red-400",
};

const DOC_TYPES = [
  ShipItemDocumentTypeEnum.PROOF_OF_DELIVERY,
  ShipItemDocumentTypeEnum.PROOF_OF_DELIVERY_OF_DOCUMENT,
  ShipItemDocumentTypeEnum.CONTAINER_INTERCHANGE_DOCUMENT,
] as const;

function docTypeKey(type?: string | null) {
  switch (type) {
    case ShipItemDocumentTypeEnum.PROOF_OF_DELIVERY_OF_DOCUMENT:
      return "pod:telegram.doc_type.pod_of_document";
    case ShipItemDocumentTypeEnum.CONTAINER_INTERCHANGE_DOCUMENT:
      return "pod:telegram.doc_type.interchange";
    default:
      return "pod:telegram.doc_type.pod";
  }
}

function FilePreview({ upload }: { upload: TelegramUpload }) {
  const { t } = useTranslation(["pod"]);
  const { url, blob, isLoading, error } = useTelegramUploadFile(upload.id, true);
  const isPdf = (upload.mime_type || blob?.type || "").includes("pdf");

  if (isLoading) return <Skeleton className="h-64 w-full rounded-lg" />;
  if (error || !url) {
    return (
      <div className="flex h-40 flex-col items-center justify-center gap-2 rounded-lg border border-dashed text-center text-sm text-muted-foreground p-4">
        <AlertCircle className="h-5 w-5" />
        {t("pod:telegram.preview_error")}
        {error && <span className="text-xs">{errorMessage(error)}</span>}
      </div>
    );
  }
  return (
    <div className="space-y-2">
      {isPdf ? (
        <iframe src={url} title={`pod-${upload.id}`} className="h-[55vh] w-full rounded-lg border" />
      ) : (
        // eslint-disable-next-line @next/next/no-img-element -- object URL of a proxied file
        <img src={url} alt={upload.caption || `POD ${upload.id}`} className="max-h-[55vh] w-full rounded-lg border object-contain bg-muted/30" />
      )}
      {blob && (
        <Button
          variant="ghost"
          size="sm"
          className="h-8 text-xs"
          onClick={() =>
            saveBlob(blob, `pod_${upload.ship_item_id}_${upload.id}.${isPdf ? "pdf" : "jpg"}`, blob.type)
          }
        >
          <Download className="h-3.5 w-3.5 mr-1" />
          {t("pod:telegram.download")}
        </Button>
      )}
    </div>
  );
}

function ReviewDialog({
  upload,
  onClose,
}: {
  upload: TelegramUpload | null;
  onClose: () => void;
}) {
  const { t } = useTranslation(["pod", "common"]);
  const review = useReviewTelegramUpload();
  const [mode, setMode] = useState<"confirm" | "reject" | null>(null);
  const [docType, setDocType] = useState<string>(ShipItemDocumentTypeEnum.PROOF_OF_DELIVERY);
  const [containerId, setContainerId] = useState<string>("");
  const [note, setNote] = useState("");

  // containers of this trip, for container-level documents
  const { data: ship } = useShip(upload?.ship_id ?? "");
  const containers: Container[] = useMemo(() => {
    const item = ship?.ship_items?.find((i) => i.id === upload?.ship_item_id);
    return item?.containers || (item?.container ? [item.container] : []);
  }, [ship, upload?.ship_item_id]);
  const returning = containers.filter((c) => c.is_returning);
  const needsContainer = docType === ShipItemDocumentTypeEnum.CONTAINER_INTERCHANGE_DOCUMENT;

  const reset = () => {
    setMode(null);
    setDocType(ShipItemDocumentTypeEnum.PROOF_OF_DELIVERY);
    setContainerId("");
    setNote("");
    review.reset();
  };

  const close = () => {
    reset();
    onClose();
  };

  if (!upload) return null;
  const pending = upload.status === "pending";

  const submit = () => {
    if (!mode) return;
    review.mutate(
      {
        id: upload.id,
        body:
          mode === "confirm"
            ? {
                status: "confirmed",
                note: note.trim() || null,
                document_type: docType,
                container_id: needsContainer && containerId ? Number(containerId) : null,
              }
            : { status: "rejected", note: note.trim() || null },
      },
      {
        onSuccess: () => {
          toast.success(mode === "confirm" ? t("pod:telegram.confirmed_toast") : t("pod:telegram.rejected_toast"));
          close();
        },
      },
    );
  };

  return (
    <Dialog open={!!upload} onOpenChange={(open) => !open && close()}>
      <DialogContent className="w-[95vw] sm:max-w-2xl max-h-[92vh] overflow-y-auto rounded-2xl">
        <DialogHeader>
          <DialogTitle>{t("pod:telegram.review_title", { id: upload.ship_item_id })}</DialogTitle>
          <DialogDescription>
            {t("pod:telegram.sent_at", { date: formatDateTime(upload.created_at) })}
            {upload.from_driver_id != null && ` · ${t("pod:telegram.driver_n", { id: upload.from_driver_id })}`}
          </DialogDescription>
        </DialogHeader>

        {upload.caption && (
          <p className="rounded-md bg-muted/50 px-3 py-2 text-sm">
            <MessageCircle className="inline h-3.5 w-3.5 mr-1.5 text-muted-foreground" />
            {upload.caption}
          </p>
        )}

        <FilePreview upload={upload} />

        {pending && mode === "confirm" && (
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="grid gap-1.5">
              <Label>{t("pod:telegram.save_as")}</Label>
              <Select
                value={docType}
                onValueChange={(value) => {
                  setDocType(value);
                  // interchange documents count per returning container: preselect one
                  if (
                    value === ShipItemDocumentTypeEnum.CONTAINER_INTERCHANGE_DOCUMENT &&
                    !containerId &&
                    returning[0]
                  ) {
                    setContainerId(String(returning[0].id));
                  }
                }}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {DOC_TYPES.map((type) => (
                    <SelectItem
                      key={type}
                      value={type}
                      disabled={
                        type === ShipItemDocumentTypeEnum.CONTAINER_INTERCHANGE_DOCUMENT &&
                        containers.length > 0 &&
                        returning.length === 0
                      }
                    >
                      {t(docTypeKey(type))}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            {needsContainer && (
              <div className="grid gap-1.5">
                <Label>{t("pod:telegram.container")}</Label>
                <Select value={containerId} onValueChange={setContainerId}>
                  <SelectTrigger>
                    <SelectValue placeholder={t("pod:telegram.all_returning")} />
                  </SelectTrigger>
                  <SelectContent>
                    {returning.map((c) => (
                      <SelectItem key={c.id} value={String(c.id)}>
                        {c.container_number}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <p className="text-[11px] text-muted-foreground">{t("pod:telegram.container_hint")}</p>
              </div>
            )}
          </div>
        )}

        {pending && mode && (
          <textarea
            value={note}
            onChange={(e) => setNote(e.target.value)}
            maxLength={500}
            rows={2}
            placeholder={
              mode === "reject" ? t("pod:telegram.reject_note_placeholder") : t("pod:telegram.note_placeholder")
            }
            className="w-full rounded-md border border-input bg-transparent px-3 py-2 text-sm outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
          />
        )}

        {review.isError && (
          <p className="text-sm text-destructive">
            {errorMessage(review.error, t("pod:telegram.review_error"))}
          </p>
        )}

        {!pending && (
          <p className="text-sm text-muted-foreground">
            {t(`pod:telegram.status.${upload.status}`)}
            {upload.reviewed_at && ` · ${formatDateTime(upload.reviewed_at)}`}
            {upload.review_note && ` — ${upload.review_note}`}
          </p>
        )}

        <DialogFooter className="flex flex-col-reverse sm:flex-row gap-2">
          {!pending ? (
            <Button variant="outline" onClick={close}>
              {t("pod:telegram.close")}
            </Button>
          ) : mode === null ? (
            <>
              <Button variant="outline" className="text-destructive" onClick={() => setMode("reject")}>
                <X className="h-4 w-4 mr-1.5" />
                {t("pod:telegram.reject")}
              </Button>
              <Button onClick={() => setMode("confirm")}>
                <Check className="h-4 w-4 mr-1.5" />
                {t("pod:telegram.confirm")}
              </Button>
            </>
          ) : (
            <>
              <Button variant="outline" onClick={() => setMode(null)} disabled={review.isPending}>
                {t("common:buttons.cancel")}
              </Button>
              <Button
                variant={mode === "reject" ? "destructive" : "default"}
                onClick={submit}
                disabled={review.isPending}
              >
                {review.isPending && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}
                {mode === "confirm" ? t("pod:telegram.confirm_submit") : t("pod:telegram.reject_submit")}
              </Button>
            </>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

/** POD photos drivers sent via Telegram: preview, then confirm (creates the document) or reject. */
export function TelegramUploadsReview() {
  const { t } = useTranslation(["pod"]);
  const [status, setStatus] = useState<TelegramUploadStatus | "all">("pending");
  const [selected, setSelected] = useState<TelegramUpload | null>(null);
  const { data, isLoading, isError, error, refetch } = useTelegramUploads({
    status: status === "all" ? undefined : status,
    per_page: 50,
  });
  const uploads = data?.items ?? [];

  return (
    <Card className="border border-border bg-card">
      <CardHeader className="pb-2">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div>
            <CardTitle className="flex items-center gap-2 text-sm font-semibold">
              <MessageCircle className="h-4 w-4 text-sky-600" />
              {t("pod:telegram.title")}
              {status === "pending" && (data?.total ?? 0) > 0 && (
                <span className="rounded-full bg-amber-500/10 px-2 py-0.5 text-[10px] font-bold text-amber-700 dark:text-amber-400">
                  {data?.total}
                </span>
              )}
            </CardTitle>
            <p className="text-xs text-muted-foreground mt-0.5">{t("pod:telegram.subtitle")}</p>
          </div>
          <div className="inline-flex flex-wrap rounded-lg border border-border p-0.5 text-xs">
            {(["pending", "confirmed", "rejected", "all"] as const).map((s) => (
              <button
                key={s}
                type="button"
                onClick={() => setStatus(s)}
                className={cn(
                  "rounded-md px-2.5 py-1 font-medium",
                  status === s ? "bg-primary text-primary-foreground" : "text-muted-foreground",
                )}
              >
                {t(`pod:telegram.filter.${s}`)}
              </button>
            ))}
          </div>
        </div>
      </CardHeader>
      <CardContent>
        {isLoading ? (
          <div className="grid gap-2 sm:grid-cols-2">
            <Skeleton className="h-16 w-full" />
            <Skeleton className="h-16 w-full" />
          </div>
        ) : isError ? (
          <div className="flex items-center justify-between gap-2 text-sm text-destructive">
            <span>
              {t("pod:telegram.load_error")} {error?.message ? `(${error.message})` : ""}
            </span>
            <Button size="sm" variant="outline" onClick={() => refetch()}>
              {t("pod:telegram.retry")}
            </Button>
          </div>
        ) : uploads.length === 0 ? (
          <p className="py-2 text-sm text-muted-foreground">
            {status === "pending" ? t("pod:telegram.empty_pending") : t("pod:telegram.empty")}
          </p>
        ) : (
          <ul className="grid gap-2 sm:grid-cols-2">
            {uploads.map((u) => {
              const isPdf = (u.mime_type || "").includes("pdf");
              return (
                <li key={u.id}>
                  <button
                    type="button"
                    onClick={() => setSelected(u)}
                    className="flex w-full items-center gap-3 rounded-lg border border-border p-3 text-left hover:bg-muted/40 transition-colors"
                  >
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-sky-500/10 text-sky-600">
                      {isPdf ? <FileText className="h-5 w-5" /> : <ImageIcon className="h-5 w-5" />}
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-semibold">
                        {t("pod:telegram.trip_ship", { item: u.ship_item_id, ship: u.ship_id })}
                      </p>
                      <p className="truncate text-xs text-muted-foreground">
                        {u.caption || t(docTypeKey(u.document_type))}
                      </p>
                      <p className="text-[10px] text-muted-foreground">{formatDateTime(u.created_at)}</p>
                    </div>
                    <span className={cn("rounded-full px-2 py-0.5 text-[10px] font-semibold", STATUS_CLASS[u.status])}>
                      {t(`pod:telegram.status.${u.status}`)}
                    </span>
                  </button>
                  {u.status === "confirmed" && (
                    <Link
                      href={`/ships/placeholder?id=${u.ship_id}`}
                      className="mt-1 inline-block text-[11px] text-primary hover:underline"
                    >
                      {t("pod:telegram.view_shipment")}
                    </Link>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </CardContent>

      <ReviewDialog upload={selected} onClose={() => setSelected(null)} />
    </Card>
  );
}
