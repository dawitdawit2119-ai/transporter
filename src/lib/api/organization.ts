import { request, type ApiResponse } from "@/lib/api-client";
import { appendDeclaredFields } from "@/components/verification/api";
import type { VerificationSummary } from "@/components/verification/types";

/** Contract §2: typed from the document, sent as one JSON multipart field. */
export type DeclaredFieldsPayload = Record<string, unknown>;

export interface OrganizationDocument {
  id: number;
  document_type: string;
  file_path: string;
  presigned_url?: string; // Pre-signed URL when fetched via GET /{id}/get
  truck_id?: number | null;
  driver_id?: number | null;
  organization_id?: number;
  entity_type?: string;
  status?: string;
  deleted?: boolean;
  created_at?: string;
  updated_at?: string;
  rejection_reason?: string | null;
  /** Verification summary (contract §5); missing on old uploads. */
  verification?: VerificationSummary | null;
}

export interface CreateOrganizationDocumentRequest {
  file: File;
  document_type: string;
  declared_fields?: DeclaredFieldsPayload;
}

export interface UpdateOrganizationDocumentRequest {
  document_type?: string;
  file?: File; // Optional file for overwrite
  declared_fields?: DeclaredFieldsPayload;
}

export interface OrganizationDocumentListResponse {
  items: OrganizationDocument[];
  total?: number;
}

export const organizationApi = {
  /**
   * Upload a document for the organization
   * POST /api/v1/organization/documents
   */
  uploadDocument: async (
    file: File,
    documentType: string,
    declaredFields?: DeclaredFieldsPayload,
  ) => {
    const formData = new FormData();
    formData.append("file", file);
    formData.append("document_type", documentType);
    appendDeclaredFields(formData, declaredFields);

    return request<OrganizationDocument>("/organization/documents", {
      method: "POST",
      body: formData,
    });
  },

  /**
   * List all documents for the organization
   * GET /api/v1/organization/documents/list
   */
  listDocuments: async () => {
    const response = await request<OrganizationDocument[] | { items: OrganizationDocument[] }>("/organization/documents/list");

    if (response.data) {
      // API might return array directly or wrapped in object
      const items = Array.isArray(response.data) ? response.data : response.data.items || [];
      return { ...response, data: items as OrganizationDocument[] };
    }

    return response as unknown as ApiResponse<OrganizationDocument[]>;
  },

  /**
   * Get a document with pre-signed URL
   * GET /api/v1/organization/documents/{document_id}/get
   */
  getDocument: async (documentId: string | number) => {
    return request<OrganizationDocument>(`/organization/documents/${documentId}/get`);
  },

  /**
   * Update document metadata (and optionally overwrite file)
   * PATCH /api/v1/organization/documents/{document_id}/update
   */
  updateDocument: async (
    documentId: string | number,
    data: UpdateOrganizationDocumentRequest,
  ) => {
    const formData = new FormData();

    if (data.document_type) {
      formData.append("document_type", data.document_type);
    }
    if (data.file) {
      formData.append("file", data.file);
    }
    appendDeclaredFields(formData, data.declared_fields);

    return request<OrganizationDocument>(
      `/organization/documents/${documentId}/update`,
      {
        method: "PATCH",
        body: formData,
      }
    );
  },

  /**
   * Delete a document
   * DELETE /api/v1/organization/documents/{document_id}/delete
   */
  deleteDocument: async (documentId: string | number) => {
    const response = await request<{ success: boolean }>(
      `/organization/documents/${documentId}/delete`,
      {
        method: "DELETE"
      }
    );

    if (response.status === 204) {
      return { data: { success: true }, status: 204 };
    }

    return response;
  },
};
