"use client";

import { useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { toast } from "sonner";
import { File as FileIcon, Loader2, Upload } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { useUploadDeliveryDocument } from "@/app/modules/shipments/server/hooks/use-trip";
import { errorMessage } from "@/app/modules/shipments/server/lib/action-error";
import {
  documentTypeLabelKey,
  type DeliveryRequirement,
} from "@/app/modules/shipments/server/lib/delivery-requirements";

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  shipId: number | string;
  shipItemId: number;
  requirement: DeliveryRequirement | null;
}

/**
 * Upload one delivery document with exactly the document_type / container_id the backend
 * checks before "mark as delivered".
 */
export function DeliveryDocumentUploadDialog({
  open,
  onOpenChange,
  shipId,
  shipItemId,
  requirement,
}: Props) {
  const { t } = useTranslation(["trips", "common"]);
  const [file, setFile] = useState<File | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const upload = useUploadDeliveryDocument(shipId);

  const close = (next: boolean) => {
    if (!next) {
      setFile(null);
      upload.reset();
    }
    onOpenChange(next);
  };

  if (!requirement) return null;

  const typeLabel = t(documentTypeLabelKey(requirement.documentType), {
    container: requirement.containerNumber ?? requirement.containerId ?? "",
  });

  const submit = () => {
    if (!file) return;
    upload.mutate(
      {
        shipItemId,
        documentType: requirement.documentType,
        file,
        containerId: requirement.containerId,
      },
      {
        onSuccess: () => {
          toast.success(t("trips:trip.toasts.uploaded"));
          close(false);
        },
      },
    );
  };

  return (
    <Dialog open={open} onOpenChange={close}>
      <DialogContent className="w-[95vw] sm:max-w-md rounded-2xl">
        <DialogHeader>
          <DialogTitle className="text-base">
            {t("trips:upload.title", { type: typeLabel })}
          </DialogTitle>
          <DialogDescription>
            {t("trips:upload.description", { id: shipItemId })}
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-3">
          {requirement.fulfilled && (
            <p className="text-xs text-amber-700 dark:text-amber-400">
              {t("trips:upload.replace_note")}
            </p>
          )}

          <button
            type="button"
            className="w-full border-2 border-dashed rounded-xl p-6 flex flex-col items-center justify-center gap-1 hover:bg-muted/50 transition-colors"
            onClick={() => inputRef.current?.click()}
          >
            {file ? (
              <>
                <FileIcon className="h-8 w-8 text-primary" />
                <span className="text-sm font-medium break-all">{file.name}</span>
                <span className="text-xs text-muted-foreground">
                  {(file.size / 1024 / 1024).toFixed(2)} MB
                </span>
              </>
            ) : (
              <>
                <Upload className="h-8 w-8 text-muted-foreground" />
                <span className="text-sm">{t("trips:upload.choose_file")}</span>
                <span className="text-xs text-muted-foreground">{t("trips:upload.formats")}</span>
              </>
            )}
          </button>
          <input
            ref={inputRef}
            type="file"
            className="hidden"
            accept=".pdf,.jpg,.jpeg,.png,.tiff,image/*"
            onChange={(e) => setFile(e.target.files?.[0] ?? null)}
          />
          {file && (
            <Button
              variant="ghost"
              size="sm"
              className="h-7 text-xs text-destructive"
              onClick={() => setFile(null)}
            >
              {t("trips:upload.remove")}
            </Button>
          )}

          {upload.isError && (
            <Alert variant="destructive">
              <AlertDescription>
                {errorMessage(upload.error, t("trips:trip.errors.generic"))}
              </AlertDescription>
            </Alert>
          )}
        </div>

        <DialogFooter className="flex flex-col-reverse sm:flex-row gap-2">
          <Button variant="outline" onClick={() => close(false)} disabled={upload.isPending}>
            {t("common:buttons.cancel")}
          </Button>
          <Button onClick={submit} disabled={!file || upload.isPending}>
            {upload.isPending ? (
              <>
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                {t("trips:upload.uploading")}
              </>
            ) : (
              t("trips:upload.submit")
            )}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
