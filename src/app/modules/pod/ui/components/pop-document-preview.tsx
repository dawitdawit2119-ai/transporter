"use client";

import React, { useState } from "react";
import { useTranslation } from "react-i18next";
import { ShipItemDocument, DocumentStatusEnum } from "@/types/ship";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { 
  X, 
  Download, 
  Eye, 
  CheckCircle, 
  XCircle, 
  FileText, 
  AlertCircle,
  Loader2,
  Maximize2,
  Minimize2
} from "lucide-react";
import { format } from "date-fns";
import { toast } from "sonner";
import { openInApp } from "@/lib/utils/open-in-app";
import { cn } from "@/lib/utils";

interface PopDocumentPreviewProps {
  document: ShipItemDocument | null;
  open: boolean;
  onClose: () => void;
  onApprove?: (document: ShipItemDocument) => void;
  onReject?: (document: ShipItemDocument, reason: string) => void;
  loading?: boolean;
}

export function PopDocumentPreview({
  document,
  open,
  onClose,
  onApprove,
  onReject,
  loading = false,
}: PopDocumentPreviewProps) {
  const { t } = useTranslation(["pod", "common"]);
  const [rejectionReason, setRejectionReason] = useState("");
  const [showRejectionForm, setShowRejectionForm] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [previewError, setPreviewError] = useState<string | null>(null);

  if (!document) return null;

  const getStatusColor = (status?: DocumentStatusEnum) => {
    switch (status) {
      case DocumentStatusEnum.PENDING:
        return "bg-orange-100 text-orange-800 border-orange-200";
      case DocumentStatusEnum.APPROVED:
        return "bg-green-100 text-green-800 border-green-200";
      case DocumentStatusEnum.REJECTED:
        return "bg-red-100 text-red-800 border-red-200";
      default:
        return "bg-gray-100 text-gray-800 border-gray-200";
    }
  };

  const getFileIcon = (fileExt: string) => {
    switch (fileExt.toLowerCase()) {
      case 'pdf':
        return <FileText className="h-6 w-6 text-red-500" />;
      case 'jpg':
      case 'jpeg':
      case 'png':
        return <FileText className="h-6 w-6 text-blue-500" />;
      default:
        return <FileText className="h-6 w-6 text-gray-500" />;
    }
  };

  const handleApprove = () => {
    if (window.confirm(t("pod:messages.confirm_approve"))) {
      onApprove?.(document);
    }
  };

  const handleReject = () => {
    if (!rejectionReason.trim()) {
      toast.error(t("pod:messages.rejection_reason_required"));
      return;
    }
    onReject?.(document, rejectionReason);
    setShowRejectionForm(false);
    setRejectionReason("");
  };

  const handleDownload = async () => {
    if (document.presigned_url) {
      await openInApp(document.presigned_url);
    } else {
      toast.error(t("pod:messages.no_url_error"));
    }
  };

  const renderPreview = () => {
    if (!document.presigned_url) {
      return (
        <div className="flex items-center justify-center h-96 bg-gray-50 rounded-lg border-2 border-dashed border-gray-300">
          <div className="text-center">
            <AlertCircle className="h-12 w-12 text-gray-400 mx-auto mb-4" />
            <h3 className="text-lg font-medium text-gray-900 mb-2">
              {t("pod:labels.preview_not_available")}
            </h3>
            <p className="text-gray-500 mb-4">
              {t("pod:messages.no_preview_url")}
            </p>
            <Button onClick={handleDownload} variant="outline">
              <Download className="h-4 w-4 mr-2" />
              {t("common:buttons.download")}
            </Button>
          </div>
        </div>
      );
    }

    if (previewError) {
      return (
        <Alert className="mt-4">
          <AlertCircle className="h-4 w-4" />
          <AlertDescription>
            {t("pod:messages.preview_error")}: {previewError}
          </AlertDescription>
        </Alert>
      );
    }

    const fileExt = document.file_ext.toLowerCase();
    
    if (fileExt === 'pdf') {
      return (
        <div className="relative">
          <div className="flex justify-end mb-2">
            <Button
              variant="outline"
              size="sm"
              onClick={() => setIsFullscreen(!isFullscreen)}
            >
              {isFullscreen ? (
                <Minimize2 className="h-4 w-4" />
              ) : (
                <Maximize2 className="h-4 w-4" />
              )}
            </Button>
          </div>
          <div className={cn(
            "border rounded-lg overflow-hidden bg-gray-100",
            isFullscreen ? "h-[80vh]" : "h-96"
          )}>
            <iframe
              src={document.presigned_url}
              className="w-full h-full"
              title={t("pod:labels.pdf_preview")}
              onError={() => setPreviewError(t("pod:messages.pdf_load_error"))}
              onLoad={() => setPreviewError(null)}
            />
          </div>
        </div>
      );
    } else if (['jpg', 'jpeg', 'png'].includes(fileExt)) {
      return (
        <div className="relative">
          <div className="flex justify-end mb-2">
            <Button
              variant="outline"
              size="sm"
              onClick={() => setIsFullscreen(!isFullscreen)}
            >
              {isFullscreen ? (
                <Minimize2 className="h-4 w-4" />
              ) : (
                <Maximize2 className="h-4 w-4" />
              )}
            </Button>
          </div>
          <div className={cn(
            "border rounded-lg overflow-hidden bg-gray-100 flex items-center justify-center",
            isFullscreen ? "h-[80vh]" : "h-96"
          )}>
            <img
              src={document.presigned_url}
              alt={t("pod:labels.document_preview")}
              className="max-w-full max-h-full object-contain"
              onError={() => setPreviewError(t("pod:messages.image_load_error"))}
              onLoad={() => setPreviewError(null)}
            />
          </div>
        </div>
      );
    } else {
      return (
        <div className="flex items-center justify-center h-96 bg-gray-50 rounded-lg border-2 border-dashed border-gray-300">
          <div className="text-center">
            {getFileIcon(document.file_ext)}
            <h3 className="text-lg font-medium text-gray-900 mt-4 mb-2">
              {t("pod:labels.unsupported_file_type")}
            </h3>
            <p className="text-gray-500 mb-4">
              {t("pod:messages.unsupported_file_preview", { 
                fileType: document.file_ext.toUpperCase() 
              })}
            </p>
            <Button onClick={handleDownload} variant="outline">
              <Download className="h-4 w-4 mr-2" />
              {t("common:buttons.download")}
            </Button>
          </div>
        </div>
      );
    }
  };

  return (
    <Dialog open={open} onOpenChange={onClose}>
      <DialogContent className={cn(
        "max-w-4xl w-full",
        isFullscreen ? "max-w-[95vw] h-[95vh]" : "max-h-[90vh]"
      )}>
        <DialogHeader>
          <div className="flex items-center justify-between">
            <DialogTitle className="flex items-center gap-2">
              {getFileIcon(document.file_ext)}
              {t("pod:labels.document_preview")}
            </DialogTitle>
            <Button
              variant="ghost"
              size="icon"
              onClick={onClose}
              disabled={loading}
            >
              <X className="h-4 w-4" />
            </Button>
          </div>
        </DialogHeader>

        {/* Document Information */}
        <div className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 p-4 bg-gray-50 rounded-lg">
            <div>
              <h4 className="font-medium text-gray-900 mb-2">
                {t("pod:labels.document_info")}
              </h4>
              <dl className="space-y-1 text-sm">
                <div className="flex justify-between">
                  <dt className="text-gray-500">{t("pod:labels.file_name")}:</dt>
                  <dd className="font-medium truncate ml-2">
                    {document.file_name || `${document.document_type.replace(/_/g, " ")}.${document.file_ext}`}
                  </dd>
                </div>
                <div className="flex justify-between">
                  <dt className="text-gray-500">{t("pod:labels.file_type")}:</dt>
                  <dd className="font-medium ml-2">{document.file_ext.toUpperCase()}</dd>
                </div>
                <div className="flex justify-between">
                  <dt className="text-gray-500">{t("pod:labels.document_type")}:</dt>
                  <dd className="font-medium ml-2">
                    {t(`pod:document_types.${document.document_type.replace(/_/g, "_")}`)}
                  </dd>
                </div>
                <div className="flex justify-between">
                  <dt className="text-gray-500">{t("pod:labels.upload_date")}:</dt>
                  <dd className="font-medium ml-2">
                    {format(new Date(document.created_at), "MMM d, yyyy HH:mm")}
                  </dd>
                </div>
                {document.uploader && (
                  <div className="flex justify-between">
                    <dt className="text-gray-500">{t("pod:labels.uploaded_by")}:</dt>
                    <dd className="font-medium ml-2">{document.uploader}</dd>
                  </div>
                )}
                {document.container_id && (
                  <div className="flex justify-between">
                    <dt className="text-gray-500">{t("pod:labels.container_id")}:</dt>
                    <dd className="font-medium ml-2">#{document.container_id}</dd>
                  </div>
                )}
              </dl>
            </div>

            <div>
              <h4 className="font-medium text-gray-900 mb-2">
                {t("pod:labels.status_info")}
              </h4>
              <div className="space-y-2">
                <Badge
                  variant="outline"
                  className={cn("w-full justify-center", getStatusColor(document.status))}
                >
                  {document.status || t("pod:status.unknown")}
                </Badge>
                {document.status === DocumentStatusEnum.REJECTED && (
                  <Alert>
                    <AlertCircle className="h-4 w-4" />
                    <AlertDescription>
                      {t("pod:messages.document_rejected")}
                    </AlertDescription>
                  </Alert>
                )}
              </div>
            </div>
          </div>

          {/* Preview */}
          <div className="space-y-2">
            <h4 className="font-medium text-gray-900">
              {t("pod:labels.preview")}
            </h4>
            {renderPreview()}
          </div>

          {/* Actions */}
          <div className="flex items-center justify-between pt-4 border-t">
            <div className="flex items-center gap-2">
              <Button
                variant="outline"
                onClick={handleDownload}
                disabled={!document.presigned_url || loading}
              >
                <Download className="h-4 w-4 mr-2" />
                {t("common:buttons.download")}
              </Button>
            </div>

            {document.status === DocumentStatusEnum.PENDING && onApprove && onReject && (
              <div className="flex items-center gap-2">
                <Button
                  variant="default"
                  onClick={handleApprove}
                  disabled={loading}
                  className="bg-green-600 hover:bg-green-700"
                >
                  {loading ? (
                    <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                  ) : (
                    <CheckCircle className="h-4 w-4 mr-2" />
                  )}
                  {t("common:buttons.approve")}
                </Button>

                <Button
                  variant="destructive"
                  onClick={() => setShowRejectionForm(true)}
                  disabled={loading}
                >
                  <XCircle className="h-4 w-4 mr-2" />
                  {t("common:buttons.reject")}
                </Button>
              </div>
            )}
          </div>
        </div>

        {/* Rejection Form Modal */}
        {showRejectionForm && (
          <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
            <div className="bg-white rounded-lg p-6 max-w-md w-full mx-4">
              <h3 className="text-lg font-medium text-gray-900 mb-4">
                {t("pod:labels.rejection_reason")}
              </h3>
              <textarea
                value={rejectionReason}
                onChange={(e: React.ChangeEvent<HTMLTextAreaElement>) => setRejectionReason(e.target.value)}
                placeholder={t("pod:placeholders.rejection_reason")}
                rows={4}
                className="mb-4 w-full p-2 border border-gray-300 rounded-md resize-vertical"
              />
              <div className="flex justify-end gap-2">
                <Button
                  variant="outline"
                  onClick={() => {
                    setShowRejectionForm(false);
                    setRejectionReason("");
                  }}
                >
                  {t("common:buttons.cancel")}
                </Button>
                <Button
                  variant="destructive"
                  onClick={handleReject}
                  disabled={!rejectionReason.trim() || loading}
                >
                  {loading ? (
                    <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                  ) : (
                    <XCircle className="h-4 w-4 mr-2" />
                  )}
                  {t("pod:buttons.confirm_reject")}
                </Button>
              </div>
            </div>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
