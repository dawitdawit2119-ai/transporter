"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { apiFetch, toQuery, unwrap, type CudResponse, type Paginated } from "@/app/modules/home/server/api-fetch";

// Mirrors src/api/schemas/compliance.py + src/domain/enums/compliance.py

export const COMPLIANCE_ENTITY_TYPES = ["truck", "driver", "organization", "gps_device"] as const;
export type ComplianceEntityType = (typeof COMPLIANCE_ENTITY_TYPES)[number];

export const COMPLIANCE_ITEM_TYPES = [
  "libre",
  "insurance",
  "annual_inspection",
  "driver_license",
  "trade_licence",
  "gps_subscription",
  "other",
] as const;
export type ComplianceItemType = (typeof COMPLIANCE_ITEM_TYPES)[number];

/** Item types that make sense per entity (UI hint only; the backend accepts any combination). */
export const ITEM_TYPES_BY_ENTITY: Record<ComplianceEntityType, ComplianceItemType[]> = {
  truck: ["libre", "insurance", "annual_inspection", "other"],
  driver: ["driver_license", "other"],
  organization: ["trade_licence", "insurance", "other"],
  gps_device: ["gps_subscription", "other"],
};

export type ComplianceSource = "manual" | "document" | "gps_device";

export type ComplianceItem = {
  id: number;
  entity_type: ComplianceEntityType;
  entity_id: number;
  entity_label: string | null;
  organization_id: number;
  item_type: ComplianceItemType;
  title: string | null;
  reference_number: string | null;
  expires_at: string;
  days_left: number | null;
  document_id: number | null;
  source: ComplianceSource;
  notes: string | null;
  last_reminded_at: Record<string, string>;
  created_at: string;
  updated_at: string;
};

export type ComplianceCalendar = {
  status: boolean;
  message: string | null;
  as_of: string;
  window_days: number;
  overdue: ComplianceItem[];
  upcoming: ComplianceItem[];
};

export type ComplianceItemCreate = {
  entity_type: ComplianceEntityType;
  entity_id?: number | null;
  item_type: ComplianceItemType;
  expires_at: string;
  title?: string | null;
  reference_number?: string | null;
  notes?: string | null;
};

export type ComplianceItemUpdate = Partial<Omit<ComplianceItemCreate, "entity_type" | "entity_id">>;

export type ComplianceIssue = {
  item_id: number | null;
  item_type: string;
  entity_type: string;
  entity_id: number;
  reason: "expired" | "missing" | string;
  expires_at: string | null;
};

export type ComplianceCheck = { compliant: boolean; issues: ComplianceIssue[] };

export const complianceKeys = {
  all: ["compliance"] as const,
  calendar: (p: object) => ["compliance", "calendar", p] as const,
  items: (p: object) => ["compliance", "items", p] as const,
  check: (entity: "truck" | "driver", id: number) => ["compliance", "check", entity, id] as const,
};

export const complianceApi = {
  calendar: (p: { window_days: number; entity_type?: string; item_type?: string }) =>
    apiFetch<ComplianceCalendar>(`/compliance/calendar${toQuery(p)}`),
  items: (p: { page?: number; per_page?: number; entity_type?: string; entity_id?: number; item_type?: string; source?: string }) =>
    apiFetch<Paginated<ComplianceItem>>(`/compliance/items${toQuery(p)}`),
  create: async (payload: ComplianceItemCreate) =>
    unwrap(
      await apiFetch<CudResponse<ComplianceItem>>(`/compliance/items`, {
        method: "POST",
        body: JSON.stringify(payload),
      }),
    ),
  update: async (id: number, payload: ComplianceItemUpdate) =>
    unwrap(
      await apiFetch<CudResponse<ComplianceItem>>(`/compliance/items/${id}`, {
        method: "PATCH",
        body: JSON.stringify(payload),
      }),
    ),
  remove: (id: number) => apiFetch<unknown>(`/compliance/items/${id}`, { method: "DELETE" }),
  check: (entity: "truck" | "driver", id: number) =>
    apiFetch<ComplianceCheck>(`/compliance/${entity === "truck" ? "trucks" : "drivers"}/${id}/check`),
};

export function useComplianceCalendar(p: { window_days: number; entity_type?: string; item_type?: string }) {
  return useQuery({
    queryKey: complianceKeys.calendar(p),
    queryFn: () => complianceApi.calendar(p),
    placeholderData: (prev) => prev,
    staleTime: 30_000,
  });
}

export function useComplianceItems(
  p: { page?: number; per_page?: number; entity_type?: string; entity_id?: number; item_type?: string; source?: string },
  enabled = true,
) {
  return useQuery({
    queryKey: complianceKeys.items(p),
    queryFn: () => complianceApi.items(p),
    enabled,
    placeholderData: (prev) => prev,
  });
}

export function useComplianceCheck(entity: "truck" | "driver", id: number | undefined) {
  return useQuery({
    queryKey: complianceKeys.check(entity, id ?? 0),
    queryFn: () => complianceApi.check(entity, id!),
    enabled: !!id,
    staleTime: 60_000,
    retry: 1,
  });
}

function useInvalidate() {
  const qc = useQueryClient();
  return () => {
    qc.invalidateQueries({ queryKey: complianceKeys.all });
    qc.invalidateQueries({ queryKey: ["dashboard", "transporter"] });
  };
}

export function useCreateComplianceItem() {
  const invalidate = useInvalidate();
  return useMutation({ mutationFn: complianceApi.create, onSuccess: invalidate });
}

export function useUpdateComplianceItem() {
  const invalidate = useInvalidate();
  return useMutation({
    mutationFn: ({ id, payload }: { id: number; payload: ComplianceItemUpdate }) => complianceApi.update(id, payload),
    onSuccess: invalidate,
  });
}

export function useDeleteComplianceItem() {
  const invalidate = useInvalidate();
  return useMutation({ mutationFn: (id: number) => complianceApi.remove(id), onSuccess: invalidate });
}
