"use client";

import { useQuery } from "@tanstack/react-query";
import { apiFetch, toQuery, type Money } from "./api-fetch";

// Mirrors TransporterDashboardResponse in src/api/schemas/dashboards.py

export type KeyCount = { key: string | null; count: number };

export type TransporterTrips = {
  awaiting_commission_payment: number;
  awaiting_pickup: number;
  in_transit: number;
  active_trips: number;
  without_truck: number;
};

export type TransporterTrucks = {
  total: number;
  active: number;
  assigned: number;
  free: number;
  utilisation: number | null;
  by_status: KeyCount[];
};

export type TransporterOffers = {
  open_count: number;
  open_value: Money;
  next_expires_at: string | null;
  received_in_period: number;
  accepted_in_period: number;
  declined_in_period: number;
  expired_in_period: number;
  acceptance_rate: number | null;
};

export type PayablesSummary = {
  pending_count: number;
  pending_amount: Money;
  approved_count: number;
  approved_amount: Money;
  on_hold_count: number;
  on_hold_amount: Money;
  due_count: number;
  due_amount: Money;
  overdue_count: number;
  overdue_amount: Money;
  paid_in_period_count: number;
  paid_in_period_amount: Money;
  paid_in_period_gross: Money;
};

export type NextPayout = {
  approved_payables: number;
  estimated_amount: Money;
  awaiting_approval_amount: Money;
  earliest_due_at: string | null;
  sla_hours: number;
};

export type FuelAdvancesSummary = {
  requested_count: number;
  requested_amount: Money;
  approved_not_disbursed_count: number;
  approved_not_disbursed_amount: Money;
  outstanding_count: number;
  outstanding_amount: Money;
  disbursed_in_period_count: number;
  disbursed_in_period_amount: Money;
};

export type OpenAlerts = { total: number; by_type: (KeyCount & { trucks: number })[] };

export type OnTime = {
  delivered_items: number;
  on_time_items: number;
  on_time_rate: number | null;
  avg_hours_late_when_late: number | null;
};

export type TransporterCompliance = {
  window_days: number;
  expired: number;
  expiring: number;
  by_type: { key: string | null; expired: number; expiring: number }[];
  soonest: {
    id: number;
    entity_type: string | null;
    entity_id: number;
    item_type: string | null;
    title: string | null;
    expires_at: string;
  }[];
};

export type DriverScores = {
  trips_scored: number;
  drivers: number;
  avg_score: number | null;
  min_score: number | null;
  max_score: number | null;
  total_km: number;
  on_time_rate: number | null;
  lowest_drivers: { driver_id: number; avg_score: number | null; trips: number }[];
};

export type RatingSummary = {
  count: number;
  avg_stars: number | null;
  distribution: { stars: number; count: number }[];
  in_period_count: number;
  in_period_avg_stars: number | null;
};

export type TransporterDashboard = {
  period: { date_from: string; date_to: string; timezone: string; generated_at: string };
  trips: TransporterTrips | null;
  trucks: TransporterTrucks | null;
  offers: TransporterOffers | null;
  earnings: PayablesSummary | null;
  next_payout: NextPayout | null;
  fuel_advances: FuelAdvancesSummary | null;
  open_alerts: OpenAlerts | null;
  on_time: OnTime | null;
  compliance: TransporterCompliance | null;
  driver_scores: DriverScores | null;
  ratings: RatingSummary | null;
  errors: string[];
};

export function useTransporterDashboard(period: { date_from: string; date_to: string }) {
  return useQuery({
    queryKey: ["dashboard", "transporter", period.date_from, period.date_to],
    queryFn: () =>
      apiFetch<TransporterDashboard>(`/dashboards/transporter${toQuery(period)}`),
    staleTime: 60_000,
    placeholderData: (prev) => prev,
  });
}
