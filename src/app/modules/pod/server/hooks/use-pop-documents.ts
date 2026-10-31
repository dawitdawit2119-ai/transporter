import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { shipApi } from "@/lib/api/ships";
import { ShipItemDocument, ShipItemDocumentTypeEnum, DocumentStatusEnum } from "@/types/ship";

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
      
      const queryParams = new URLSearchParams();
      
      // Add filters
      if (params.status) queryParams.append('status', params.status);
      if (params.document_type) queryParams.append('document_type', params.document_type);
      if (params.container_id) queryParams.append('container_id', params.container_id.toString());
      
      const queryString = queryParams.toString();
      const endpoint = queryString
        ? `/ship-item/${params.shipItemId}/documents/?${queryString}`
        : `/ship-item/${params.shipItemId}/documents/`;

      const response = await shipApi.getShipItemDocuments(params.shipItemId, {
        container_id: params.container_id,
      });
      
      // Get the actual data from the API response
      const documents = response.data || [];
      
      // Filter client-side for status since the API might not support it yet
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
      // This would be a new endpoint: /ship-item/documents/batch
      // For now, we'll simulate with existing endpoints
      const queryParams = new URLSearchParams();
      
      if (params.status) queryParams.append('status', params.status);
      if (params.document_type) queryParams.append('document_type', params.document_type);
      if (params.limit) queryParams.append('limit', params.limit.toString());
      if (params.offset) queryParams.append('offset', params.offset.toString());
      
      // TODO: Replace with actual batch endpoint when available
      // For now, return empty response
      return {
        documents: [],
        total: 0,
        limit: params.limit || 50,
        offset: params.offset || 0,
      } as PopDocumentsBatchResponse;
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
      // This would be a new endpoint: /ship-item/{shipItemId}/documents/{documentId}/status
      const endpoint = `/ship-item/${shipItemId}/documents/${documentId}/status`;
      
      // TODO: Implement actual API call when endpoint is available
      console.log('Updating document status:', { shipItemId, documentId, status });
      
      // Simulate API call
      await new Promise(resolve => setTimeout(resolve, 1000));
      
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
    queryFn: async () => {
      // This would be a new endpoint for statistics
      // TODO: Implement actual API call
      return {
        pending: 0,
        approved: 0,
        rejected: 0,
      };
    },
  });
}
