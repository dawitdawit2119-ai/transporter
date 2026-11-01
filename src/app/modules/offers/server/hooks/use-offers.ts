"use client";

import { useEffect, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { shipKeys } from "@/hooks/use-ships";
import { unwrap } from "@/app/modules/shipments/server/lib/action-error";
import { offersApi } from "../api/offers.api";
import type { LoadOffersParams } from "../types/offer.types";

export const offerKeys = {
  all: ["load-offers"] as const,
  lists: () => [...offerKeys.all, "list"] as const,
  list: (params: LoadOffersParams) => [...offerKeys.lists(), params] as const,
  detail: (id: number | string) => [...offerKeys.all, "detail", String(id)] as const,
  openCount: () => [...offerKeys.all, "open-count"] as const,
  backhaul: () => [...offerKeys.all, "backhaul"] as const,
};

export function useLoadOffers(params: LoadOffersParams = {}) {
  return useQuery({
    queryKey: offerKeys.list(params),
    queryFn: async () => unwrap(await offersApi.list(params), "Failed to load offers"),
    // offers expire within minutes and others may accept first: keep the list fresh
    refetchInterval: 30_000,
    refetchOnWindowFocus: true,
  });
}

export function useLoadOffer(offerId: number | string | null | undefined) {
  return useQuery({
    queryKey: offerKeys.detail(offerId ?? ""),
    queryFn: async () => unwrap(await offersApi.get(offerId as number), "Failed to load offer"),
    enabled: !!offerId,
  });
}

/**
 * Number of open offers (status "offered") — for the sidebar badge.
 * Usage: `const { count } = useOpenOffersCount();`
 */
export function useOpenOffersCount() {
  const query = useQuery({
    queryKey: offerKeys.openCount(),
    queryFn: async () =>
      unwrap(await offersApi.list({ status: ["offered"], per_page: 100 }), "Failed to load offers"),
    refetchInterval: 60_000,
    refetchOnWindowFocus: true,
    retry: false,
  });
  // drop offers whose deadline already passed but the expiry job hasn't run yet
  const now = Date.now();
  const count =
    query.data?.items?.filter((o) => new Date(o.expires_at).getTime() > now).length ??
    query.data?.total ??
    0;
  return { count, isLoading: query.isLoading, isError: query.isError };
}

function useInvalidateOffers() {
  const queryClient = useQueryClient();
  return () => {
    queryClient.invalidateQueries({ queryKey: offerKeys.all });
  };
}

export function useAcceptOffer() {
  const queryClient = useQueryClient();
  const invalidate = useInvalidateOffers();
  return useMutation({
    mutationFn: async (offerId: number) =>
      unwrap(await offersApi.accept(offerId), "Failed to accept offer"),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: shipKeys.lists() });
    },
    // success or a 409 race: either way the list changed
    onSettled: invalidate,
  });
}

export function useDeclineOffer() {
  const invalidate = useInvalidateOffers();
  return useMutation({
    mutationFn: async ({ offerId, reason }: { offerId: number; reason?: string }) =>
      unwrap(await offersApi.decline(offerId, reason), "Failed to decline offer"),
    onSettled: invalidate,
  });
}

export function useBackhaulLoads() {
  return useQuery({
    queryKey: offerKeys.backhaul(),
    queryFn: async () => unwrap(await offersApi.backhaul(), "Failed to load return loads"),
    refetchInterval: 5 * 60_000,
  });
}

/** Current time, ticking every `intervalMs` (for countdowns). */
export function useNow(intervalMs = 1000) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), intervalMs);
    return () => clearInterval(id);
  }, [intervalMs]);
  return now;
}
