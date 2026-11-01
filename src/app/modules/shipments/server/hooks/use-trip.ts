"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { shipApi } from "@/lib/api/ships";
import { shipKeys } from "@/hooks/use-ships";
import type { ShipItemDocument, ShipItemDocumentTypeEnum } from "@/types/ship";
import { tripApi } from "../api/trip.api";
import { TripActionError, errorStatus, unwrap } from "../lib/action-error";
import { saveBlob } from "../lib/blob";
import type { TruckAlertsParams } from "../types/trip.types";

export const tripKeys = {
  all: ["trips"] as const,
  milestones: (shipId: number | string) => [...tripKeys.all, "milestones", String(shipId)] as const,
  eta: (shipId: number | string) => [...tripKeys.all, "eta", String(shipId)] as const,
  alerts: () => [...tripKeys.all, "alerts"] as const,
  alertList: (params: TruckAlertsParams) => [...tripKeys.alerts(), params] as const,
  itemDocuments: (shipItemId: number | string) =>
    [...tripKeys.all, "item-documents", String(shipItemId)] as const,
  customs: (shipId: number | string) => [...tripKeys.all, "customs", String(shipId)] as const,
  vault: (shipId: number | string) => [...tripKeys.all, "vault", String(shipId)] as const,
};

/** 403/404 on read-only extras means "not available for this ship" rather than a hard error. */
function noRetryOnClientError(failureCount: number, error: unknown) {
  const status = errorStatus(error);
  if (status && status >= 400 && status < 500) return false;
  return failureCount < 2;
}

function invalidateShip(queryClient: ReturnType<typeof useQueryClient>, shipId: number | string) {
  queryClient.invalidateQueries({ queryKey: shipKeys.detail(shipId) });
  queryClient.invalidateQueries({ queryKey: shipKeys.lists() });
  queryClient.invalidateQueries({ queryKey: shipKeys.items.all() });
  queryClient.invalidateQueries({ queryKey: tripKeys.milestones(shipId) });
  queryClient.invalidateQueries({ queryKey: tripKeys.eta(shipId) });
}

// ---------------------------------------------------------------- trip actions

/** PATCH /ship-item/{id}/mark-as-picked-up */
export function useMarkPickedUp(shipId: number | string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (shipItemId: number | string) =>
      unwrap(await tripApi.markPickedUp(shipItemId), "Failed to mark as picked up"),
    onSuccess: () => invalidateShip(queryClient, shipId),
  });
}

/** Documents of one ship item (GET /ship-item/{id}/documents/). */
export function useShipItemDocuments(shipItemId: number | string, enabled = true) {
  return useQuery({
    queryKey: tripKeys.itemDocuments(shipItemId),
    queryFn: async () => {
      const docs = unwrap(
        await shipApi.getShipItemDocuments(shipItemId),
        "Failed to load documents",
      );
      return (Array.isArray(docs) ? docs : []).filter((d) => !d.deleted) as ShipItemDocument[];
    },
    enabled: enabled && !!shipItemId,
    retry: noRetryOnClientError,
  });
}

export interface UploadDeliveryDocumentInput {
  shipItemId: number | string;
  documentType: ShipItemDocumentTypeEnum | string;
  file: File;
  /** container level document (interchange for a returning container); omit for item level */
  containerId?: number | null;
}

/** POST /ship-item/{id}/documents/ (multipart: document_type, file, container_id?) */
export function useUploadDeliveryDocument(shipId: number | string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ shipItemId, documentType, file, containerId }: UploadDeliveryDocumentInput) => {
      const formData = new FormData();
      formData.append("document_type", String(documentType));
      formData.append("file", file);
      if (containerId != null) formData.append("container_id", String(containerId));
      try {
        return await shipApi.uploadShipItemDocument(shipItemId, formData);
      } catch (err) {
        // apiRequest throws ApiError {status, code}; normalise for the UI
        const e = err as { message?: string; status?: number; code?: string };
        throw new TripActionError(e.message || "Upload failed", e.status ?? 0, e.code);
      }
    },
    onSuccess: (_data, variables) => {
      queryClient.invalidateQueries({ queryKey: tripKeys.itemDocuments(variables.shipItemId) });
      queryClient.invalidateQueries({ queryKey: tripKeys.vault(shipId) });
    },
  });
}

// ---------------------------------------------------------------- tracking

export function useShipMilestones(
  shipId: number | string,
  { enabled = true, live = false }: { enabled?: boolean; live?: boolean } = {},
) {
  return useQuery({
    queryKey: tripKeys.milestones(shipId),
    queryFn: async () => {
      const data = unwrap(await tripApi.getMilestones(shipId), "Failed to load milestones");
      return data?.result ?? [];
    },
    enabled: enabled && !!shipId,
    refetchInterval: live ? 60_000 : false,
    retry: noRetryOnClientError,
  });
}

export function useShipEta(
  shipId: number | string,
  { enabled = true, live = false }: { enabled?: boolean; live?: boolean } = {},
) {
  return useQuery({
    queryKey: tripKeys.eta(shipId),
    queryFn: async () => {
      const data = unwrap(await tripApi.getEta(shipId), "Failed to load ETA");
      return data?.result ?? [];
    },
    enabled: enabled && !!shipId,
    refetchInterval: live ? 120_000 : false,
    retry: noRetryOnClientError,
  });
}

export function useTruckAlerts(
  params: TruckAlertsParams = {},
  { enabled = true, refetchInterval = 60_000 }: { enabled?: boolean; refetchInterval?: number | false } = {},
) {
  return useQuery({
    queryKey: tripKeys.alertList(params),
    queryFn: async () => unwrap(await tripApi.getAlerts(params), "Failed to load alerts"),
    enabled,
    refetchInterval,
    retry: noRetryOnClientError,
  });
}

export function useAcknowledgeAlert() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ alertId, note }: { alertId: number; note?: string }) =>
      unwrap(await tripApi.acknowledgeAlert(alertId, note), "Failed to acknowledge alert"),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: tripKeys.alerts() }),
  });
}

/** Number of open (unresolved, unacknowledged) alerts — handy for a nav badge. */
export function useOpenAlertsCount() {
  const query = useTruckAlerts(
    { open_only: true, acknowledged: false, per_page: 1 },
    { refetchInterval: 120_000 },
  );
  return { count: query.data?.total ?? 0, isLoading: query.isLoading };
}

// ---------------------------------------------------------------- customs & documents

export function useShipCustomsDeclarations(shipId: number | string, enabled = true) {
  return useQuery({
    queryKey: tripKeys.customs(shipId),
    queryFn: async () => {
      const data = unwrap(await tripApi.getCustomsDeclarations(shipId), "Failed to load customs");
      return data?.items ?? [];
    },
    enabled: enabled && !!shipId,
    retry: noRetryOnClientError,
  });
}

export function useShipVault(shipId: number | string, enabled = true) {
  return useQuery({
    queryKey: tripKeys.vault(shipId),
    queryFn: async () => unwrap(await tripApi.getVault(shipId), "Failed to load documents"),
    enabled: enabled && !!shipId,
    retry: noRetryOnClientError,
  });
}

export function useDownloadShipVault() {
  return useMutation({
    mutationFn: async ({ shipId, fileName }: { shipId: number | string; fileName?: string }) => {
      const blob = await tripApi.downloadVaultZip(shipId);
      await saveBlob(blob, fileName || `ship_${shipId}_documents.zip`, "application/zip");
    },
  });
}
