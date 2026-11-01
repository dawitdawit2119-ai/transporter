import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  truckApi,
  type TruckDeclaredFields,
  type TruckDocument,
} from "@/lib/api/trucks";
import { ApiError } from "./use-create-truck";

export function useTruckDocuments(truckId: string) {
  return useQuery({
    queryKey: ["truck-documents", truckId],
    queryFn: async () => {
      const response = await truckApi.getDocuments(truckId);
      if (!response.data) {
        throw new Error(response.error || "Failed to fetch documents");
      }

      const documents = response.data as TruckDocument[];

      // Filter to show only the latest document of each type
      const latestDocs: Record<string, TruckDocument> = {};

      documents.forEach(doc => {
        const type = doc.document_type;
        // Use created_at to determine which document is the latest
        // If created_at is missing, treat it as older than any existing document with a date
        const docDate = doc.created_at ? new Date(doc.created_at).getTime() : 0;
        const currentLatestDate = latestDocs[type]?.created_at
          ? new Date(latestDocs[type].created_at!).getTime()
          : -1;

        if (docDate > currentLatestDate) {
          latestDocs[type] = doc;
        }
      });

      return Object.values(latestDocs);
    },
    enabled: !!truckId,
  });
}

export function useUploadTruckDocument() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({
      truckId,
      file,
      documentType,
      declaredFields,
    }: {
      truckId: string;
      file: File;
      documentType: string;
      declaredFields?: TruckDeclaredFields;
    }): Promise<TruckDocument> => {
      const response = await truckApi.uploadDocument(
        truckId,
        file,
        documentType,
        declaredFields,
      );
      if (!response.data) {
        throw new ApiError(
          response.error || "Failed to upload document",
          response.status || 500,
        );
      }

      // Auto-activate truck if document is libre
      if (documentType.toLowerCase() === "libre") {
        try {
          const updateResponse = await truckApi.updateTruck(truckId, { status: "active" });
          if (updateResponse.error) {
            console.error("Failed to auto-activate truck:", updateResponse.error);
          }
        } catch (error) {
          console.error("Failed to auto-activate truck:", error);
        }
      }

      return response.data;
    },
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({
        queryKey: ["truck-documents", variables.truckId],
      });
      // Invalidate truck details to reflect status change
      queryClient.invalidateQueries({
        queryKey: ["truck", variables.truckId],
      });
      queryClient.invalidateQueries({
        queryKey: ["trucks"],
      });
    },
  });
}

export function useUpdateTruckDocument() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({
      truckId,
      documentId,
      updateData,
    }: {
      truckId: string;
      documentId: string;
      updateData: {
        document_type?: string;
        file?: File;
        declared_fields?: TruckDeclaredFields;
      };
    }): Promise<TruckDocument> => {
      const response = await truckApi.updateDocument(
        truckId,
        documentId,
        updateData,
      );
      if (!response.data) {
        throw new ApiError(
          response.error || "Failed to update document",
          response.status || 500,
        );
      }
      return response.data;
    },
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({
        queryKey: ["truck-documents", variables.truckId],
      });
    },
  });
}

export function useDeleteTruckDocument() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({
      truckId,
      documentId,
    }: {
      truckId: string;
      documentId: string;
    }) => {
      const response = await truckApi.deleteDocument(truckId, documentId);
      if (!response.data) {
        throw new Error(response.error || "Failed to delete document");
      }
      return response.data;
    },
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({
        queryKey: ["truck-documents", variables.truckId],
      });
    },
  });
}
