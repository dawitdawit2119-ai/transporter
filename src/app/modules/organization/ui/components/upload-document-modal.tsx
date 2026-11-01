"use client";

import { useState, useRef, useMemo } from "react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Alert, AlertDescription } from "@/components/ui/alert";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Upload, X, FileText, Loader2 } from "lucide-react";
import { cn } from "@/lib/utils";
import { useTranslation } from "react-i18next";
import type {
  DeclaredFieldsPayload,
  OrganizationDocument,
} from "@/lib/api/organization";
import { DeclaredFieldsSection } from "@/components/verification/declared-fields-section";
import { useDeclaredFields } from "@/components/verification/use-declared-fields";
import { useOrganizationIdentity } from "@/components/verification/use-organization-identity";
import { VerificationFeedback } from "@/components/verification/verification-feedback";
import { extractVerification } from "@/components/verification/types";

export const ORGANIZATION_DOCUMENT_TYPES = [
  "trade_licence",
  "authorised_contact_person_company_id",
  "other",
] as const;

/** Pre-fill values for the organization's declared fields. */
export function useOrganizationDeclaredDefaults(documentType: string) {
  const { tradeLicenceNumber, tin, organizationName, userName } =
    useOrganizationIdentity();
  return useMemo((): Record<string, string> => {
    if (documentType === "trade_licence") {
      return {
        licence_number: tradeLicenceNumber,
        tin,
        registered_name: organizationName,
      };
    }
    if (documentType === "authorised_contact_person_company_id") {
      return { full_name: userName };
    }
    return {};
  }, [documentType, tradeLicenceNumber, tin, organizationName, userName]);
}

interface UploadDocumentModalProps {
  isOpen: boolean;
  onOpenChange: (open: boolean) => void;
  onUpload: (
    file: File,
    documentType: string,
    declaredFields?: DeclaredFieldsPayload,
  ) => Promise<OrganizationDocument | undefined>;
  /** "Fix and re-upload": replace the file of the document just uploaded. */
  onReupload: (
    id: number,
    data: { file: File; declared_fields?: DeclaredFieldsPayload },
  ) => Promise<OrganizationDocument | undefined>;
  isUploading: boolean;
}

