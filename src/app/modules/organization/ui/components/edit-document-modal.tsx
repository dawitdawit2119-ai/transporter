"use client";

import { useState, useRef, useEffect } from "react";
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
import { Pencil, X, FileText, Loader2, Upload } from "lucide-react";
import { cn } from "@/lib/utils";
import { useTranslation } from "react-i18next";
import type {
  DeclaredFieldsPayload,
  OrganizationDocument,
} from "@/lib/api/organization";
import { DeclaredFieldsSection } from "@/components/verification/declared-fields-section";
import { useDeclaredFields } from "@/components/verification/use-declared-fields";
import { VerificationFeedback } from "@/components/verification/verification-feedback";
import { extractVerification } from "@/components/verification/types";
import { hasDeclaredFields } from "@/components/verification/declared-fields";
import { VerificationStatusBadge } from "@/components/verification/verification-status-badge";
import {
  ORGANIZATION_DOCUMENT_TYPES,
  useOrganizationDeclaredDefaults,
} from "./upload-document-modal";

interface EditDocumentModalProps {
  isOpen: boolean;
  onOpenChange: (open: boolean) => void;
  document: {
    id: number;
    document_type: string;
    file_name?: string;
    status?: string;
    rejection_reason?: string | null;
    verification?: unknown;
  } | null;
  onUpdate: (
    id: number,
    data: {
      document_type?: string;
      file?: File;
      declared_fields?: DeclaredFieldsPayload;
    },
  ) => Promise<OrganizationDocument | undefined | void>;
  isUpdating: boolean;
}

