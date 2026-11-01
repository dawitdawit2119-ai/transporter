"use client";

import { useMutation, useQuery } from "@tanstack/react-query";
import { apiFetch, toQuery, type Paginated } from "@/app/modules/home/server/api-fetch";

// Driver app (src/api/endpoints/driver_app.py, transporter routes)
export type DriverInviteResult = {
  message: string;
  driver_id: number;
  phone_masked: string | null;
  app_url: string | null;
};

export type DriverSessionsRevoked = { message: string; driver_id: number; revoked_refresh_tokens: number };

// Scorecards (src/api/schemas/tracking.py)
export type DriverScorecardSummary = {
  driver_id: number;
  driver_name: string | null;
  transporter_id: number;
  trips: number;
  average_score: number;
  total_km: number;
  on_time_rate: number | null;
  speeding_events: number;
  harsh_events: number;
  long_unplanned_stops: number;
  last_computed_at: string | null;
};

export type TripScoreMetrics = {
  speeding_events?: number;
  speeding_minutes?: number;
  max_speed_kmh?: number;
  speed_limit_kmh?: number;
  harsh_braking_events?: number;
  harsh_acceleration_events?: number;
  long_unplanned_stops?: number;
  night_stops?: number;
  route_deviation_alerts?: number;
  unusual_stop_alerts?: number;
  hours_late?: number | null;
  duration_hours?: number;
  [k: string]: unknown;
};

export type DriverTripScore = {
  id: number;
  ship_item_id: number;
  ship_id: number;
  driver_id: number;
  truck_id: number | null;
  transporter_id: number;
  trip_started_at: string | null;
  trip_ended_at: string | null;
  total_km: number;
  on_time: boolean | null;
  metrics: TripScoreMetrics;
  score: number;
  computed_at: string;
};

export const driverQualityApi = {
  invite: (driverId: number) =>
    apiFetch<DriverInviteResult>(`/driver-app/transporter/drivers/${driverId}/invite`, { method: "POST" }),
  revokeSessions: (driverId: number) =>
    apiFetch<DriverSessionsRevoked>(`/driver-app/transporter/drivers/${driverId}/sessions`, { method: "DELETE" }),
  scorecards: (p: { page?: number; per_page?: number; driver_id?: number }) =>
    apiFetch<Paginated<DriverScorecardSummary>>(`/tracking/transporter/driver-scorecards${toQuery(p)}`),
  tripScores: (p: { page?: number; per_page?: number; driver_id?: number }) =>
    apiFetch<Paginated<DriverTripScore>>(`/tracking/transporter/driver-trip-scores${toQuery(p)}`),
};

export function useInviteDriver() {
  return useMutation({ mutationFn: (driverId: number) => driverQualityApi.invite(driverId) });
}

export function useRevokeDriverSessions() {
  return useMutation({ mutationFn: (driverId: number) => driverQualityApi.revokeSessions(driverId) });
}

export function useDriverScorecards(p: { page?: number; per_page?: number; driver_id?: number }, enabled = true) {
  return useQuery({
    queryKey: ["driver-scorecards", p],
    queryFn: () => driverQualityApi.scorecards(p),
    enabled,
    placeholderData: (prev) => prev,
    staleTime: 60_000,
  });
}

export function useDriverTripScores(p: { page?: number; per_page?: number; driver_id?: number }, enabled = true) {
  return useQuery({
    queryKey: ["driver-trip-scores", p],
    queryFn: () => driverQualityApi.tripScores(p),
    enabled,
    placeholderData: (prev) => prev,
    staleTime: 60_000,
  });
}
