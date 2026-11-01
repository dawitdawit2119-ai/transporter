"use client";

import { useState, useEffect } from "react";
import { Loader2, XCircle } from "lucide-react";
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
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import type { TruckDeclaredFields, TruckDocument } from "@/lib/api/trucks";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { DeclaredFieldsSection } from "@/components/verification/declared-fields-section";
import { useDeclaredFields } from "@/components/verification/use-declared-fields";
import { VerificationFeedback } from "@/components/verification/verification-feedback";
import { VerificationStatusBadge } from "@/components/verification/verification-status-badge";
import { extractVerification } from "@/components/verification/types";
import { hasDeclaredFields } from "@/components/verification/declared-fields";
import {
  TRUCK_DOCUMENT_TYPES,
  describeUploadError,
  useLibreDefaults,
} from "./upload-document-modal";

interface UpdateDocumentModalProps {
  document: TruckDocument | null;
  /** Used to pre-fill the libre's plate number and VIN. */
  truck?: { id?: number; plate_number?: string | null; vin?: string | null } | null;
  isOpen: boolean;
  onOpenChange: (open: boolean) => void;
  onUpdate: (
    documentType: string,
    file?: File,
    declaredFields?: TruckDeclaredFields,
  ) => Promise<TruckDocument | undefined | void>;
  isUpdating: boolean;
}

export function UpdateDocumentModal({
  document,
  truck,
  isOpen,
  onOpenChange,
  onUpdate,
  isUpdating,
}: UpdateDocumentModalProps) {
  const { t } = useTranslation(["fleet", "common"]);
  const [documentType, setDocumentType] = useState<string>("");
  const [file, setFile] = useState<File | null>(null);
  const [fileName, setFileName] = useState<string>("");
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<{ doc: TruckDocument; nonce: number } | null>(null);

  const defaults = useLibreDefaults(truck);
  const declared = useDeclaredFields(
    documentType,
    documentType === "libre" ? defaults : null,
  );
  const { reset: resetDeclared } = declared;

  useEffect(() => {
    if (document && isOpen) {
      setDocumentType(document.document_type || "");
      setFile(null);
      setFileName("");
      setError(null);
      setResult(null);
    }
  }, [document, isOpen]);

  useEffect(() => {
    if (!isOpen) resetDeclared();
  }, [isOpen, resetDeclared]);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const selectedFile = e.target.files?.[0];
    if (selectedFile) {
      setFile(selectedFile);
      setFileName(selectedFile.name);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!documentType) return;
    const declaredFields = declared.validate();
    if (declaredFields === null) return;

    setError(null);
    try {
      const doc = await onUpdate(documentType, file || undefined, declaredFields);
      setFile(null);
      setFileName("");
      if (doc && typeof doc.id === "number") {
        setResult({ doc, nonce: Date.now() });
      } else {
        onOpenChange(false);
      }
    } catch (err: unknown) {
      setError(describeUploadError(err, t("fleet:documents.update_error")));
    }
  };

  if (!document) return null;

  const docTypes: string[] = [...TRUCK_DOCUMENT_TYPES];
  if (document.document_type && !docTypes.includes(document.document_type)) {
    docTypes.push(document.document_type);
  }

  return (
    <Dialog open={isOpen} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[520px] max-w-[90vw] max-h-[92vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{t("fleet:documents.update_title")}</DialogTitle>
          <DialogDescription>{t("fleet:documents.update_desc")}</DialogDescription>
          {!result && (
            <p className="text-xs text-muted-foreground mt-1">
              {t("fleet:documents.required_hint")}
            </p>
          )}
        </DialogHeader>

        {result ? (
          <>
            <div className="py-2">
              <VerificationFeedback
                subjectType="org_document"
                subjectId={result.doc.id}
                initial={extractVerification(result.doc)}
                nonce={result.nonce}
                onFixAndReupload={() => setResult(null)}
                invalidateKeys={
                  truck?.id != null ? [["truck-documents", String(truck.id)]] : undefined
                }
              />
            </div>
            <DialogFooter>
              <Button type="button" onClick={() => onOpenChange(false)}>
                {t("organization:verification.done")}
              </Button>
            </DialogFooter>
          </>
        ) : (
          <form onSubmit={handleSubmit}>
            <div className="space-y-4 py-4">
              {(document.verification || document.status) && (
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs text-muted-foreground">
                    {t("fleet:fields.status")}
                  </span>
                  <VerificationStatusBadge
                    documentStatus={document.status}
                    verification={document.verification}
                    rejectionReason={document.rejection_reason}
                  />
                </div>
              )}

              {/* Document Type */}
              <div className="space-y-2">
                <Label htmlFor="document-type">
                  {t("fleet:fields.document_type")} <span className="text-red-500">*</span>
                </Label>
                <Select value={documentType} onValueChange={setDocumentType} required>
                  <SelectTrigger id="document-type">
                    <SelectValue placeholder={t("fleet:documents.select_type")} />
                  </SelectTrigger>
                  <SelectContent>
                    {docTypes.map((type) => (
                      <SelectItem key={type} value={type}>
                        {t(`fleet:documents.types.${type}`, {
                          defaultValue: type
                            .replace(/_/g, " ")
                            .replace(/\b\w/g, (l) => l.toUpperCase()),
                        })}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                {!documentType && (
                  <p className="text-xs text-destructive">
                    {t("fleet:documents.errors.select_type")}
                  </p>
                )}
              </div>

              <DeclaredFieldsSection
                docType={documentType}
                state={declared}
                disabled={isUpdating}
                idPrefix="truck-update"
              />

              {/* File */}
              <div className="space-y-2">
                <Label htmlFor="file">{t("fleet:documents.file_optional")}</Label>
                <Input
                  id="file"
                  type="file"
                  onChange={handleFileChange}
                  accept=".pdf,.jpg,.jpeg,.png,.doc,.docx"
                />
                {fileName && (
                  <p className="text-sm text-muted-foreground">
                    {t("fleet:documents.selected_name", { name: fileName })}
                  </p>
                )}
                {!fileName && (document.file_url || document.presigned_url) && (
                  <p className="text-sm text-muted-foreground">
                    {t("fleet:documents.keep_file")}
                  </p>
                )}
              </div>
              {error && (
                <Alert variant="destructive" className="bg-red-50 border-red-200">
                  <XCircle className="h-4 w-4" />
                  <AlertDescription className="text-sm">{error}</AlertDescription>
                </Alert>
              )}
            </div>

            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => onOpenChange(false)}
                disabled={isUpdating}
              >
                {t("common:buttons.cancel")}
              </Button>
              <Button
                type="submit"
                disabled={
                  isUpdating ||
                  !documentType ||
                  (!file &&
                    documentType === document.document_type &&
                    !hasDeclaredFields(documentType))
                }
              >
                {isUpdating && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                {t("fleet:documents.update")}
              </Button>
            </DialogFooter>
          </form>
        )}
      </DialogContent>
    </Dialog>
  );
}