export function UploadDocumentModal({
  isOpen,
  onOpenChange,
  onUpload,
  onReupload,
  isUploading,
}: UploadDocumentModalProps) {
  const { t } = useTranslation(["organization", "common"]);
  const [file, setFile] = useState<File | null>(null);
  const [documentType, setDocumentType] = useState<string>("");
  const [error, setError] = useState<string | null>(null);
  const [step, setStep] = useState<"form" | "result">("form");
  const [result, setResult] = useState<{
    doc: OrganizationDocument;
    nonce: number;
  } | null>(null);
  /** Set after "fix and re-upload": the next submit replaces this document. */
  const [reuploadId, setReuploadId] = useState<number | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const defaults = useOrganizationDeclaredDefaults(documentType);
  const declared = useDeclaredFields(documentType, defaults);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      setFile(e.target.files[0]);
      setError(null);
    }
  };

  const resetAndClose = () => {
    setFile(null);
    setDocumentType("");
    setError(null);
    setStep("form");
    setResult(null);
    setReuploadId(null);
    declared.reset();
    onOpenChange(false);
  };

  const handleUpload = async () => {
    if (!file || !documentType) return;
    const declaredFields = declared.validate();
    if (declaredFields === null) return; // field errors are shown inline
    setError(null);
    try {
      const doc = reuploadId
        ? await onReupload(reuploadId, {
            file,
            declared_fields: declaredFields,
          })
        : await onUpload(file, documentType, declaredFields);
      if (doc && typeof doc.id === "number") {
        setResult({ doc, nonce: Date.now() });
        setStep("result");
        setFile(null);
        if (fileInputRef.current) fileInputRef.current.value = "";
      } else {
        resetAndClose();
      }
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : t("organization:messages.upload_error"),
      );
    }
  };

  const handleFixAndReupload = () => {
    if (!result) return;
    setReuploadId(result.doc.id);
    setStep("form");
  };

  return (
    <Dialog open={isOpen} onOpenChange={(open) => !open && resetAndClose()}>
      <DialogContent className="sm:max-w-[520px] p-0 overflow-hidden border-none rounded-2xl bg-background shadow-2xl max-h-[92vh] flex flex-col">
        <DialogHeader className="p-6 bg-brand-primary text-white shrink-0">
          <div className="flex items-center justify-between">
            <DialogTitle className="text-xl font-bold flex items-center gap-2">
              <Upload className="h-6 w-6" />
              {reuploadId
                ? t("organization:verification.fix_and_reupload")
                : t("organization:buttons.upload_doc")}
            </DialogTitle>
            <button
              onClick={resetAndClose}
              className="p-1.5 hover:bg-white/10 rounded-full transition-colors outline-none"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
          <DialogDescription className="text-white/80 pt-2 text-xs sm:text-sm">
            {t("organization:subtitle")}
          </DialogDescription>
        </DialogHeader>

        {step === "result" && result ? (
          <>
            <div className="p-6 overflow-y-auto">
              <VerificationFeedback
                subjectType="org_document"
                subjectId={result.doc.id}
                initial={extractVerification(result.doc)}
                nonce={result.nonce}
                onFixAndReupload={handleFixAndReupload}
                invalidateKeys={[["organization-documents"]]}
              />
            </div>
            <DialogFooter className="p-6 bg-muted/30 shrink-0">
              <Button
                type="button"
                onClick={resetAndClose}
                className="w-full h-12 rounded-xl bg-brand-primary hover:bg-brand-secondary text-white font-bold"
              >
                {t("organization:verification.done")}
              </Button>
            </DialogFooter>
          </>
        ) : (
          <>
            <div className="p-6 space-y-6 overflow-y-auto">
              {/* Document Type Selection */}
              <div className="space-y-3">
                <Label
                  htmlFor="doc-type"
                  className="text-xs font-bold uppercase tracking-wider text-muted-foreground"
                >
                  {t("organization:fields.document_type")}
                </Label>
                <Select
                  value={documentType}
                  onValueChange={setDocumentType}
                  disabled={!!reuploadId}
                >
                  <SelectTrigger id="doc-type" className="h-12 rounded-xl">
                    <SelectValue placeholder={t("organization:fields.select_type")} />
                  </SelectTrigger>
                  <SelectContent className="rounded-xl shadow-xl border-border/50">
                    {ORGANIZATION_DOCUMENT_TYPES.map((type) => (
                      <SelectItem key={type} value={type} className="rounded-lg">
                        {t(`organization:types.${type}`)}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <DeclaredFieldsSection
                docType={documentType}
                state={declared}
                disabled={isUploading}
                idPrefix="org-upload"
              />

              {/* File Upload Area */}
              <div className="space-y-3">
                <Label className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                  {t("organization:fields.file")}
                </Label>
                <div
                  onClick={() => fileInputRef.current?.click()}
                  className={cn(
                    "group relative border-2 border-dashed rounded-2xl p-8 flex flex-col items-center justify-center gap-3 cursor-pointer transition-all duration-300",
                    file
                      ? "bg-brand-primary/5 border-brand-primary"
                      : "bg-muted/30 border-border hover:bg-muted/50 hover:border-brand-primary/50",
                  )}
                >
                  <input
                    ref={fileInputRef}
                    type="file"
                    className="hidden"
                    accept=".pdf,.jpg,.jpeg,.png"
                    onChange={handleFileChange}
                  />

                  {file ? (
                    <div className="flex flex-col items-center gap-2 animate-in zoom-in-95 duration-300">
                      <div className="p-3 rounded-2xl bg-brand-primary/10">
                        <FileText className="h-8 w-8 text-brand-primary" />
                      </div>
                      <div className="text-center">
                        <p className="text-sm font-bold text-brand-primary max-w-[200px] truncate">
                          {file.name}
                        </p>
                        <p className="text-[10px] text-muted-foreground">
                          {(file.size / (1024 * 1024)).toFixed(2)} MB
                        </p>
                      </div>
                    </div>
                  ) : (
                    <>
                      <div className="p-3 rounded-2xl bg-muted/50 group-hover:bg-brand-primary/10 transition-colors">
                        <Upload className="h-8 w-8 text-muted-foreground group-hover:text-brand-primary" />
                      </div>
                      <div className="text-center">
                        <p className="text-sm font-bold text-foreground">
                          {t("common:buttons.upload_doc", { defaultValue: "Click to upload" })}
                        </p>
                        <p className="text-[10px] text-muted-foreground mt-1">
                          PDF, JPG, PNG (Max 10MB)
                        </p>
                      </div>
                    </>
                  )}
                </div>
              </div>

              {error && (
                <Alert variant="destructive" className="rounded-xl">
                  <AlertDescription>{error}</AlertDescription>
                </Alert>
              )}
            </div>

            <DialogFooter className="p-6 bg-muted/30 flex flex-row gap-3 shrink-0">
              <Button
                type="button"
                variant="ghost"
                onClick={resetAndClose}
                className="flex-1 h-12 rounded-xl text-muted-foreground hover:bg-muted font-bold transition-all"
                disabled={isUploading}
              >
                {t("common:buttons.cancel")}
              </Button>
              <Button
                type="button"
                onClick={handleUpload}
                disabled={!file || !documentType || isUploading}
                className="flex-1 h-12 rounded-xl bg-brand-primary hover:bg-brand-secondary text-white font-bold shadow-lg shadow-brand-primary/20 transition-all active:scale-[0.98]"
              >
                {isUploading ? (
                  <>
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    {t("common:messages.saving")}
                  </>
                ) : (
                  t("organization:buttons.upload_doc")
                )}
              </Button>
            </DialogFooter>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}
