"use client";

import { useQuery } from "@tanstack/react-query";
import { apiFetch, type Paginated } from "@/app/modules/home/server/api-fetch";
import type { ComplianceEntityType } from "./compliance";

export type EntityOption = { id: number; label: string };

type TruckRow = { id: number; plate_number?: string | null; make?: string | null; model?: string | null };
type DriverRow = { id: number; first_name?: string | null; last_name?: string | null; phone_number?: string | null };
type GpsRow = { id: number; device_name?: string | null; imei_number?: string | null };

async function load(entity: ComplianceEntityType): Promise<EntityOption[]> {
  if (entity === "truck") {
    const res = await apiFetch<Paginated<TruckRow>>(`/truck/?page=1&per_page=100`);
    return (res.items ?? []).map((r) => ({ id: r.id, label: r.plate_number || `#${r.id}` }));
  }
  if (entity === "driver") {
    const res = await apiFetch<Paginated<DriverRow>>(`/driver/?page=1&per_page=100`);
    return (res.items ?? []).map((r) => ({
      id: r.id,
      label: `${r.first_name ?? ""} ${r.last_name ?? ""}`.trim() || r.phone_number || `#${r.id}`,
    }));
  }
  if (entity === "gps_device") {
    const res = await apiFetch<Paginated<GpsRow>>(`/gps-devices/?page=1&per_page=100`);
    return (res.items ?? []).map((r) => ({ id: r.id, label: r.device_name || r.imei_number || `#${r.id}` }));
  }
  return [];
}

/** Trucks / drivers / GPS devices of my organization for pickers (first 100). */
export function useEntityOptions(entity: ComplianceEntityType, enabled = true) {
  return useQuery({
    queryKey: ["compliance", "entity-options", entity],
    queryFn: () => load(entity),
    enabled: enabled && entity !== "organization",
    staleTime: 5 * 60_000,
  });
}
