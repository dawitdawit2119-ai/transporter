import { request } from "@/lib/api-client";
import type { CudResponse } from "@/app/modules/shipments/server/types/trip.types";
import type {
  AcceptOfferResult,
  BackhaulResponse,
  LoadOffer,
  LoadOfferList,
  LoadOffersParams,
} from "../types/offer.types";

export const offersApi = {
  /** GET /matching/offers?status=offered&status=accepted&page=&per_page= */
  list: (params: LoadOffersParams = {}) => {
    const qs = new URLSearchParams();
    (params.status ?? []).forEach((s) => qs.append("status", s));
    if (params.page) qs.append("page", String(params.page));
    if (params.per_page) qs.append("per_page", String(params.per_page));
    const q = qs.toString();
    return request<LoadOfferList>(`/matching/offers${q ? `?${q}` : ""}`);
  },

  /** GET /matching/offers/{id} */
  get: (offerId: number | string) => request<LoadOffer>(`/matching/offers/${offerId}`),

  /** POST /matching/offers/{id}/accept — 409 when someone else was first / expired */
  accept: (offerId: number) =>
    request<CudResponse<AcceptOfferResult>>(`/matching/offers/${offerId}/accept`, {
      method: "POST",
    }),

  /** POST /matching/offers/{id}/decline  body { reason? } */
  decline: (offerId: number, reason?: string) =>
    request<CudResponse<null>>(`/matching/offers/${offerId}/decline`, {
      method: "POST",
      body: JSON.stringify({ reason: reason?.trim() ? reason.trim() : null }),
    }),

  /** GET /matching/backhaul — open loads near where my trucks finish */
  backhaul: () => request<BackhaulResponse>(`/matching/backhaul`),
};
