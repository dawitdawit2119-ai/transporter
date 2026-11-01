"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { apiFetch, toQuery, unwrap, type CudResponse, type Money, type Paginated } from "@/app/modules/home/server/api-fetch";

// Mirrors src/api/schemas/claims.py, src/domain/enums/claims.py and TruckAlertResponse (tracking.py)

export const INCIDENT_TYPES = ["breakdown", "accident", "theft", "damage", "delay", "customs", "other"] as const;
export type IncidentType = (typeof INCIDENT_TYPES)[number];
export const INCIDENT_SEVERITIES = ["low", "medium", "high", "critical"] as const;
export type IncidentSeverity = (typeof INCIDENT_SEVERITIES)[number];
export const INCIDENT_STATUSES = ["open", "investigating", "resolved", "closed"] as const;
export type IncidentStatus = (typeof INCIDENT_STATUSES)[number];
export const CLAIM_STATUSES = ["submitted", "under_review", "approved", "rejected", "settled"] as const;
export type ClaimStatus = "draft" | (typeof CLAIM_STATUSES)[number];

/** Accepted upload types (backend: pdf, jpg, png, tiff). */
export const INCIDENT_ATTACHMENT_ACCEPT = ".pdf,.jpg,.jpeg,.png,.tif,.tiff,image/jpeg,image/png,image/tiff,application/pdf";
export const MAX_ATTACHMENTS_PER_INCIDENT = 20;

export type Incident = {
  id: number;
  ship_id: number;
  ship_item_id: number | null;
  container_id: number | null;
  truck_id: number | null;
  driver_id: number | null;
  shipper_organization_id: number;
  transporter_organization_id: number | null;
  truck_alert_id: number | null;
  type: IncidentType;
  severity: IncidentSeverity;
  status: IncidentStatus;
  title: string | null;
  description: string | null;
  occurred_at: string;
  latitude: number | null;
  longitude: number | null;
  location_description: string | null;
  reported_by_user_id: number;
  reported_by_organization_id: number | null;
  reported_by_role: string;
  resolution_note: string | null;
  resolved_at: string | null;
  closed_at: string | null;
  created_at: string;
  updated_at: string;
  attachment_count: number;
};

export type IncidentCreate = {
  ship_id: number;
  ship_item_id: number;
  container_id?: number | null;
  type: IncidentType;
  severity: IncidentSeverity;
  title?: string | null;
  description?: string | null;
  occurred_at?: string | null;
  latitude?: number | null;
  longitude?: number | null;
  location_description?: string | null;
};

export type IncidentUpdate = Partial<Omit<IncidentCreate, "ship_id" | "ship_item_id" | "container_id" | "type">> & {
  status?: IncidentStatus;
  resolution_note?: string | null;
};

export type IncidentFromAlert = { type?: IncidentType; severity?: IncidentSeverity; description?: string | null };

export type IncidentAttachment = {
  id: number;
  incident_id: number;
  file_path: string;
  file_ext: string;
  file_name: string | null;
  content_type: string | null;
  description: string | null;
  uploaded_by_user_id: number;
  uploaded_by_organization_id: number | null;
  created_at: string;
  presigned_url: string | null;
};

export type Claim = {
  id: number;
  claim_number: string;
  incident_id: number;
  ship_id: number;
  ship_item_id: number | null;
  claimant_organization_id: number;
  against_party: "transporter" | "insurer" | "platform";
  against_organization_id: number | null;
  claim_type: "cargo_damage" | "cargo_loss" | "delay" | "other";
  description: string | null;
  claimed_amount: Money;
  currency: string;
  approved_amount: Money | null;
  status: ClaimStatus;
  submitted_at: string | null;
  review_started_at: string | null;
  decision_note: string | null;
  decided_at: string | null;
  settled_at: string | null;
  settlement_reference: string | null;
  payable_id: number | null;
  payable_hold_applied: boolean;
  deduction_amount: Money | null;
  deduction_applied_at: string | null;
  created_at: string;
  updated_at: string;
};

export type TruckAlert = {
  id: number;
  truck_id: number | null;
  ship_item_id: number | null;
  ship_id: number | null;
  transporter_id: number | null;
  driver_id: number | null;
  type: "route_deviation" | "unusual_stop" | "night_stop" | "late" | "gps_offline";
  severity: IncidentSeverity;
  started_at: string;
  resolved_at: string | null;
  latitude: number | null;
  longitude: number | null;
  details: Record<string, unknown> | null;
  acknowledged_by: number | null;
  acknowledged_at: string | null;
  acknowledgement_note: string | null;
};

export type IncidentFilters = { page?: number; per_page?: number; status?: string; type?: string; severity?: string; ship_id?: number; ship_item_id?: number };
export type ClaimFilters = { page?: number; per_page?: number; status?: string; ship_id?: number; incident_id?: number };
export type AlertFilters = { page?: number; per_page?: number; open_only?: boolean; truck_id?: number; ship_item_id?: number };

export const claimsKeys = {
  all: ["claims-module"] as const,
  incidents: (f: IncidentFilters) => ["claims-module", "incidents", f] as const,
  incident: (id: number) => ["claims-module", "incident", id] as const,
  attachments: (id: number) => ["claims-module", "incident", id, "attachments"] as const,
  claims: (f: ClaimFilters) => ["claims-module", "claims", f] as const,
  claim: (id: number) => ["claims-module", "claim", id] as const,
  alerts: (f: AlertFilters) => ["claims-module", "alerts", f] as const,
};

