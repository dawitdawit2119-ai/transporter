"use client";

import { useMemo, useRef, useState } from "react";
import { Loader2, Upload, X } from "lucide-react";
import { useTranslation } from "react-i18next";
import { Button } from "@/components/ui/button";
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
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Label } from "@/components/ui/label";
import { ApiError } from "@/app/modules/fleet/server/hooks/use-create-truck";
import type { TruckDeclaredFields, TruckDocument } from "@/lib/api/trucks";
import { DeclaredFieldsSection } from "@/components/verification/declared-fields-section";
import { useDeclaredFields } from "@/components/verification/use-declared-fields";
import { useOrganizationIdentity } from "@/components/verification/use-organization-identity";
import { VerificationFeedback } from "@/components/verification/verification-feedback";
import { extractVerification } from "@/components/verification/types";

export const TRUCK_DOCUMENT_TYPES = ["libre", "other"] as const;

/** Libre pre-fill: plate number and VIN from the truck record, owner = organization name. */
export function useLibreDefaults(
  truck?: { plate_number?: string | null; vin?: string | null } | null,
) {
  const { organizationName } = useOrganizationIdentity();
  const plate = truck?.plate_number ?? "";
  const vin = truck?.vin ?? "";
  return useMemo(
    (): Record<string, string> => ({
      plate_number: plate,
      vin: vin.toUpperCase(),
      owner_name: organizationName,
    }),
    [plate, vin, organizationName],
  );
}

export function describeUploadError(error: unknown, fallback: string): string {
  if (error instanceof ApiError && error.fields) {
    const fieldErrors = Object.entries(error.fields)
      .map(([field, msg]) => `${field}: ${msg}`)
      .join(", ");
    return fieldErrors || error.message;
  }
  return error instanceof Error ? error.message : fallback;
}

interface UploadDocumentModalProps {
  isOpen: boolean;
  onOpenChange: (open: boolean) => void;
  /** Used to pre-fill the libre's plate number and VIN. */
  truck?: { id?: number; plate_number?: string | null; vin?: string | null } | null;
  onUpload: (
    file: File,
    documentType: string,
    declaredFields?: TruckDeclaredFields,
  ) => Promise<TruckDocument | undefined>;
  /** "Fix and re-upload": replace the file of the document just uploaded. */
  onReupload?: (
    documentId: number,
    data: { file: File; declared_fields?: TruckDeclaredFields },
  ) => Promise<TruckDocument | undefined>;
  isUploading: boolean;
}

