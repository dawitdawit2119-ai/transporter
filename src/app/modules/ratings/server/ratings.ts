"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { apiFetch, toQuery, unwrap, type CudResponse, type Paginated } from "@/app/modules/home/server/api-fetch";

// Mirrors Rating* / PendingRatingItem / OrganizationRatingSummary in src/api/schemas/engagement.py

/** Tags that describe a shipper (subset of ALLOWED_TAGS in src/services/ratings.py). */
export const SHIPPER_TAGS = [
  "cargo_ready",
  "documents_ready",
  "clear_instructions",
  "fast_payment",
  "communication",
  "loading_delay",
  "poor_communication",
] as const;

export const NEGATIVE_TAGS = new Set(["loading_delay", "poor_communication", "late", "damage"]);

export type Rating = {
  id: number;
  ship_id: number;
  ship_item_id: number;
  rater_organization_id: number;
  ratee_organization_id: number;
  rater_role: "shipper" | "transporter";
  stars: number;
  tags: string[];
  comment: string | null;
  created_at: string;
};

export type PendingRating = {
  ship_id: number;
  ship_item_id: number;
  tracking_number: string;
  ratee_organization_id: number;
  ratee_name: string | null;
};

export type RatingCreate = { ship_item_id: number; stars: number; tags: string[]; comment?: string | null };

export type OrganizationRatingSummary = {
  organization_id: number;
  name: string | null;
  organization_type: string | null;
  average: number | null;
  count: number;
  star_counts: Record<string, number>;
  tag_counts: Record<string, number>;
  verification: {
    verified: boolean;
    organization_type: string | null;
    required: string[];
    missing: string[];
    expires_at: string | null;
  };
};

type Me = { id: number; organization_id: number | null };

export const ratingKeys = {
  all: ["ratings"] as const,
  pending: ["ratings", "pending"] as const,
  list: (kind: "given" | "received", page: number) => ["ratings", kind, page] as const,
  summary: (orgId: number) => ["ratings", "summary", orgId] as const,
};

export const ratingsApi = {
  pending: async () => unwrap(await apiFetch<CudResponse<PendingRating[]>>(`/ratings/pending`)),
  list: (kind: "given" | "received", page: number) =>
    apiFetch<Paginated<Rating>>(`/ratings/${kind}${toQuery({ page, per_page: 20 })}`),
  create: async (payload: RatingCreate) =>
    unwrap(await apiFetch<CudResponse<Rating>>(`/ratings`, { method: "POST", body: JSON.stringify(payload) })),
  summary: async (orgId: number) =>
    unwrap(await apiFetch<CudResponse<OrganizationRatingSummary>>(`/ratings/organizations/${orgId}/summary`)),
};

export function usePendingRatings() {
  return useQuery({ queryKey: ratingKeys.pending, queryFn: ratingsApi.pending, staleTime: 60_000 });
}

export function useRatingsList(kind: "given" | "received", page: number) {
  return useQuery({
    queryKey: ratingKeys.list(kind, page),
    queryFn: () => ratingsApi.list(kind, page),
    placeholderData: (prev) => prev,
  });
}

export function useCreateRating() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ratingsApi.create,
    onSuccess: () => qc.invalidateQueries({ queryKey: ratingKeys.all }),
  });
}

/** My organization id from /auth/me (not stored in the auth context). */
export function useMyOrganizationId() {
  return useQuery({
    queryKey: ["auth", "me", "organization_id"],
    queryFn: async () => (await apiFetch<Me>(`/auth/me`)).organization_id,
    staleTime: 10 * 60_000,
  });
}

export function useOrganizationRatingSummary(orgId: number | null | undefined) {
  return useQuery({
    queryKey: ratingKeys.summary(orgId ?? 0),
    queryFn: () => ratingsApi.summary(orgId!),
    enabled: !!orgId,
    staleTime: 5 * 60_000,
  });
}
