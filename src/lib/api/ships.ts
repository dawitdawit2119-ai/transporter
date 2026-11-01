import { authFetch, request, tokenStorage } from "../api-client";
import { apiRequest } from "../api";
import i18n from "@/i18n";
import { appendDeclaredFields } from "@/components/verification/api";
import {
  Ship,
  ShipDocument,
  ShipItem,
  ShipItemDocument,
  PaymentResponse,
  CreateOrderRequest,
  CreateOrderResponse,
  ShipDocumentsResponse,
  TrackShipResponse,
} from "@/types/ship";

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

export interface BaseResponse {
  status: boolean;
  message: string;
}

export interface GetShipsParams {
  page?: number;
  per_page?: number;
  ship_id?: number | string;
  transporter_id?: number | string;
  truck_id?: number | string;
  driver_id?: number | string;
}

export interface GetShipItemsParams {
  page?: number;
  per_page?: number;
  ship_id?: number | string;
  transporter_id?: number | string;
  truck_id?: number | string;
  driver_id?: number | string;
}

export interface PaginatedShipItemsResponse {
  status: boolean;
  message: string;
  total: number;
  page: number;
  pages: number;
  per_page: number;
  items: ShipItem[];
}

export interface PaginatedShipsResponse {
  status: boolean;
  message: string;
  total: number;
  page: number;
  pages: number;
  per_page: number;
  items: Ship[];
}

export interface AssignTruckRequest {
  truck_id: number;
}

export interface AssignDriverRequest {
  driver_id: number;
}

export interface PaginatedDocumentsResponse {
  status: boolean;
  message: string;
  total: number;
  page: number;
  pages: number;
  per_page: number;
  items: ShipDocument[];
}

export interface ShipperInfo {
  name: string;
  email: string;
  phone: string;
}

export interface ShipperInfoResponse {
  status: boolean;
  error_message: string | null;
  success_message: string;
  result: ShipperInfo;
}

export interface GetShipperInfoParams {
  ship_id: number | string;
  payment_id: number | string;
}

export interface ManualConfirmationRequest {
  payment_id: number;
  ship_id: number;
  reference_id?: string;
  reference_url?: string;
  date?: string; // ISO date string
  note?: string;
  reference_doc_file?: File;
  transaction_receipt?: File;
  /** Commission receipt fields (document-verification contract §2), sent as plain form fields. */
  amount?: number;
  bank?: CommissionReceiptBank;
  /** Last 8 digits of the payer account; CBE needs it for the lookup. */
  account_suffix?: string;
  /** Same values as the plain fields, as the contract's `declared_fields` JSON. */
  declared_fields?: Record<string, unknown>;
}

export const COMMISSION_RECEIPT_BANKS = [
  "cbe",
  "telebirr",
  "cbe_birr",
  "awash",
  "dashen",
  "abyssinia",
  "other",
] as const;
export type CommissionReceiptBank = (typeof COMMISSION_RECEIPT_BANKS)[number];