export function UploadDocumentModal({
  isOpen,
  onOpenChange,
  truck,
  onUpload,
  onReupload,
  isUploading,
}: UploadDocumentModalProps) {
  const { t } = useTranslation(["fleet", "common"]);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [documentType, setDocumentType] = useState("");
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<{ doc: TruckDocument; nonce: number } | null>(null);
  const [reuploadId, setReuploadId] = useState<number | null>(null);

  const defaults = useLibreDefaults(truck);
  const declared = useDeclaredFields(
    documentType,
    documentType === "libre" ? defaults : null,
  );

  const clearFile = () => {
    setSelectedFile(null);
    if (fileInputRef.current) fileInputRef.current.value = "";
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      setSelectedFile(file);
      setError(null);
    }
  };

  const handleUpload = async () => {
    if (!selectedFile) {
      setError(t("fleet:documents.errors.select_file"));
      return;
    }
    if (!documentType.trim()) {
      setError(t("fleet:documents.errors.select_type"));
      return;
    }
    const declaredFields = declared.validate();
    if (declaredFields === null) return;

    setError(null);
    try {
      const doc =
        reuploadId && onReupload
          ? await onReupload(reuploadId, {
              file: selectedFile,
              declared_fields: declaredFields,
            })
          : await onUpload(selectedFile, documentType.trim(), declaredFields);
      clearFile();
      if (doc && typeof doc.id === "number") {
        setResult({ doc, nonce: Date.now() });
      } else {
        handleClose(true);
      }
    } catch (err: unknown) {
      setError(describeUploadError(err, t("fleet:messages.upload_error")));
    }
  };

  const handleClose = (force = false) => {
    if (isUploading && !force) return;
    clearFile();
    setDocumentType("");
    setError(null);
    setResult(null);
    setReuploadId(null);
    declared.reset();
    onOpenChange(false);
  };

  return (
    <Dialog open={isOpen} onOpenChange={(open) => !open && handleClose()}>
      <DialogContent className="sm:max-w-[520px] max-h-[92vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>
            {reuploadId
              ? t("organization:verification.fix_and_reupload")
              : t("fleet:documents.upload_title")}
          </DialogTitle>
          <DialogDescription>{t("fleet:documents.upload_desc")}</DialogDescription>
        </DialogHeader>

        {result ? (
          <>
            <div className="py-2">
              <VerificationFeedback
                subjectType="org_document"
                subjectId={result.doc.id}
                initial={extractVerification(result.doc)}
                nonce={result.nonce}
                onFixAndReupload={
                  onReupload
                    ? () => {
                        setReuploadId(result.doc.id);
                        setDocumentType(result.doc.document_type || documentType);
                        setResult(null);
                      }
                    : undefined
                }
                invalidateKeys={
                  truck?.id != null ? [["truck-documents", String(truck.id)]] : undefined
                }
              />
            </div>
            <DialogFooter>
              <Button onClick={() => handleClose(true)}>
                {t("organization:verification.done")}
              </Button>
            </DialogFooter>
          </>
        ) : (
          <>
            <div className="space-y-4 py-4">
              <div className="space-y-2">
                <Label htmlFor="document-type">{t("fleet:fields.document_type")}</Label>
                <Select
                  value={documentType}
                  disabled={!!reuploadId}
                  onValueChange={(value) => {
                    setDocumentType(value);
                    setError(null);
                  }}
                >
                  <SelectTrigger id="document-type">
                    <SelectValue placeholder={t("fleet:documents.select_type")} />
                  </SelectTrigger>
                  <SelectContent>
                    {TRUCK_DOCUMENT_TYPES.map((type) => (
                      <SelectItem key={type} value={type}>
                        {t(`fleet:documents.types.${type}`)}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <DeclaredFieldsSection
                docType={documentType}
                state={declared}
                disabled={isUploading}
                idPrefix="truck-upload"
              />

              <div className="space-y-2">
                <Label htmlFor="file">{t("fleet:documents.file")}</Label>
                <input
                  ref={fileInputRef}
                  id="file"
                  type="file"
                  className="hidden"
                  onChange={handleFileChange}
                  accept=".pdf,.doc,.docx,.jpg,.jpeg,.png"
                />
                <div className="flex items-center gap-2">
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => fileInputRef.current?.click()}
                    disabled={isUploading}
                    className="flex-1 min-w-0"
                  >
                    {selectedFile ? (
                      <>
                        <X className="h-4 w-4 mr-2 shrink-0" />
                        <span className="truncate">{selectedFile.name}</span>
                      </>
                    ) : (
                      <>
                        <Upload className="h-4 w-4 mr-2" />
                        {t("fleet:documents.select_file")}
                      </>
                    )}
                  </Button>
                </div>
                {selectedFile && (
                  <p className="text-xs text-muted-foreground">
                    {t("fleet:documents.selected", {
                      name: selectedFile.name,
                      size: (selectedFile.size / 1024).toFixed(2),
                    })}
                  </p>
                )}
              </div>

              {error && (
                <Alert variant="destructive">
                  <AlertDescription>{error}</AlertDescription>
                </Alert>
              )}
            </div>

            <DialogFooter>
              <Button
                variant="outline"
                onClick={() => handleClose()}
                disabled={isUploading}
              >
                {t("common:buttons.cancel")}
              </Button>
              <Button
                onClick={handleUpload}
                disabled={!selectedFile || !documentType || isUploading}
              >
                {isUploading ? (
                  <>
                    <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                    {t("fleet:documents.uploading")}
                  </>
                ) : (
                  <>
                    <Upload className="h-4 w-4 mr-2" />
                    {t("fleet:documents.upload")}
                  </>
                )}
              </Button>
            </DialogFooter>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}