export const claimsApi = {
  listIncidents: (f: IncidentFilters) => apiFetch<Paginated<Incident>>(`/incidents${toQuery(f)}`),
  getIncident: (id: number) => apiFetch<Incident>(`/incidents/${id}`),
  reportIncident: async (payload: IncidentCreate) =>
    unwrap(await apiFetch<CudResponse<Incident>>(`/incidents`, { method: "POST", body: JSON.stringify(payload) })),
  updateIncident: async (id: number, payload: IncidentUpdate) =>
    unwrap(await apiFetch<CudResponse<Incident>>(`/incidents/${id}`, { method: "PATCH", body: JSON.stringify(payload) })),
  fromAlert: async (alertId: number, payload: IncidentFromAlert = {}) => {
    const res = await apiFetch<CudResponse<Incident>>(`/incidents/from-alert/${alertId}`, {
      method: "POST",
      body: JSON.stringify(payload),
    });
    return { incident: unwrap(res), message: res.success_message ?? null };
  },
  listAttachments: async (id: number) =>
    (await apiFetch<{ items: IncidentAttachment[] }>(`/incidents/${id}/attachments`)).items ?? [],
  uploadAttachment: async (id: number, file: File, description?: string) => {
    const fd = new FormData();
    fd.append("file", file);
    if (description) fd.append("description", description);
    return unwrap(await apiFetch<CudResponse<IncidentAttachment>>(`/incidents/${id}/attachments`, { method: "POST", body: fd }));
  },
  deleteAttachment: (id: number, attachmentId: number) =>
    apiFetch<unknown>(`/incidents/${id}/attachments/${attachmentId}`, { method: "DELETE" }),
  listClaims: (f: ClaimFilters) => apiFetch<Paginated<Claim>>(`/claims${toQuery(f)}`),
  getClaim: (id: number) => apiFetch<Claim>(`/claims/${id}`),
  listAlerts: (f: AlertFilters) => apiFetch<Paginated<TruckAlert>>(`/tracking/transporter/alerts${toQuery(f)}`),
};

export function useIncidents(f: IncidentFilters) {
  return useQuery({ queryKey: claimsKeys.incidents(f), queryFn: () => claimsApi.listIncidents(f), placeholderData: (p) => p });
}
export function useIncident(id: number | undefined) {
  return useQuery({ queryKey: claimsKeys.incident(id ?? 0), queryFn: () => claimsApi.getIncident(id!), enabled: !!id });
}
export function useIncidentAttachments(id: number) {
  return useQuery({ queryKey: claimsKeys.attachments(id), queryFn: () => claimsApi.listAttachments(id), enabled: !!id });
}
export function useClaims(f: ClaimFilters) {
  return useQuery({ queryKey: claimsKeys.claims(f), queryFn: () => claimsApi.listClaims(f), placeholderData: (p) => p });
}
export function useClaim(id: number | undefined) {
  return useQuery({ queryKey: claimsKeys.claim(id ?? 0), queryFn: () => claimsApi.getClaim(id!), enabled: !!id });
}
export function useTruckAlerts(f: AlertFilters, enabled = true) {
  return useQuery({ queryKey: claimsKeys.alerts(f), queryFn: () => claimsApi.listAlerts(f), enabled, placeholderData: (p) => p });
}

function useInvalidateAll() {
  const qc = useQueryClient();
  return () => qc.invalidateQueries({ queryKey: claimsKeys.all });
}

export function useReportIncident() {
  const inv = useInvalidateAll();
  return useMutation({ mutationFn: claimsApi.reportIncident, onSuccess: inv });
}
export function useUpdateIncident(id: number) {
  const inv = useInvalidateAll();
  return useMutation({ mutationFn: (p: IncidentUpdate) => claimsApi.updateIncident(id, p), onSuccess: inv });
}
export function useIncidentFromAlert() {
  const inv = useInvalidateAll();
  return useMutation({
    mutationFn: ({ alertId, payload }: { alertId: number; payload?: IncidentFromAlert }) => claimsApi.fromAlert(alertId, payload),
    onSuccess: inv,
  });
}
export function useUploadIncidentAttachment(id: number) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ file, description }: { file: File; description?: string }) => claimsApi.uploadAttachment(id, file, description),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: claimsKeys.attachments(id) });
      qc.invalidateQueries({ queryKey: claimsKeys.incident(id) });
    },
  });
}
export function useDeleteIncidentAttachment(id: number) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (attachmentId: number) => claimsApi.deleteAttachment(id, attachmentId),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: claimsKeys.attachments(id) });
      qc.invalidateQueries({ queryKey: claimsKeys.incident(id) });
    },
  });
}

/** My ship items that can carry an incident (from /ship/transporter/), for the report form picker. */
type ShipRow = {
  id: number;
  tracking_number?: string | null;
  origin?: string | null;
  destination?: string | null;
  ship_items?: { id: number; status: string; transporter_id?: number | null; container_id?: number | null }[];
};
export type ShipItemOption = { ship_id: number; ship_item_id: number; label: string; status: string };

export function useMyShipItemOptions(enabled = true) {
  return useQuery({
    queryKey: ["claims-module", "ship-item-options"],
    enabled,
    staleTime: 60_000,
    queryFn: async (): Promise<ShipItemOption[]> => {
      const res = await apiFetch<Paginated<ShipRow>>(`/ship/transporter/?page=1&per_page=50`);
      const out: ShipItemOption[] = [];
      for (const s of res.items ?? []) {
        for (const it of s.ship_items ?? []) {
          out.push({
            ship_id: s.id,
            ship_item_id: it.id,
            status: it.status,
            label: `${s.tracking_number || `#${s.id}`} · ${it.id}${s.origin && s.destination ? ` · ${s.origin} → ${s.destination}` : ""}`,
          });
        }
      }
      return out;
    },
  });
}
