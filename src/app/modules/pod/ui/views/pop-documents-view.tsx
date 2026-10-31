"use client";

import React, { useState } from "react";
import { useTranslation } from "react-i18next";
import { ShipItemDocument, DocumentStatusEnum, ShipItemDocumentTypeEnum } from "@/types/ship";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { PopDocumentList } from "../components/pop-document-list";
import { PopDocumentPreview } from "../components/pop-document-preview";
import { PopBatchDashboard } from "../components/pop-batch-dashboard";
import { usePopDocuments, useUpdateDocumentStatus } from "../../server/hooks/use-pop-documents";
import { toast } from "sonner";
import { FileText, Search, Filter } from "lucide-react";

interface PopDocumentsViewProps {
  initialShipItemId?: number | string;
}

export function PopDocumentsView({ initialShipItemId }: PopDocumentsViewProps) {
  const { t } = useTranslation(["pod", "common"]);
  
  // State
  const [activeTab, setActiveTab] = useState("list");
  const [shipItemId, setShipItemId] = useState<number | string | undefined>(initialShipItemId);
  const [selectedDocument, setSelectedDocument] = useState<ShipItemDocument | null>(null);
  const [previewOpen, setPreviewOpen] = useState(false);

  // Filters state
  const [filters, setFilters] = useState({
    status: "",
    document_type: ShipItemDocumentTypeEnum.PROOF_OF_PAYMENT,
    container_id: "",
  });

  // Hooks
  const { data: documents, isLoading, refetch } = usePopDocuments({
    shipItemId,
    status: filters.status as DocumentStatusEnum || undefined,
    document_type: filters.document_type as ShipItemDocumentTypeEnum,
    container_id: filters.container_id ? parseInt(filters.container_id) : undefined,
  });

  const updateStatusMutation = useUpdateDocumentStatus();

  // Handlers
  const handleDocumentSelect = (document: ShipItemDocument) => {
    setSelectedDocument(document);
    setPreviewOpen(true);
  };

  const handleApprove = async (document: ShipItemDocument) => {
    try {
      await updateStatusMutation.mutateAsync({
        shipItemId: document.ship_item_id,
        documentId: document.id,
        status: { status: DocumentStatusEnum.APPROVED },
      });
      
      toast.success(t("pod:messages.bulk_approve_success", { count: 1 }));
      refetch();
    } catch (error) {
      toast.error(t("pod:messages.bulk_approve_error"));
    }
  };

  const handleReject = async (document: ShipItemDocument, reason: string) => {
    try {
      await updateStatusMutation.mutateAsync({
        shipItemId: document.ship_item_id,
        documentId: document.id,
        status: { 
          status: DocumentStatusEnum.REJECTED,
          rejection_reason: reason 
        },
      });
      
      toast.success(t("pod:messages.bulk_reject_success", { count: 1 }));
      refetch();
    } catch (error) {
      toast.error(t("pod:messages.bulk_reject_error"));
    }
  };

  const handleFilterChange = (key: string, value: string) => {
    setFilters(prev => ({ ...prev, [key]: value }));
  };

  const handleSearch = () => {
    if (shipItemId) {
      refetch();
    }
  };

  const handleTabChange = (value: string) => {
    setActiveTab(value);
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row gap-4 items-start sm:items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">
            {t("pod:title")}
          </h1>
          <p className="text-gray-600 mt-1">
            {t("pod:subtitle")}
          </p>
        </div>
      </div>

      {/* Search and Filters */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Filter className="h-5 w-5" />
            {t("pod:labels.filters")}
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
            <div>
              <Label htmlFor="shipItemId">{t("pod:labels.ship_item")}</Label>
              <Input
                id="shipItemId"
                type="text"
                placeholder={t("pod:placeholders.ship_item_id")}
                value={shipItemId?.toString() || ""}
                onChange={(e) => setShipItemId(e.target.value || undefined)}
              />
            </div>
            
            <div>
              <Label htmlFor="status">{t("pod:labels.status")}</Label>
              <select
                id="status"
                className="w-full p-2 border border-gray-300 rounded-md"
                value={filters.status}
                onChange={(e) => handleFilterChange("status", e.target.value)}
              >
                <option value="">{t("pod:placeholders.all_status")}</option>
                <option value={DocumentStatusEnum.PENDING}>
                  {t("pod:status.pending")}
                </option>
                <option value={DocumentStatusEnum.APPROVED}>
                  {t("pod:status.approved")}
                </option>
                <option value={DocumentStatusEnum.REJECTED}>
                  {t("pod:status.rejected")}
                </option>
              </select>
            </div>

            <div>
              <Label htmlFor="documentType">{t("pod:labels.document_type")}</Label>
              <select
                id="documentType"
                className="w-full p-2 border border-gray-300 rounded-md"
                value={filters.document_type}
                onChange={(e) => handleFilterChange("document_type", e.target.value)}
              >
                <option value="">{t("pod:placeholders.all_types")}</option>
                <option value={ShipItemDocumentTypeEnum.PROOF_OF_PAYMENT}>
                  {t("pod:document_types.proof_of_payment")}
                </option>
                <option value={ShipItemDocumentTypeEnum.PROOF_OF_DELIVERY}>
                  {t("pod:document_types.proof_of_delivery")}
                </option>
                <option value={ShipItemDocumentTypeEnum.CONTAINER_INTERCHANGE_DOCUMENT}>
                  {t("pod:document_types.container_interchange")}
                </option>
              </select>
            </div>

            <div>
              <Label htmlFor="containerId">{t("pod:labels.container_id")}</Label>
              <Input
                id="containerId"
                type="number"
                placeholder={t("pod:placeholders.container_id")}
                value={filters.container_id}
                onChange={(e) => handleFilterChange("container_id", e.target.value)}
              />
            </div>
          </div>

          <div className="flex gap-2 mt-4">
            <Button onClick={handleSearch} disabled={isLoading}>
              <Search className="h-4 w-4 mr-2" />
              {t("common:buttons.search")}
            </Button>
            <Button
              variant="outline"
              onClick={() => {
                setFilters({
                  status: "",
                  document_type: ShipItemDocumentTypeEnum.PROOF_OF_PAYMENT,
                  container_id: "",
                });
                setShipItemId(undefined);
              }}
            >
              {t("common:buttons.clear_filters")}
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* Main Content */}
      <div className="space-y-4">
        {/* Tab Navigation */}
        <div className="flex gap-2 p-1 bg-gray-100 rounded-lg w-fit">
          <Button
            variant={activeTab === "list" ? "default" : "ghost"}
            size="sm"
            onClick={() => handleTabChange("list")}
            className="flex items-center gap-2"
          >
            <FileText className="h-4 w-4" />
            {t("pod:labels.documents")}
          </Button>
          <Button
            variant={activeTab === "batch" ? "default" : "ghost"}
            size="sm"
            onClick={() => handleTabChange("batch")}
            className="flex items-center gap-2"
          >
            <Filter className="h-4 w-4" />
            {t("pod:labels.pending_documents")}
          </Button>
        </div>

        {/* Tab Content */}
        {activeTab === "list" && (
          <PopDocumentList
            documents={documents || []}
            shipItemId={shipItemId}
            onDocumentSelect={handleDocumentSelect}
            onApprove={handleApprove}
            onReject={handleReject}
            showFilters={false} // Filters are shown above
            showActions={true}
            loading={isLoading}
          />
        )}

        {activeTab === "batch" && (
          <PopBatchDashboard
            onDocumentSelect={handleDocumentSelect}
          />
        )}
      </div>

      {/* Document Preview Modal */}
      <PopDocumentPreview
        document={selectedDocument}
        open={previewOpen}
        onClose={() => {
          setPreviewOpen(false);
          setSelectedDocument(null);
        }}
        onApprove={handleApprove}
        onReject={handleReject}
        loading={updateStatusMutation.isPending}
      />
    </div>
  );
}
