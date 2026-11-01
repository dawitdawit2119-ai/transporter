import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { shipApi } from "@/lib/api/ships";
import { apiFetchJson } from "@/lib/api-client";
import { ShipItemDocument, ShipItemDocumentTypeEnum, DocumentStatusEnum } from "@/types/ship";

// The backend returns lowercase statuses ("pending"); the UI compares against
// DocumentStatusEnum ("PENDING"), so normalize once here.
function normalizeDocument<T extends { status?: unknown }>(doc: T): T {
  return typeof doc.status === "string"
    ? { ...doc, status: doc.status.toUpperCase() as DocumentStatusEnum }
    : doc;
}

export interface PopDocumentsParams {
  shipItemId?: number | string;
  status?: DocumentStatusEnum;
  document_type?: ShipItemDocumentTypeEnum;
  container_id?: number;
  page?: number;
  per_page?: number;
}

export interface PopDocumentsBatchParams {
  status?: DocumentStatusEnum;
  document_type?: ShipItemDocumentTypeEnum;
  limit?: number;
  offset?: number;
}

export interface PopDocumentsBatchResponse {
  documents: (ShipItemDocument & { ship_item: { id: number; shipment_id: number; price: number; currency: string } })[];
  total: number;
  limit: number;
  offset: number;
}

export interface UpdateDocumentStatusParams {
  status: DocumentStatusEnum;
  rejection_reason?: string;
}

// Hook for getting documents for a specific ship item
export function usePopDocuments(params: PopDocumentsParams) {
  return useQuery({
    queryKey: ["pop-documents", params],
    queryFn: async () => {
      if (!params.shipItemId) return [];
      
      const response = await shipApi.getShipItemDocuments(params.shipItemId, {
        container_id: params.container_id,
      });

      const documents = (response.data || []).map(normalizeDocument);

      let filteredDocuments = documents;
      if (params.status) {
        filteredDocuments = filteredDocuments.filter((doc: ShipItemDocument) => doc.status === params.status);
      }
      if (params.document_type) {
        filteredDocuments = filteredDocuments.filter((doc: ShipItemDocument) => doc.document_type === params.document_type);
      }
      
      return filteredDocuments;
    },
    enabled: !!params.shipItemId,
  });
}

// Hook for getting batch documents (for dashboard)
export function usePopDocumentsBatch(params: PopDocumentsBatchParams) {
  return useQuery({
    queryKey: ["pop-documents-batch", params],
    queryFn: async () => {
      const queryParams = new URLSearchParams();
      if (params.status) queryParams.append("status", params.status.toLowerCase());
      queryParams.append("document_type", params.document_type ?? ShipItemDocumentTypeEnum.PROOF_OF_PAYMENT);
      if (params.limit) queryParams.append("limit", params.limit.toString());
      if (params.offset) queryParams.append("offset", params.offset.toString());

      const data = await apiFetchJson<PopDocumentsBatchResponse>(
        `/ship-item/documents/batch?${queryParams.toString()}`,
      );
      return { ...data, documents: data.documents.map(normalizeDocument) };
    },
  });
}

// Hook for updating document status
export function useUpdateDocumentStatus() {
  const queryClient = useQueryClient();
  
  return useMutation({
    mutationFn: async ({ 
      shipItemId, 
      documentId, 
      status 
    }: { 
      shipItemId: number | string; 
      documentId: number | string; 
      status: UpdateDocumentStatusParams;
    }) => {
      await apiFetchJson(`/ship-item/${shipItemId}/documents/${documentId}/status`, {
        method: "PATCH",
        body: JSON.stringify({
          status: status.status.toLowerCase(),
          rejection_reason: status.rejection_reason,
        }),
      });
      return { success: true };
    },
    onSuccess: (_, { shipItemId }) => {
      // Invalidate related queries
      queryClient.invalidateQueries({ queryKey: ["pop-documents"] });
      queryClient.invalidateQueries({ queryKey: ["pop-documents-batch"] });
      queryClient.invalidateQueries({ queryKey: ["ship-item-documents", shipItemId] });
    },
  });
}

// Hook for bulk status updates
export function useBulkUpdateDocumentStatus() {
  const queryClient = useQueryClient();
  const updateStatus = useUpdateDocumentStatus();
  
  return useMutation({
    mutationFn: async ({ 
      documents, 
      status 
    }: { 
      documents: { shipItemId: number | string; documentId: number | string }[]; 
      status: UpdateDocumentStatusParams;
    }) => {
      // Process all documents in parallel
      const promises = documents.map(({ shipItemId, documentId }) =>
        updateStatus.mutateAsync({ shipItemId, documentId, status })
      );
      
      await Promise.all(promises);
      
      return { success: true, count: documents.length };
    },
    onSuccess: () => {
      // Invalidate all related queries
      queryClient.invalidateQueries({ queryKey: ["pop-documents"] });
      queryClient.invalidateQueries({ queryKey: ["pop-documents-batch"] });
      queryClient.invalidateQueries({ queryKey: ["ship-item-documents"] });
    },
  });
}

// Hook for getting document statistics
export function usePopDocumentStats() {
  return useQuery({
    queryKey: ["pop-document-stats"],
    queryFn: async () =>
      apiFetchJson<{ pending: number; approved: number; rejected: number; total?: number }>(
        `/ship-item/documents/stats?document_type=${ShipItemDocumentTypeEnum.PROOF_OF_PAYMENT}`,
      ),
  });
}
