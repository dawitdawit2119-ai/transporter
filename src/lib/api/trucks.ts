import { authFetch, request, tokenStorage } from "../api-client";
import i18n from "@/i18n";
import { appendDeclaredFields } from "@/components/verification/api";
import type { VerificationSummary } from "@/components/verification/types";

/** Contract §2 declared fields for a libre: plate_number, vin, owner_name. */
export type TruckDeclaredFields = Record<string, unknown>;

/**
 * Get authorization headers with Bearer token
 */
function getAuthHeaders(): Record<string, string> {
  const token = tokenStorage.getAccessToken();
  return {
    "Accept-Language": i18n.language || "en",
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
  };
}

export interface Truck {
  id: number;
  vin: string;
  plate_number: string;
  status: "active" | "inactive" | "maintenance" | "out_of_service";
  truck_type: "flatbed" | "trailer";
  registration_date: string;
  gov_id: string | null;
  make: string | null;
  model: string | null;
  year: number | null;
  color: string | null;
  capacity_quintal: number;
  libre_key: string | null;
  gps_device_id: number | null;
  created_at?: string;
}

export interface TruckDocument {
  id: number;
  document_type: string;
  file_url?: string;
  presigned_url?: string;
  created_at?: string;
  status?: string | null;
  rejection_reason?: string | null;
  /** Verification summary (contract §5); missing on old uploads. */
  verification?: VerificationSummary | null;
}

export interface CreateTruckRequest {
  vin: string;
  plate_number: string;
  status: "active" | "inactive" | "maintenance" | "out_of_service";
  truck_type: "flatbed" | "trailer";
  registration_date: string;
  gov_id?: string | null;
  make?: string | null;
  model?: string | null;
  year?: number | null;
  color?: string | null;
  capacity_quintal: number;
  libre_key?: string | null;
  gps_device_id?: number | null;
}

export type UpdateTruckRequest = Partial<CreateTruckRequest>;

export interface GetTrucksParams {
  page?: number;
  per_page?: number;
  status?: string | null;
  truck_type?: "flatbed" | "trailer" | null;
  vin?: string | null;
  plate_number?: string | null;
  make?: string | null;
  model?: string | null;
  year?: number | null;
  color?: string | null;
  capacity_quintal?: number | null;
  registration_date?: string | null;
  gov_id?: string | null;
  gps_device_id?: number | null;
}

export interface PaginatedTrucksResponse {
  status: boolean;
  message: string;
  total: number;
  page: number;
  per_page: number;
  pages: number;
  items: Truck[];
}

export const truckApi = {
  /**
   * Get trucks with pagination and filtering
   */
  getTrucks: async (params?: GetTrucksParams) => {
    const queryParams = new URLSearchParams();

    if (params) {
      Object.entries(params).forEach(([key, value]) => {
        if (value !== undefined && value !== null && value !== "") {
          queryParams.append(key, String(value));
        }
      });
    }

    const queryString = queryParams.toString();
    const endpoint = queryString ? `/truck/?${queryString}` : "/truck/";

    return request<PaginatedTrucksResponse>(endpoint);
  },

  /**
   * Get a single truck by ID
   */
  getTruck: async (id: string) => {
    return request<Truck>(`/truck/${id}`);
  },

  /**
   * Create a new truck
   */
  createTruck: async (data: CreateTruckRequest) => {
    return request<Truck>("/truck/", {
      method: "POST",
      body: JSON.stringify(data),
    });
  },

  /**
   * Update an existing truck
   */
  updateTruck: async (id: string, data: UpdateTruckRequest) => {
    return request<Truck>(`/truck/${id}`, {
      method: "PATCH",
      body: JSON.stringify(data),
    });
  },

  /**
   * Delete a truck
   */
  deleteTruck: async (id: string) => {
    return request<{ message: string }>(`/truck/${id}`, {
      method: "DELETE",
    });
  },

  /**
   * Upload a document for a truck
   */
  uploadDocument: async (
    id: string,
    file: File,
    documentType: string,
    declaredFields?: TruckDeclaredFields,
  ) => {
    const formData = new FormData();
    formData.append("file", file);
    formData.append("document_type", documentType);
    appendDeclaredFields(formData, declaredFields);

    const API_URL = process.env.NEXT_PUBLIC_API_URL;

    const response = await authFetch(`${API_URL}/truck/${id}/documents`, {
      method: "POST",
      headers: getAuthHeaders(),
      credentials: "include",
      body: formData,
    });

    const status = response.status;
    const text = await response.text();
    const result = text ? JSON.parse(text) : undefined;

    if (!response.ok) {
      return {
        error: result?.detail || result?.message || "Failed to upload document",
        status,
      };
    }

    return { data: result, status };
  },

  /**
   * Get documents for a truck
   */
  getDocuments: async (id: string) => {
    const API_URL = process.env.NEXT_PUBLIC_API_URL;

    const response = await authFetch(`${API_URL}/truck/${id}/documents`, {
      method: "GET",
      headers: getAuthHeaders(),
      credentials: "include",
    });

    const status = response.status;
    const text = await response.text();
    const result = text ? JSON.parse(text) : undefined;

    if (!response.ok) {
      return {
        error: result?.detail || result?.message || "Failed to get documents",
        status,
      };
    }

    // API returns an array of documents
    return { data: Array.isArray(result) ? result : [], status };
  },

  /**
   * Get a specific document for a truck
   */
  getDocument: async (id: string, documentId: string) => {
    const API_URL = process.env.NEXT_PUBLIC_API_URL;

    const response = await authFetch(
      `${API_URL}/truck/${id}/documents/${documentId}`,
      {
        method: "GET",
        headers: getAuthHeaders(),
        credentials: "include",
      },
    );

    const status = response.status;
    const text = await response.text();
    const result = text ? JSON.parse(text) : undefined;

    if (!response.ok) {
      return {
        error: result?.detail || result?.message || "Failed to get document",
        status,
      };
    }

    return { data: result, status };
  },

  /**
   * Update a document for a truck
   */
  updateDocument: async (
    id: string,
    documentId: string,
    updateData: {
      document_type?: string;
      file?: File;
      declared_fields?: TruckDeclaredFields;
    },
  ) => {
    const API_URL = process.env.NEXT_PUBLIC_API_URL;

    const formData = new FormData();
    if (updateData.document_type) {
      formData.append("document_type", updateData.document_type);
    }
    if (updateData.file) {
      formData.append("file", updateData.file);
    }
    appendDeclaredFields(formData, updateData.declared_fields);

    const response = await authFetch(
      `${API_URL}/truck/${id}/documents/${documentId}`,
      {
        method: "PATCH",
        headers: getAuthHeaders(),
        credentials: "include",
        body: formData,
      },
    );

    const status = response.status;
    const text = await response.text();
    const result = text ? JSON.parse(text) : undefined;

    if (!response.ok) {
      return {
        error: result?.detail || result?.message || "Failed to update document",
        status,
      };
    }

    return { data: result, status };
  },

  /**
   * Delete a document for a truck
   */
  deleteDocument: async (id: string, documentId: string) => {
    const API_URL = process.env.NEXT_PUBLIC_API_URL;

    const response = await authFetch(
      `${API_URL}/truck/${id}/documents/${documentId}`,
      {
        method: "DELETE",
        headers: getAuthHeaders(),
        credentials: "include",
      },
    );

    const status = response.status;

    if (!response.ok) {
      const text = await response.text();
      const result = text ? JSON.parse(text) : undefined;
      return {
        error: result?.detail || result?.message || "Failed to delete document",
        status,
      };
    }

    return { data: { success: true }, status };
  },
};
