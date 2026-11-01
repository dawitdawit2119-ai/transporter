import { request } from "@/lib/api-client";
import type { ShipItem } from "@/types/ship";
import type {
  CudResponse,
  CustomsDeclarationList,
  PagedItems,
  ShipItemEta,
  ShipMilestone,
  TruckAlert,
  TruckAlertsParams,
  VaultList,
} from "../types/trip.types";
import { fetchAuthorizedBlob } from "../lib/blob";

function toQuery(params: object = {}): string {
  const qs = new URLSearchParams();
  Object.entries(params).forEach(([key, value]) => {
    if (value === undefined || value === null || value === "") return;
    qs.append(key, String(value));
  });
  const s = qs.toString();
  return s ? `?${s}` : "";
}

export const tripApi = {
  /** PATCH /ship-item/{id}/mark-as-picked-up — status started + truck + driver required. */
  markPickedUp: (shipItemId: number | string) =>
    request<CudResponse<ShipItem>>(`/ship-item/${shipItemId}/mark-as-picked-up`, {
      method: "PATCH",
    }),

  // ------------------------------------------------------------ tracking (transporter)

  /** GET /tracking/transporter/ships/{id}/milestones — only my items of the ship. */
  getMilestones: (shipId: number | string) =>
    request<CudResponse<ShipMilestone[]>>(`/tracking/transporter/ships/${shipId}/milestones`),

  /** GET /tracking/transporter/ships/{id}/eta */
  getEta: (shipId: number | string) =>
    request<CudResponse<ShipItemEta[]>>(`/tracking/transporter/ships/${shipId}/eta`),

  /** GET /tracking/transporter/alerts */
  getAlerts: (params: TruckAlertsParams = {}) =>
    request<PagedItems<TruckAlert>>(`/tracking/transporter/alerts${toQuery(params)}`),

  /** PATCH /tracking/transporter/alerts/{id}/acknowledge  body { note? } */
  acknowledgeAlert: (alertId: number, note?: string) =>
    request<CudResponse<TruckAlert>>(`/tracking/transporter/alerts/${alertId}/acknowledge`, {
      method: "PATCH",
      body: JSON.stringify({ note: note?.trim() ? note.trim() : null }),
    }),

  // ------------------------------------------------------------ customs (read only)

  /** GET /customs/ships/{id}/declarations — allowed when I have an accepted item on the ship. */
  getCustomsDeclarations: (shipId: number | string) =>
    request<CustomsDeclarationList>(`/customs/ships/${shipId}/declarations`),

  // ------------------------------------------------------------ document vault

  /** GET /document-vault/ships/{id} — transporter: only the documents of my own items. */
  getVault: (shipId: number | string) => request<VaultList>(`/document-vault/ships/${shipId}`),

  /** GET /document-vault/ships/{id}/download — streamed ZIP. */
  downloadVaultZip: (shipId: number | string) =>
    fetchAuthorizedBlob(`/document-vault/ships/${shipId}/download`),
};
