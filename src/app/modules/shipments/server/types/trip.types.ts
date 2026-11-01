/**
 * Types for the trip features of a ship (tracking milestones / ETA / alerts,
 * customs read access and the document vault). Field names follow the backend
 * schemas in platform-backend src/api/schemas/{tracking,compliance}.py and
 * src/api/endpoints/document_vault.py.
 */

// ---------------------------------------------------------------- generic wrappers

/** GenericCUDResponse[T] */
export interface CudResponse<T> {
  status: boolean;
  error_message?: string | null;
  success_message?: string | null;
  result?: T | null;
}

/** GenericResponse[T] (no status / message) */
export interface PagedItems<T> {
  items: T[];
  total: number;
  page: number;
  per_page: number;
  pages: number;
}

// ---------------------------------------------------------------- tracking

export type GeofenceType =
  | "port"
  | "border"
  | "dry_port"
  | "warehouse"
  | "checkpoint"
  | "custom";

export type MilestoneType =
  | "entered"
  | "exited"
  | "picked_up"
  | "delivered"
  | "customs_cleared"
  | "customs_hold"
  | "gate_out"
  | "manual";

export type MilestoneSource = "gps" | "manual" | "system";

export interface ShipMilestone {
  id: number;
  ship_id: number;
  ship_item_id: number;
  truck_id?: number | null;
  geofence_id?: number | null;
  geofence_name?: string | null;
  geofence_type?: GeofenceType | null;
  type: MilestoneType;
  source: MilestoneSource;
  occurred_at: string;
  latitude?: number | null;
  longitude?: number | null;
  note?: string | null;
}

export type EtaMethod = "historical" | "recent_speed" | "default_speed";

export interface ShipItemEta {
  ship_item_id: number;
  status: string;
  eta?: string | null;
  computed_at?: string | null;
  method?: EtaMethod | null;
  confidence?: number | null;
  remaining_km?: number | null;
  speed_kmh?: number | null;
  delivery_date?: string | null;
  late?: boolean | null;
}

export const TRUCK_ALERT_TYPES = [
  "route_deviation",
  "unusual_stop",
  "night_stop",
  "late",
  "gps_offline",
] as const;
export type TruckAlertType = (typeof TRUCK_ALERT_TYPES)[number];

export type AlertSeverity = "low" | "medium" | "high" | "critical";

export interface TruckAlert {
  id: number;
  truck_id?: number | null;
  ship_item_id?: number | null;
  ship_id?: number | null;
  transporter_id?: number | null;
  driver_id?: number | null;
  type: TruckAlertType;
  severity: AlertSeverity;
  started_at: string;
  resolved_at?: string | null;
  latitude?: number | null;
  longitude?: number | null;
  details?: Record<string, unknown> | null;
  acknowledged_by?: number | null;
  acknowledged_at?: string | null;
  acknowledgement_note?: string | null;
}

export interface TruckAlertsParams {
  page?: number;
  per_page?: number;
  ship_id?: number | string;
  ship_item_id?: number | string;
  truck_id?: number | string;
  type?: TruckAlertType;
  severity?: AlertSeverity;
  open_only?: boolean;
  acknowledged?: boolean;
}

// ---------------------------------------------------------------- customs (read only)

export type CustomsStatus =
  | "not_started"
  | "documents_submitted"
  | "under_assessment"
  | "duty_assessed"
  | "duty_paid"
  | "inspection"
  | "released"
  | "held";

export type CustomsOffice =
  | "modjo"
  | "kality"
  | "dire_dawa"
  | "semera"
  | "galafi"
  | "bole"
  | "other";

export interface CustomsStatusEvent {
  id: number;
  from_status?: CustomsStatus | null;
  to_status?: CustomsStatus | null;
  note?: string | null;
  actor_user_id?: number | null;
  actor_organization_id?: number | null;
  occurred_at: string;
}

export interface CustomsDocument {
  id: number;
  declaration_id: number;
  ship_id: number;
  document_type: string;
  file_ext: string;
  original_filename?: string | null;
  uploaded_by?: number | null;
  created_at: string;
  presigned_url?: string | null;
}

export interface CustomsDeclaration {
  id: number;
  ship_id: number;
  clearing_agent_id?: number | null;
  declaration_number?: string | null;
  customs_office: CustomsOffice;
  status: CustomsStatus;
  duty_amount?: string | number | null;
  duty_currency: string;
  status_changed_at?: string | null;
  released_at?: string | null;
  created_at: string;
  updated_at: string;
  events: CustomsStatusEvent[];
  documents: CustomsDocument[];
}

export interface CustomsDeclarationList {
  status: boolean;
  message?: string | null;
  items: CustomsDeclaration[];
}

// ---------------------------------------------------------------- document vault

export interface VaultEntry {
  file: string;
  category: string; // "shipment" | "customs" | "delivery" (transporter: delivery only)
  document_type: string;
  document_id: number;
}

export interface VaultList {
  status: boolean;
  ship_id: number;
  tracking_number?: string | null;
  total: number;
  items: VaultEntry[];
}
