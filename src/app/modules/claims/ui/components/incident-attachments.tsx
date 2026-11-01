"use client";

import { useState } from "react";
import { useTranslation } from "react-i18next";
import type { TFunction } from "i18next";
import { toast } from "sonner";
import { ExternalLink, FileText, Loader2, Trash2, Upload } from "lucide-react";
import { Button } from "@/components/ui/button";
import { openInApp } from "@/lib/utils/open-in-app";
import { isApiError } from "@/app/modules/home/server/api-fetch";
import { ErrorState, ListSkeleton } from "@/app/modules/home/ui/components/state-blocks";
import { formatDateTime } from "@/app/modules/home/ui/lib/display";
import {
  useDeleteIncidentAttachment,
  useIncidentAttachments,
  useUploadIncidentAttachment,
  type IncidentAttachment,
} from "../../server/claims";
import { FilePicker, MAX_ATTACHMENT_MB } from "./file-picker";

function isImage(a: IncidentAttachment) {
  const ext = (a.file_ext || "").toLowerCase().replace(".", "");
  return (a.content_type || "").startsWith("image/") || ["jpg", "jpeg", "png"].includes(ext);
}

/** Upload one file at a time; returns the files that failed. */
export async function uploadFiles(
  upload: (args: { file: File }) => Promise<unknown>,
  files: File[],
  t: TFunction,
): Promise<{ ok: number; failed: File[] }> {
  let ok = 0;
  const failed: File[] = [];
  for (const f of files) {
    if (f.size > MAX_ATTACHMENT_MB * 1024 * 1024) {
      failed.push(f);
      toast.error(`${f.name}: ${t("claims:attachments.too_big", { mb: MAX_ATTACHMENT_MB })}`);
      continue;
    }
    try {
      await upload({ file: f });
      ok += 1;
    } catch (e) {
      failed.push(f);
      const msg =
        isApiError(e) && e.code === "INCIDENT_ATTACHMENT_LIMIT"
          ? t("claims:attachments.limit")
          : isApiError(e) && e.code === "INCIDENT_CLOSED"
            ? t("claims:errors.incident_closed")
            : e instanceof Error
              ? e.message
              : t("claims:errors.upload_failed");
      toast.error(`${f.name}: ${msg}`);
    }
  }
  return { ok, failed };
}

export function IncidentAttachments({
  incidentId,
  canUpload = true,
  myOrganizationId,
}: {
  incidentId: number;
  canUpload?: boolean;
  /** Only attachments uploaded by my organization can be deleted. */
  myOrganizationId?: number | null;
}) {
  const { t } = useTranslation("claims");
  const { data, isLoading, isError, error, refetch } = useIncidentAttachments(incidentId);
  const upload = useUploadIncidentAttachment(incidentId);
  const del = useDeleteIncidentAttachment(incidentId);
  const [files, setFiles] = useState<File[]>([]);
  const [busy, setBusy] = useState(false);

  const uploadAll = async () => {
    setBusy(true);
    const { ok, failed } = await uploadFiles(upload.mutateAsync, files, t);
    setBusy(false);
    setFiles(failed);
    if (ok) toast.success(t("attachments.uploaded", { count: ok }));
  };

  return (
    <div className="space-y-3">
      {isLoading ? (
        <ListSkeleton rows={2} />
      ) : isError ? (
        <ErrorState message={error instanceof Error ? error.message : undefined} onRetry={() => refetch()} />
      ) : !data || data.length === 0 ? (
        <p className="text-xs text-muted-foreground">{t("attachments.none")}</p>
      ) : (
        <ul className="grid grid-cols-2 gap-2 sm:grid-cols-3">
          {data.map((a) => (
            <li key={a.id} className="rounded-lg border border-border/60 overflow-hidden bg-background">
              <button
                type="button"
                className="block w-full"
                disabled={!a.presigned_url}
                onClick={() => a.presigned_url && openInApp(a.presigned_url)}
                aria-label={t("attachments.open")}
              >
                {a.presigned_url && isImage(a) ? (
                  // Presigned S3 URLs: plain <img>, next/image would need remote config
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={a.presigned_url} alt={a.file_name || t("attachments.photo")} loading="lazy" className="h-24 w-full object-cover" />
                ) : (
                  <span className="flex h-24 w-full items-center justify-center bg-muted/50">
                    <FileText className="h-8 w-8 text-muted-foreground" />
                  </span>
                )}
              </button>
              <div className="flex items-center gap-1 px-2 py-1.5">
                <div className="min-w-0 flex-1">
                  <p className="truncate text-[11px] font-medium">{a.file_name || `#${a.id}${a.file_ext}`}</p>
                  <p className="text-[10px] text-muted-foreground">{formatDateTime(a.created_at)}</p>
                </div>
                {a.presigned_url && (
                  <Button
                    variant="ghost"
                    size="icon-sm"
                    className="h-7 w-7"
                    aria-label={t("attachments.open")}
                    onClick={() => openInApp(a.presigned_url!)}
                  >
                    <ExternalLink className="h-3.5 w-3.5" />
                  </Button>
                )}
                {canUpload && (myOrganizationId == null || a.uploaded_by_organization_id === myOrganizationId) && (
                  <Button
                    variant="ghost"
                    size="icon-sm"
                    className="h-7 w-7 text-destructive"
                    aria-label={t("attachments.delete")}
                    disabled={del.isPending}
                    onClick={() => {
                      if (!window.confirm(t("attachments.delete_confirm"))) return;
                      del.mutate(a.id, {
                        onSuccess: () => toast.success(t("attachments.deleted")),
                        onError: (e) => toast.error(e.message),
                      });
                    }}
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </Button>
                )}
              </div>
            </li>
          ))}
        </ul>
      )}

      {canUpload && (
        <div className="rounded-lg border border-dashed border-border/70 p-3 space-y-2">
          <FilePicker files={files} onChange={setFiles} disabled={busy} />
          {files.length > 0 && (
            <Button size="sm" className="gap-2" onClick={uploadAll} disabled={busy}>
              {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Upload className="h-4 w-4" />}
              {t("attachments.upload_count", { count: files.length })}
            </Button>
          )}
        </div>
      )}
    </div>
  );
}
