"use client";

import React, { useState, useMemo } from "react";
import { useTranslation } from "react-i18next";
import { ShipItemDocument, DocumentStatusEnum, ShipItemDocumentTypeEnum } from "@/types/ship";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { Skeleton } from "@/components/ui/skeleton";
import { 
  FileText, 
  CheckCircle, 
  XCircle, 
  Clock, 
  RefreshCw,
  Download,
  Eye,
  AlertCircle
} from "lucide-react";
import { format } from "date-fns";
import { toast } from "sonner";
import { openInApp } from "@/lib/utils/open-in-app";
import { cn } from "@/lib/utils";
import { 
  usePopDocumentsBatch, 
  usePopDocumentStats,
  useBulkUpdateDocumentStatus 
} from "../../server/hooks/use-pop-documents";

interface PopBatchDashboardProps {
  onDocumentSelect?: (document: ShipItemDocument) => void;
}

export function PopBatchDashboard({ onDocumentSelect }: PopBatchDashboardProps) {
  const { t } = useTranslation(["pod", "common"]);
  
  // State
  const [selectedDocuments, setSelectedDocuments] = useState<ShipItemDocument[]>([]);
  const [rejectionReason, setRejectionReason] = useState("");
  const [showRejectionForm, setShowRejectionForm] = useState(false);

  // Hooks
  const { 
    data: batchData, 
    isLoading: documentsLoading, 
    refetch: refetchDocuments 
  } = usePopDocumentsBatch({
    status: DocumentStatusEnum.PENDING,
    document_type: ShipItemDocumentTypeEnum.PROOF_OF_PAYMENT,
    limit: 50,
    offset: 0,
  });

  const { 
    data: stats, 
    isLoading: statsLoading, 
    refetch: refetchStats 
  } = usePopDocumentStats();

  const bulkUpdateMutation = useBulkUpdateDocumentStatus();

  const documents = batchData?.documents || [];
  const statsData = stats || { pending: 0, approved: 0, rejected: 0 };

  // Computed values
  const isAllSelected = documents.length > 0 && selectedDocuments.length === documents.length;
  const isSomeSelected = selectedDocuments.length > 0 && selectedDocuments.length < documents.length;

  // Handlers
  const handleDocumentSelection = (document: ShipItemDocument, checked: boolean) => {
    if (checked) {
      setSelectedDocuments(prev => [...prev, document]);
    } else {
      setSelectedDocuments(prev => prev.filter((doc: ShipItemDocument) => doc.id !== document.id));
    }
  };

  const handleSelectAll = (checked: boolean) => {
    if (checked) {
      setSelectedDocuments(documents);
    } else {
      setSelectedDocuments([]);
    }
  };

  const handleBulkApprove = async () => {
    if (selectedDocuments.length === 0) {
      toast.error(t("pod:messages.no_documents_selected"));
      return;
    }

    if (!window.confirm(t("pod:messages.confirm_bulk_approve", { count: selectedDocuments.length }))) {
      return;
    }

    try {
      await bulkUpdateMutation.mutateAsync({
        documents: selectedDocuments.map(doc => ({
          shipItemId: doc.ship_item_id,
          documentId: doc.id,
        })),
        status: { status: DocumentStatusEnum.APPROVED },
      });

      toast.success(t("pod:messages.bulk_approve_success", { count: selectedDocuments.length }));
      setSelectedDocuments([]);
      refetchDocuments();
      refetchStats();
    } catch (error) {
      toast.error(t("pod:messages.bulk_approve_error"));
    }
  };

  const handleBulkReject = async () => {
    if (selectedDocuments.length === 0) {
      toast.error(t("pod:messages.no_documents_selected"));
      return;
    }

    if (!rejectionReason.trim()) {
      toast.error(t("pod:messages.rejection_reason_required"));
      setShowRejectionForm(true);
      return;
    }

    try {
      await bulkUpdateMutation.mutateAsync({
        documents: selectedDocuments.map(doc => ({
          shipItemId: doc.ship_item_id,
          documentId: doc.id,
        })),
        status: { 
          status: DocumentStatusEnum.REJECTED,
          rejection_reason: rejectionReason 
        },
      });

      toast.success(t("pod:messages.bulk_reject_success", { count: selectedDocuments.length }));
      setSelectedDocuments([]);
      setRejectionReason("");
      setShowRejectionForm(false);
      refetchDocuments();
      refetchStats();
    } catch (error) {
      toast.error(t("pod:messages.bulk_reject_error"));
    }
  };

  const handleRefresh = () => {
    refetchDocuments();
    refetchStats();
  };

  const handlePreview = async (document: ShipItemDocument) => {
    if (document.presigned_url) {
      await openInApp(document.presigned_url);
    } else {
      toast.error(t("pod:messages.no_url_error"));
    }
  };

  const getFileIcon = (fileExt: string) => {
    switch (fileExt.toLowerCase()) {
      case 'pdf':
        return <FileText className="h-4 w-4 text-red-500" />;
      case 'jpg':
      case 'jpeg':
      case 'png':
        return <FileText className="h-4 w-4 text-blue-500" />;
      default:
        return <FileText className="h-4 w-4 text-gray-500" />;
    }
  };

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

  // Loading state
  if (documentsLoading || statsLoading) {
    return (
      <div className="space-y-6">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {[...Array(3)].map((_, i) => (
            <Card key={i}>
              <CardContent className="p-4">
                <Skeleton className="h-8 w-16 mb-2" />
                <Skeleton className="h-4 w-24" />
              </CardContent>
            </Card>
          ))}
        </div>
        <Card>
          <CardContent className="p-4">
            <div className="space-y-3">
              {[...Array(5)].map((_, i) => (
                <div key={i} className="flex items-center space-x-4">
                  <Skeleton className="h-4 w-4" />
                  <Skeleton className="h-4 w-48" />
                  <Skeleton className="h-4 w-24" />
                  <Skeleton className="h-8 w-8" />
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Stats Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-2xl font-bold text-orange-600">{statsData.pending}</p>
                <p className="text-sm text-gray-600">{t("pod:labels.pending_review")}</p>
              </div>
              <Clock className="h-8 w-8 text-orange-500" />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-2xl font-bold text-green-600">{statsData.approved}</p>
                <p className="text-sm text-gray-600">{t("pod:labels.approved")}</p>
              </div>
              <CheckCircle className="h-8 w-8 text-green-500" />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-2xl font-bold text-red-600">{statsData.rejected}</p>
                <p className="text-sm text-gray-600">{t("pod:labels.rejected")}</p>
              </div>
              <XCircle className="h-8 w-8 text-red-500" />
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Bulk Actions */}
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <CardTitle className="flex items-center gap-2">
              <FileText className="h-5 w-5" />
              {t("pod:labels.pending_documents")}
            </CardTitle>
            <Button
              variant="outline"
              size="sm"
              onClick={handleRefresh}
              disabled={documentsLoading || bulkUpdateMutation.isPending}
            >
              <RefreshCw className={cn("h-4 w-4 mr-2", documentsLoading && "animate-spin")} />
              {t("common:buttons.refresh")}
            </Button>
          </div>
        </CardHeader>
        <CardContent>
          <div className="flex items-center gap-2 mb-4">
            <Button
              variant="default"
              onClick={handleBulkApprove}
              disabled={selectedDocuments.length === 0 || bulkUpdateMutation.isPending}
              className="bg-green-600 hover:bg-green-700"
            >
              <CheckCircle className="h-4 w-4 mr-2" />
              {t("pod:buttons.approve_selected", { count: selectedDocuments.length })}
            </Button>

            <Button
              variant="destructive"
              onClick={() => setShowRejectionForm(true)}
              disabled={selectedDocuments.length === 0 || bulkUpdateMutation.isPending}
            >
              <XCircle className="h-4 w-4 mr-2" />
              {t("pod:buttons.reject_selected", { count: selectedDocuments.length })}
            </Button>

            <div className="flex-1" />
            
            <span className="text-sm text-gray-500">
              {t("pod:messages.selected_count", { 
                current: selectedDocuments.length, 
                total: documents.length 
              })}
            </span>
          </div>

          {/* Documents Table */}
          {documents.length === 0 ? (
            <div className="text-center py-8">
              <AlertCircle className="h-12 w-12 text-gray-400 mx-auto mb-4" />
              <h3 className="text-lg font-medium text-gray-900 mb-2">
                {t("pod:labels.no_pending_documents")}
              </h3>
              <p className="text-gray-500">
                {t("pod:messages.all_documents_processed")}
              </p>
            </div>
          ) : (
            <div className="border rounded-lg overflow-hidden">
              <table className="w-full">
                <thead className="bg-gray-50">
                  <tr>
                    <th className="w-12 p-3">
                      <Checkbox
                        checked={isAllSelected}
                        onCheckedChange={handleSelectAll}
                      />
                    </th>
                    <th className="p-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                      {t("pod:labels.document")}
                    </th>
                    <th className="p-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                      {t("pod:labels.ship_item")}
                    </th>
                    <th className="p-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                      {t("pod:labels.uploader")}
                    </th>
                    <th className="p-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                      {t("pod:labels.upload_date")}
                    </th>
                    <th className="p-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                      {t("common:labels.actions")}
                    </th>
                  </tr>
                </thead>
                <tbody className="bg-white divide-y divide-gray-200">
                  {documents.map((document) => (
                    <tr key={document.id} className="hover:bg-gray-50">
                      <td className="p-3">
                        <Checkbox
                          checked={selectedDocuments.some(doc => doc.id === document.id)}
                          onCheckedChange={(checked) => handleDocumentSelection(document, checked as boolean)}
                        />
                      </td>
                      <td className="p-3">
                        <div className="flex items-center gap-2">
                          {getFileIcon(document.file_ext)}
                          <div>
                            <div className="text-sm font-medium text-gray-900 truncate max-w-xs">
                              {document.file_name || `${document.document_type.replace(/_/g, " ")}.${document.file_ext}`}
                            </div>
                            {document.container_id && (
                              <div className="text-xs text-gray-500">
                                {t("pod:labels.container")} #{document.container_id}
                              </div>
                            )}
                          </div>
                        </div>
                      </td>
                      <td className="p-3 text-sm text-gray-900">
                        #{document.ship_item_id}
                      </td>
                      <td className="p-3 text-sm text-gray-900">
                        {document.uploader || "-"}
                      </td>
                      <td className="p-3 text-sm text-gray-900">
                        {format(new Date(document.created_at), "MMM d, yyyy")}
                      </td>
                      <td className="p-3">
                        <div className="flex items-center gap-1">
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => handlePreview(document)}
                            disabled={!document.presigned_url}
                            title={t("common:buttons.view")}
                          >
                            <Eye className="h-4 w-4" />
                          </Button>
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => onDocumentSelect?.(document)}
                            title={t("pod:labels.view_details")}
                          >
                            <FileText className="h-4 w-4" />
                          </Button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Rejection Form Modal */}
      {showRejectionForm && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
          <div className="bg-white rounded-lg p-6 max-w-md w-full mx-4">
            <h3 className="text-lg font-medium text-gray-900 mb-4">
              {t("pod:labels.bulk_rejection_reason")}
            </h3>
            <textarea
              value={rejectionReason}
              onChange={(e: React.ChangeEvent<HTMLTextAreaElement>) => setRejectionReason(e.target.value)}
              placeholder={t("pod:placeholders.bulk_rejection_reason")}
              rows={4}
              className="w-full p-2 border border-gray-300 rounded-md resize-vertical mb-4"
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
                onClick={handleBulkReject}
                disabled={!rejectionReason.trim() || bulkUpdateMutation.isPending}
              >
                {t("pod:buttons.confirm_bulk_reject")}
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