export function EditDocumentModal({
  isOpen,
  onOpenChange,
  document,
  onUpdate,
  isUpdating,
}: EditDocumentModalProps) {
  const { t } = useTranslation(["organization", "common"]);
  const [file, setFile] = useState<File | null>(null);
  const [documentType, setDocumentType] = useState<string>("");
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<{
    doc: OrganizationDocument;
    nonce: number;
  } | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const defaults = useOrganizationDeclaredDefaults(documentType);
  const declared = useDeclaredFields(documentType, defaults);
  const needsDeclared = hasDeclaredFields(documentType);

  useEffect(() => {
    if (document) {
      setDocumentType(document.document_type);
      setFile(null);
      setError(null);
      setResult(null);
    }
  }, [document, isOpen]);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      setFile(e.target.files[0]);
    }
  };

  const typeChanged = !!document && documentType !== document.document_type;
  // Declared fields can be corrected on their own (the backend re-checks them).
  const canSave = !!file || typeChanged || needsDeclared;

  const resetAndClose = () => {
    setFile(null);
    setDocumentType("");
    setError(null);
    setResult(null);
    declared.reset();
    onOpenChange(false);
  };

  const handleUpdate = async () => {
    if (!document || !canSave) return;
    const declaredFields = declared.validate();
    if (declaredFields === null) return;
    setError(null);
    try {
      const doc = await onUpdate(document.id, {
        ...(typeChanged && { document_type: documentType }),
        ...(file && { file }),
        ...(declaredFields && { declared_fields: declaredFields }),
      });
      if (doc && typeof doc.id === "number") {
        setResult({ doc, nonce: Date.now() });
        setFile(null);
        if (fileInputRef.current) fileInputRef.current.value = "";
      } else {
        resetAndClose();
      }
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : t("organization:messages.update_error"),
      );
    }
  };

  return (
    <Dialog open={isOpen} onOpenChange={(open) => !open && resetAndClose()}>
      <DialogContent className="sm:max-w-[520px] p-0 overflow-hidden border-none rounded-2xl bg-background shadow-2xl max-h-[92vh] flex flex-col">
        <DialogHeader className="p-6 bg-brand-secondary text-white shrink-0">
          <div className="flex items-center justify-between">
            <DialogTitle className="text-xl font-bold flex items-center gap-2">
              <Pencil className="h-6 w-6" />
              {t("organization:buttons.edit_doc")}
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

        {result ? (
          <>
            <div className="p-6 overflow-y-auto">
              <VerificationFeedback
                subjectType="org_document"
                subjectId={result.doc.id}
                initial={extractVerification(result.doc)}
                nonce={result.nonce}
                onFixAndReupload={() => setResult(null)}
                invalidateKeys={[["organization-documents"]]}
              />
            </div>
            <DialogFooter className="p-6 bg-muted/30 shrink-0">
              <Button
                type="button"
                onClick={resetAndClose}
                className="w-full h-12 rounded-xl bg-brand-secondary hover:bg-brand-primary text-white font-bold"
              >
                {t("organization:verification.done")}
              </Button>
            </DialogFooter>
          </>
        ) : (
          <>
            <div className="p-6 space-y-6 overflow-y-auto">
              {document && (document.verification != null || document.status) ? (
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs text-muted-foreground">
                    {t("organization:fields.status")}
                  </span>
                  <VerificationStatusBadge
                    documentStatus={document.status}
                    verification={document.verification}
                    rejectionReason={document.rejection_reason}
                  />
                </div>
              ) : null}

              {/* Document Type Selection */}
              <div className="space-y-3">
                <Label
                  htmlFor="edit-doc-type"
                  className="text-xs font-bold uppercase tracking-wider text-muted-foreground"
                >
                  {t("organization:fields.document_type")}
                </Label>
                <Select value={documentType} onValueChange={setDocumentType}>
                  <SelectTrigger id="edit-doc-type" className="h-12 rounded-xl">
                    <SelectValue placeholder={t("organization:fields.select_type")} />
                  </SelectTrigger>
                  <SelectContent className="rounded-xl shadow-xl border-border/50">
                    {ORGANIZATION_DOCUMENT_TYPES.map((type) => (
                      <SelectItem key={type} value={type} className="rounded-lg">
                        {t(`organization:types.${type}`)}
                      </SelectItem>
                    ))}
                    {document?.document_type &&
                      !(ORGANIZATION_DOCUMENT_TYPES as readonly string[]).includes(
                        document.document_type,
                      ) && (
                        <SelectItem value={document.document_type} className="rounded-lg">
                          {t(`organization:types.${document.document_type}`, {
                            defaultValue: document.document_type.replace(/_/g, " "),
                          })}
                        </SelectItem>
                      )}
                  </SelectContent>
                </Select>
              </div>

              <DeclaredFieldsSection
                docType={documentType}
                state={declared}
                disabled={isUpdating}
                idPrefix="org-edit"
              />

              {/* New File Upload Area (Optional for Edit) */}
              <div className="space-y-3">
                <Label className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                  {t("organization:fields.file")} ({t("organization:declared.optional")})
                </Label>
                <div
                  onClick={() => fileInputRef.current?.click()}
                  className={cn(
                    "group relative border-2 border-dashed rounded-2xl p-6 flex flex-col items-center justify-center gap-3 cursor-pointer transition-all duration-300",
                    file
                      ? "bg-brand-secondary/5 border-brand-secondary"
                      : "bg-muted/30 border-border hover:bg-muted/50 hover:border-brand-secondary/50",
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
                      <div className="p-2.5 rounded-xl bg-brand-secondary/10">
                        <FileText className="h-6 w-6 text-brand-secondary" />
                      </div>
                      <div className="text-center">
                        <p className="text-sm font-bold text-brand-secondary max-w-[200px] truncate">
                          {file.name}
                        </p>
                      </div>
                    </div>
                  ) : (
                    <>
                      <div className="p-2.5 rounded-xl bg-muted/50 group-hover:bg-brand-secondary/10 transition-colors">
                        <Upload className="h-6 w-6 text-muted-foreground group-hover:text-brand-secondary" />
                      </div>
                      <div className="text-center">
                        <p className="text-xs font-bold text-foreground">
                          {t("common:buttons.upload_doc", { defaultValue: "Click to change file" })}
                        </p>
                        <p className="text-[10px] text-muted-foreground mt-0.5">
                          {document?.file_name || t("organization:messages.keep_current_file")}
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
                disabled={isUpdating}
              >
                {t("common:buttons.cancel")}
              </Button>
              <Button
                type="button"
                onClick={handleUpdate}
                disabled={isUpdating || !canSave}
                className="flex-1 h-12 rounded-xl bg-brand-secondary hover:bg-brand-primary text-white font-bold shadow-lg shadow-brand-secondary/20 transition-all active:scale-[0.98]"
              >
                {isUpdating ? (
                  <>
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    {t("common:messages.saving")}
                  </>
                ) : (
                  t("common:buttons.save_changes")
                )}
              </Button>
            </DialogFooter>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}