export const shipApi = {
  /**
   * Get assigned ships for transporter
   */
  getShips: async (params?: GetShipsParams) => {
    const queryParams = new URLSearchParams();
    if (params) {
      if (params.page) queryParams.append("page", params.page.toString());
      if (params.per_page)
        queryParams.append("per_page", params.per_page.toString());
    }
    const queryString = queryParams.toString();
    const endpoint = queryString
      ? `/ship/transporter/?${queryString}`
      : "/ship/transporter/";

    return request<PaginatedShipsResponse>(endpoint);
  },

  /**
   * Get ship items (assignments)
   */
  getShipItems: async (params?: GetShipItemsParams) => {
    const queryParams = new URLSearchParams();
    if (params) {
      Object.entries(params).forEach(([key, value]) => {
        if (value !== undefined && value !== null && value !== "") {
          queryParams.append(key, String(value));
        }
      });
    }
    const queryString = queryParams.toString();
    const endpoint = queryString
      ? `/transporter/ship-item/?${queryString}`
      : "/transporter/ship-item/";
    return request<PaginatedShipItemsResponse>(endpoint);
  },

  /**
   * Get ship details for transporter
   */
  getShip: async (id: number | string) => {
    return request<Ship>(`/ship/transporter/${id}?per_page=100`);
  },

  /**
   * Get specific ship item details
   */
  getShipItem: async (id: number | string) => {
    return request<ShipItem>(`/ship-item/${id}/`);
  },

  /**
   * Assign truck to ship item
   */
  assignTruck: async (
    shipItemId: number | string,
    data: AssignTruckRequest,
  ) => {
    return request<BaseResponse>(
      `/ship-item/${shipItemId}/assign_truck?truck_id=${data.truck_id}`,
      {
        method: "PATCH",
      },
    );
  },

  /**
   * Assign driver to ship item
   */
  assignDriver: async (
    shipItemId: number | string,
    data: AssignDriverRequest,
  ) => {
    return request<BaseResponse>(
      `/ship-item/${shipItemId}/assign_driver?driver_id=${data.driver_id}`,
      {
        method: "PATCH",
      },
    );
  },

  /**
   * Mark ship item as delivered (transporter only).
   * PATCH /api/v1/ship-item/{ship_item_id}/mark-as-delivered
   */
  markAsDelivered: async (shipItemId: number | string) => {
    return request<BaseResponse>(`/ship-item/${shipItemId}/mark-as-delivered`, {
      method: "PATCH",
    });
  },

  /**
   * @deprecated Use assignTruck and assignDriver instead
   * Assign driver and truck to ship item
   */
  assignResources: async (
    shipItemId: number | string,
    data: { driver_id?: number; truck_id?: number },
  ) => {
    return request<BaseResponse>(`/ship-item/${shipItemId}/assign`, {
      method: "PATCH",
      body: JSON.stringify(data),
    });
  },

  /**
   * Get ship documents
   */
  getDocuments: async (shipId: number | string) => {
    return request<ShipDocumentsResponse>(
      `/ship/transporter/${shipId}/documents`,
    );
  },

  /**
   * Get document download URL (or handle download)
   * Note: The API returns a binary stream. For simplicity in frontend, we might just open the URL.
   * But if we need to authenticate via headers, we use this.
   */
  downloadDocument: async (
    shipId: number | string,
    documentId: number | string,
  ) => {
    const API_URL = process.env.NEXT_PUBLIC_API_URL;
    return `${API_URL}/ship/${shipId}/documents/${documentId}/download`;
  },

  /**
   * Get list of payments for a ship
   * GET /api/v1/ship/transporter/{ship_id}/payment
   */
  getPayments: async (shipId: number | string) => {
    return request<PaymentResponse[]>(`/ship/transporter/${shipId}/payment`);
  },

  /**
   * Create Telebirr payment order
   * POST /api/v1/transporter/createOrder
   */
  createPaymentOrder: async (data: CreateOrderRequest) => {
    return request<CreateOrderResponse>(`/transporter/createOrder`, {
      method: "POST",
      body: JSON.stringify(data),
    });
  },

  /**
   * Get invoice PDF for a ship
   * GET /api/v1/transporter/ship/{ship_id}/invoice
   * Returns a PDF blob
   */
  getInvoice: async (shipId: number | string): Promise<Blob> => {
    const API_URL = process.env.NEXT_PUBLIC_API_URL;
    const url = `${API_URL}/transporter/ship/${shipId}/invoice`;
    console.log("📄 [Invoice API] Fetching invoice from:", url);
    console.log(
      "📄 [Invoice API] Auth headers present:",
      !!getAuthHeaders().Authorization,
    );

    const response = await authFetch(url, {
      method: "GET",
      credentials: "include",
      headers: {
        ...getAuthHeaders(),
        Accept: "application/pdf",
      },
    });

    console.log("📄 [Invoice API] Response status:", response.status);
    console.log("📄 [Invoice API] Response ok:", response.ok);
    console.log(
      "📄 [Invoice API] Content-Type:",
      response.headers.get("content-type"),
    );

    if (!response.ok) {
      console.error(
        "📄 [Invoice API] Request failed with status:",
        response.status,
      );
      // Try to parse error response as JSON
      const contentType = response.headers.get("content-type");
      if (contentType && contentType.includes("application/json")) {
        try {
          const errorData = (await response.json()) as Record<string, unknown>;
          console.error("📄 [Invoice API] Error response:", errorData);
          // Throw a structured error with the API error message
          const error = new Error(
            (errorData.error as string) ||
              (errorData.message as string) ||
              "Failed to fetch invoice",
          );
          (error as Error & { code?: string }).code = errorData.code as string;
          (error as Error & { status_code?: number }).status_code =
            (errorData.status_code as number) || response.status;
          throw error;
        } catch (parseError) {
          // If JSON parsing fails, throw the original error
          if (
            parseError instanceof Error &&
            parseError.message !== "Failed to fetch invoice"
          ) {
            throw parseError;
          }
        }
      }
      throw new Error(`Failed to fetch invoice: ${response.statusText}`);
    }

    const blob = await response.blob();
    console.log(
      "📄 [Invoice API] Got blob, size:",
      blob.size,
      "type:",
      blob.type,
    );
    return blob;
  },

  /**
   * Get invoice PDF as a viewable data URL (base64)
   * Fetches the PDF and converts to base64 for viewing in WebViews
   */
  getInvoiceForViewing: async (shipId: number | string): Promise<string> => {
    console.log(
      "📄 [Invoice API] getInvoiceForViewing called for ship:",
      shipId,
    );
    const blob = await shipApi.getInvoice(shipId);
    console.log("📄 [Invoice API] Converting blob to base64, size:", blob.size);

    // Convert blob to base64 data URL (works better in WebViews than blob URLs)
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onloadend = () => {
        const dataUrl = reader.result as string;
        console.log(
          "📄 [Invoice API] Created data URL, length:",
          dataUrl.length,
        );
        resolve(dataUrl);
      };
      reader.onerror = () => {
        console.error("📄 [Invoice API] FileReader error:", reader.error);
        reject(new Error("Failed to convert PDF to data URL"));
      };
      reader.readAsDataURL(blob);
    });
  },

  /**
   * Get documents for a specific ship item
   */
  getShipItemDocuments: async (
    shipItemId: number | string,
    params?: { container_id?: number },
  ) => {
    const queryParams = new URLSearchParams();
    if (params?.container_id) {
      queryParams.append("container_id", params.container_id.toString());
    }
    const queryString = queryParams.toString();
    const endpoint = queryString
      ? `/ship-item/${shipItemId}/documents/?${queryString}`
      : `/ship-item/${shipItemId}/documents/`;

    return request<ShipItemDocument[]>(endpoint);
  },

  /**
   * Upload a document for a ship item
   */
  uploadShipItemDocument: async (
    shipItemId: number | string,
    formData: FormData,
  ) => {
    const endpoint = `/ship-item/${shipItemId}/documents/`;

    // Log the endpoint and form data
    console.log("📤 POD Upload - Endpoint:", endpoint);
    console.log("📤 POD Upload - FormData contents:");
    for (const [key, value] of formData.entries()) {
      if (value instanceof File) {
        console.log(
          `  ${key}:`,
          value.name,
          `(${value.size} bytes, ${value.type})`,
        );
      } else {
        console.log(`  ${key}:`, value);
      }
    }

    // Use apiRequest which handles JWT authentication automatically
    return apiRequest<Record<string, unknown>>(endpoint, {
      method: "POST",
      body: formData,
    });
  },

  /**
   * Delete a ship item document
   */
  deleteShipItemDocument: async (
    shipItemId: number | string,
    documentId: number | string,
  ) => {
    return request<void>(`/ship-item/${shipItemId}/documents/${documentId}/`, {
      method: "DELETE",
    });
  },

  getShipItemDetail: async (shipId: number | string) => {
    return request<Ship>(`/ship/transporter/${shipId}?per_page=100`);
  },

  /**
   * Request manual payment confirmation
   * PATCH /api/v1/transporter/manual-confirmation-request
   * Content-Type: multipart/form-data
   */
  requestManualConfirmation: async (data: ManualConfirmationRequest) => {
    const formData = new FormData();
    formData.append("payment_id", data.payment_id.toString());
    formData.append("ship_id", data.ship_id.toString());
    if (data.reference_id) formData.append("reference_id", data.reference_id);
    if (data.reference_url)
      formData.append("reference_url", data.reference_url);
    if (data.date) formData.append("date", data.date);
    if (data.note) formData.append("note", data.note);
    if (data.reference_doc_file)
      formData.append("reference_doc_file", data.reference_doc_file);
    if (data.transaction_receipt)
      formData.append("transaction_receipt", data.transaction_receipt);
    if (data.amount !== undefined && Number.isFinite(data.amount))
      formData.append("amount", String(data.amount));
    if (data.bank) formData.append("bank", data.bank);
    if (data.account_suffix)
      formData.append("account_suffix", data.account_suffix);
    appendDeclaredFields(formData, data.declared_fields);

    return apiRequest<Record<string, unknown>>(
      `/transporter/manual-confirmation-request`,
      {
        method: "PATCH",
        body: formData,
      },
    );
  },

  /**
   * Get shipper info after payment
   */
  getShipperInfo: async (params: GetShipperInfoParams) => {
    const queryParams = new URLSearchParams();
    queryParams.append("ship_id", params.ship_id.toString());
    queryParams.append("payment_id", params.payment_id.toString());

    return request<ShipperInfoResponse>(
      `/transporter/shipper-info?${queryParams.toString()}`,
    );
  },

  /**
   * Get receipt PDF for a payment
   * GET /api/v1/payment/receipt/{payment_id}
   * Returns a PDF blob
   */
  getReceipt: async (paymentId: number | string): Promise<Blob> => {
    const API_URL = process.env.NEXT_PUBLIC_API_URL;
    const url = `${API_URL}/payment/receipt/${paymentId}`;
    console.log("📄 [Receipt API] Fetching receipt from:", url);

    const response = await authFetch(url, {
      method: "GET",
      credentials: "include",
      headers: {
        ...getAuthHeaders(),
        Accept: "application/pdf",
      },
    });

    if (!response.ok) {
      const contentType = response.headers.get("content-type");
      if (contentType && contentType.includes("application/json")) {
        try {
          const errorData = (await response.json()) as Record<string, unknown>;
          throw new Error(
            (errorData.error as string) ||
              (errorData.message as string) ||
              "Failed to fetch receipt",
          );
        } catch {
          /* ignore */
        }
      }
      throw new Error(`Failed to fetch receipt: ${response.statusText}`);
    }

    return response.blob();
  },

  /**
   * Track a ship for transporter
   * GET /api/v1/ship/transporter/track-for-transporter/{ship_id}
   */
  trackShipForTransporter: async (shipId: number | string) => {
    return request<TrackShipResponse>(
      `/ship/transporter/track-for-transporter/${shipId}`,
    );
  },
};
