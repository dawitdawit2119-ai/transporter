/**
 * Load offers (auto-matching, first accept wins) and backhaul suggestions.
 * Mirrors platform-backend src/api/schemas/pricing.py + src/api/endpoints/matching.py.
 */

export const LOAD_OFFER_STATUSES = ["offered", "accepted", "declined", "expired", "cancelled"] as const;
export type LoadOfferStatus = (typeof LOAD_OFFER_STATUSES)[number];

export type LoadOfferPriceSource = "quote" | "contract";

export interface OfferContainer {
  id: number;
  container_number: string;
  container_size: string; // "twenty_feet" | "forty_feet"
  gross_weight: number;
  is_returning: boolean;
}

export interface LoadOffer {
  id: number;
  ship_id: number;
  transporter_id: number;
  group_key: string;
  round: number;
  rank: number;
  offered_price: string | number; // Decimal
  returning_price?: string | number | null;
  total_price?: string | number | null;
  currency: string;
  price_source: LoadOfferPriceSource;
  status: LoadOfferStatus;
  expires_at: string;
  responded_at?: string | null;
  ship_item_id?: number | null;
  containers: OfferContainer[];
  // ship summary (no shipper identity)
  origin?: string | null;
  destination?: string | null;
  pickup_date?: string | null;
  delivery_date?: string | null;
  created_at: string;
}

export interface LoadOfferList {
  status: boolean;
  message?: string | null;
  items: LoadOffer[];
  total: number;
  page: number;
  per_page: number;
  pages: number;
}

export interface LoadOffersParams {
  status?: LoadOfferStatus[];
  page?: number;
  per_page?: number;
}

export interface AcceptOfferResult {
  offer_id: number;
  ship_id: number;
  ship_item_id: number;
  computed_price: string | number;
  returning_price?: string | number | null;
  all_containers_covered: boolean;
}

/** Error codes the accept / decline endpoints return (mostly 409). */
export const OFFER_ERROR_CODES = [
  "OFFER_EXPIRED",
  "OFFER_NOT_OPEN",
  "CONTAINERS_ALREADY_ASSIGNED",
  "SHIP_NOT_OPEN",
  "OFFER_NOT_FOUND",
] as const;

// ---------------------------------------------------------------- backhaul

export interface TruckPosition {
  location: string;
  trucks: number;
  free_from: string;
}

export interface BackhaulMatch {
  ship_id: number;
  origin: string;
  destination: string;
  pickup_date: string;
  delivery_date: string;
  status: string;
  container_count: number;
  twenty_feet_count: number;
  forty_feet_count: number;
  total_weight_kg: number;
  has_returning_containers: boolean;
  truck_position: string;
  trucks_available: number;
  truck_free_from: string;
  open_offer_id?: number | null;
  score: number;
  /** plain-language explanation from the backend (English) */
  reasons: string[];
}

export interface BackhaulResponse {
  positions: TruckPosition[];
  matches: BackhaulMatch[];
}
