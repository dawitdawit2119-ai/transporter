import { request } from "@/lib/api-client";
import { fetchAuthorizedBlob } from "@/app/modules/shipments/server/lib/blob";
import type { CudResponse } from "@/app/modules/shipments/server/types/trip.types";

/** POD photos / PDFs drivers sent to the Telegram bot (platform-backend notifications.py). */
export type TelegramUploadStatus = "pending" | "confirmed" | "rejected";

export interface TelegramUpload {
  id: number;
  organization_id: number;
  ship_id: number;
  ship_item_id: number;
  file_kind: string; // "photo" | "document"
  mime_type?: string | null;
  caption?: string | null;
  from_user_id?: number | null;
  from_driver_id?: number | null;
  status: TelegramUploadStatus;
  reviewed_by_user_id?: number | null;
  reviewed_at?: string | null;
  review_note?: string | null;
  document_type?: string | null;
  container_id?: number | null;
  ship_item_document_id?: number | null;
  created_at: string;
}

export interface TelegramUploadList {
  status: boolean;
  message?: string | null;
  items: TelegramUpload[];
  total: number;
  page: number;
  per_page: number;
  pages: number;
}

export interface TelegramUploadsParams {
  page?: number;
  per_page?: number;
  status?: TelegramUploadStatus;
  ship_item_id?: number;
}

export interface TelegramUploadReview {
  status: "confirmed" | "rejected";
  note?: string | null;
  /** confirm only: what the file becomes (default: caption kind, else proof of delivery) */
  document_type?: string | null;
  /** confirm only: container for a container-level document (interchange) */
  container_id?: number | null;
}

function toQuery(params: TelegramUploadsParams): string {
  const qs = new URLSearchParams();
  Object.entries(params).forEach(([k, v]) => {
    if (v !== undefined && v !== null && v !== "") qs.append(k, String(v));
  });
  const s = qs.toString();
  return s ? `?${s}` : "";
}

export const telegramUploadsApi = {
  /** GET /notifications/telegram-uploads */
  list: (params: TelegramUploadsParams = {}) =>
    request<TelegramUploadList>(`/notifications/telegram-uploads${toQuery(params)}`),

  /** PATCH /notifications/telegram-uploads/{id} — confirm (creates the document) or reject */
  review: (id: number, body: TelegramUploadReview) =>
    request<CudResponse<TelegramUpload>>(`/notifications/telegram-uploads/${id}`, {
      method: "PATCH",
      body: JSON.stringify(body),
    }),

  /** GET /notifications/telegram-uploads/{id}/file — proxied file (image or PDF) */
  file: (id: number) => fetchAuthorizedBlob(`/notifications/telegram-uploads/${id}/file`),
};
