"use client";

import React, { useState, useMemo } from "react";
import { useTranslation } from "react-i18next";
import { ShipItemDocument, ShipItemDocumentTypeEnum, DocumentStatusEnum } from "@/types/ship";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Input } from "@/components/ui/input";
import { FileText, Eye, Download, Clock, CheckCircle, XCircle, Filter } from "lucide-react";
import { format } from "date-fns";
import { toast } from "sonner";
import { openInApp } from "@/lib/utils/open-in-app";
import { cn } from "@/lib/utils";

interface PopDocumentListProps {
  documents: ShipItemDocument[];
  shipItemId?: number | string;
  onDocumentSelect?: (document: ShipItemDocument) => void;
  onApprove?: (document: ShipItemDocument) => void;
  onReject?: (document: ShipItemDocument, reason: string) => void;
  showFilters?: boolean;
  showActions?: boolean;
  loading?: boolean;
}

export function PopDocumentList({
  documents,
  shipItemId,
  onDocumentSelect,
  onApprove,
  onReject,
  showFilters = true,
  showActions = true,
  loading = false,
}: PopDocumentListProps) {
  const { t } = useTranslation(["pod", "common"]);
  
  // Filter states
  const [filters, setFilters] = useState({
    status: "",
    document_type: ShipItemDocumentTypeEnum.PROOF_OF_PAYMENT,
    container_id: "",
  });

  // Filter documents based on current filters
  const filteredDocuments = useMemo(() => {
    return documents.filter((doc) => {
      // Filter by status
      if (filters.status && doc.status !== filters.status) {
        return false;
      }
      
      // Filter by document type
      if (filters.document_type && doc.document_type !== filters.document_type) {
        return false;
      }
      
      // Filter by container ID
      if (filters.container_id && doc.container_id?.toString() !== filters.container_id) {
        return false;
      }
      
      // Filter out deleted documents
      if (doc.deleted) {
        return false;
      }
      
      return true;
    });
  }, [documents, filters]);

  const handleFilterChange = (key: string, value: string) => {
    setFilters(prev => ({ ...prev, [key]: value }));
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

  const getStatusIcon = (status?: DocumentStatusEnum) => {
    switch (status) {
      case DocumentStatusEnum.PENDING:
        return <Clock className="h-3 w-3" />;
      case DocumentStatusEnum.APPROVED:
        return <CheckCircle className="h-3 w-3" />;
      case DocumentStatusEnum.REJECTED:
        return <XCircle className="h-3 w-3" />;
      default:
        return <FileText className="h-3 w-3" />;
    }
  };

  const getFileIcon = (fileExt: string) => {
    switch (fileExt.toLowerCase()) {
      case 'pdf':
        return <FileText className="h-5 w-5 text-red-500" />;
      case 'jpg':
      case 'jpeg':
      case 'png':
        return <FileText className="h-5 w-5 text-blue-500" />;
      default:
        return <FileText className="h-5 w-5 text-gray-500" />;
    }
  };

  const handlePreview = async (document: ShipItemDocument) => {
    if (document.presigned_url) {
      await openInApp(document.presigned_url);
    } else {
      toast.error(t("pod:messages.no_url_error"));
    }
  };

  const handleDownload = async (document: ShipItemDocument) => {
    if (document.presigned_url) {
      await openInApp(document.presigned_url);
    } else {
      toast.error(t("pod:messages.no_url_error"));
    }
  };

  if (loading) {
    return (
      <div className="space-y-4">
        {[...Array(3)].map((_, i) => (
          <Card key={i} className="animate-pulse">
            <CardContent className="p-4">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div className="h-10 w-10 bg-gray-200 rounded"></div>
                  <div className="space-y-2">
                    <div className="h-4 bg-gray-200 rounded w-48"></div>
                    <div className="h-3 bg-gray-200 rounded w-32"></div>
                  </div>
                </div>
                <div className="h-8 w-8 bg-gray-200 rounded"></div>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {/* Filters */}
      {showFilters && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-lg">
              <Filter className="h-5 w-5" />
              {t("pod:labels.filters")}
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div>
                <label className="text-sm font-medium mb-2 block">
                  {t("pod:labels.status")}
                </label>
                <Select
                  value={filters.status}
                  onValueChange={(value) => handleFilterChange("status", value)}
                >
                  <SelectTrigger>
                    <SelectValue placeholder={t("pod:placeholders.all_status")} />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="">{t("pod:labels.all_status")}</SelectItem>
                    <SelectItem value={DocumentStatusEnum.PENDING}>
                      {t("pod:status.pending")}
                    </SelectItem>
                    <SelectItem value={DocumentStatusEnum.APPROVED}>
                      {t("pod:status.approved")}
                    </SelectItem>
                    <SelectItem value={DocumentStatusEnum.REJECTED}>
                      {t("pod:status.rejected")}
                    </SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div>
                <label className="text-sm font-medium mb-2 block">
                  {t("pod:labels.document_type")}
                </label>
                <Select
                  value={filters.document_type}
                  onValueChange={(value) => handleFilterChange("document_type", value)}
                >
                  <SelectTrigger>
                    <SelectValue placeholder={t("pod:placeholders.all_types")} />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="">{t("pod:labels.all_types")}</SelectItem>
                    <SelectItem value={ShipItemDocumentTypeEnum.PROOF_OF_PAYMENT}>
                      {t("pod:document_types.proof_of_payment")}
                    </SelectItem>
                    <SelectItem value={ShipItemDocumentTypeEnum.PROOF_OF_DELIVERY}>
                      {t("pod:document_types.proof_of_delivery")}
                    </SelectItem>
                    <SelectItem value={ShipItemDocumentTypeEnum.CONTAINER_INTERCHANGE_DOCUMENT}>
                      {t("pod:document_types.container_interchange")}
                    </SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div>
                <label className="text-sm font-medium mb-2 block">
                  {t("pod:labels.container_id")}
                </label>
                <Input
                  type="number"
                  placeholder={t("pod:placeholders.container_id")}
                  value={filters.container_id}
                  onChange={(e) => handleFilterChange("container_id", e.target.value)}
                />
              </div>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Documents List */}
      <div className="space-y-3">
        {filteredDocuments.length === 0 ? (
          <Card>
            <CardContent className="text-center py-8">
              <FileText className="h-12 w-12 text-gray-400 mx-auto mb-4" />
              <h3 className="text-lg font-medium text-gray-900 mb-2">
                {t("pod:labels.no_documents")}
              </h3>
              <p className="text-gray-500">
                {documents.length === 0
                  ? t("pod:messages.no_documents_uploaded")
                  : t("pod:messages.no_documents_match_filters")}
              </p>
            </CardContent>
          </Card>
        ) : (
          filteredDocuments.map((document) => (
            <Card key={document.id} className="hover:shadow-md transition-shadow">
              <CardContent className="p-4">
                <div className="flex items-start justify-between gap-4">
                  {/* Document Info */}
                  <div className="flex items-start gap-3 flex-1 min-w-0">
                    <div className="flex-shrink-0">
                      {getFileIcon(document.file_ext)}
                    </div>
                    <div className="flex-1 min-w-0">
                      <h4 className="font-medium text-gray-900 truncate">
                        {document.file_name ||
                          `${document.document_type.replace(/_/g, " ")}.${document.file_ext}`}
                      </h4>
                      <div className="flex flex-wrap items-center gap-2 mt-1">
                        <span className="text-sm text-gray-500">
                          {format(new Date(document.created_at), "MMM d, yyyy")}
                        </span>
                        {document.uploader && (
                          <span className="text-sm text-gray-500">
                            • {t("pod:labels.uploaded_by")}: {document.uploader}
                          </span>
                        )}
                        {document.container_id && (
                          <Badge variant="outline" className="text-xs">
                            {t("pod:labels.container")} #{document.container_id}
                          </Badge>
                        )}
                      </div>
                    </div>
                  </div>

                  {/* Status Badge */}
                  <div className="flex items-center gap-2">
                    <Badge
                      variant="outline"
                      className={cn(
                        "flex items-center gap-1",
                        getStatusColor(document.status)
                      )}
                    >
                      {getStatusIcon(document.status)}
                      {document.status || t("pod:status.unknown")}
                    </Badge>
                  </div>
                </div>

                {/* Actions */}
                <div className="flex items-center gap-2 mt-4 pt-4 border-t">
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => handlePreview(document)}
                    disabled={!document.presigned_url}
                  >
                    <Eye className="h-4 w-4 mr-1" />
                    {t("common:buttons.view")}
                  </Button>
                  
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => handleDownload(document)}
                    disabled={!document.presigned_url}
                  >
                    <Download className="h-4 w-4 mr-1" />
                    {t("common:buttons.download")}
                  </Button>

                  {showActions && document.status === DocumentStatusEnum.PENDING && (
                    <>
                      <Button
                        variant="default"
                        size="sm"
                        onClick={() => onApprove?.(document)}
                        className="bg-green-600 hover:bg-green-700"
                      >
                        <CheckCircle className="h-4 w-4 mr-1" />
                        {t("common:buttons.approve")}
                      </Button>
                      
                      <Button
                        variant="destructive"
                        size="sm"
                        onClick={() => onReject?.(document, "")}
                      >
                        <XCircle className="h-4 w-4 mr-1" />
                        {t("common:buttons.reject")}
                      </Button>
                    </>
                  )}
                </div>
              </CardContent>
            </Card>
          ))
        )}
      </div>

      {/* Summary */}
      {documents.length > 0 && (
        <div className="text-sm text-gray-500 text-center">
          {t("pod:messages.showing_results", {
            current: filteredDocuments.length,
            total: documents.length,
          })}
        </div>
      )}
    </div>
  );
}
