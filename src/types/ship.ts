export enum LocationEnum {
  ADDIS_ABABA = "Addis Ababa",
  ADAMA = "Adama",
  BAHIR_DAR = "Bahir Dar",
  DIRE_DAWA = "Dire Dawa",
  HAWASSA = "Hawassa",
  JIMMA = "Jimma",
  MEKELLE = "Mekelle",
  GONDAR = "Gondar",
  DESSIE = "Dessie",
  ARBAMINCH = "Arbaminch",
  DJIBOUTI = "Djibouti",
}

export enum ShipStatusEnum {
  CREATED = "created",
  PRICE_REQUESTED = "price_requested",
  PRICED = "priced",
  ACCEPTED_BY_SHIPPER = "accepted_by_shipper",
  REJECTED_BY_SHIPPER = "rejected_by_shipper",
  ALLOCATED = "allocated",
  READY_FOR_PICKUP = "ready_for_pickup",
  IN_TRANSIT = "in_transit",
  DELIVERED = "delivered",
  COMPLETED = "completed",
}

/**
 * Ship item (trip) status, as returned by the backend (lower case).
 * accepted_by_shipper -> started (commission paid) -> picked_up -> delivered
 * Rules live in src/app/modules/shipments/server/types/ship-status.ts.
 */
export enum ShipItemStatusEnum {
  CREATED = "created",
  PRICED = "priced",
  ACCEPTED_BY_SHIPPER = "accepted_by_shipper",
  REJECTED_BY_SHIPPER = "rejected_by_shipper",
  STARTED = "started",
  PICKED_UP = "picked_up",
  DELIVERED = "delivered",
}

export enum ShipDocumentTypeEnum {
  BILL_OF_LADING = "Bill of Lading",
  PACKING_LIST = "Packing List",
  COMMERCIAL_INVOICE = "Commercial Invoice",
  CUSTOMS_DECLARATION = "Customs Declaration",
  INSURANCE_CERTIFICATE = "Insurance Certificate",
}

export enum ShipItemDocumentTypeEnum {
  PROOF_OF_DELIVERY = "proof_of_delivery",
  CONTAINER_INTERCHANGE_DOCUMENT = "container_interchange_document",
  PROOF_OF_DELIVERY_OF_DOCUMENT = "proof_of_delivery_of_document",
  PROOF_OF_PAYMENT = "proof_of_payment",
}

export interface ShipItemDocument {
  id: number;
  ship_id: number;
  ship_item_id: number;
  container_id?: number | null;
  document_type: ShipItemDocumentTypeEnum;
  file_path: string;
  file_ext: string;
  presigned_url: string;
  created_at: string;
  updated_at: string;
  file_name?: string; // Optional helper
  // NB: the backend sends lower case ("approved" | "pending" | "in_active")
  status?: DocumentStatusEnum; // Document status for PoP workflow
  deleted_at?: string | null;
  expired_at?: string | null;
  rejection_reason?: string | null;
  uploader?: string; // Who uploaded the document
  deleted?: boolean; // Soft delete flag
}

export enum DocumentStatusEnum {
  PENDING = "PENDING",
  APPROVED = "APPROVED",
  REJECTED = "REJECTED",
}

export interface Container {
  id: number;
  container_number: string;
  container_type: string;
  container_size?: string;
  status: string;
  weight?: number; // Legacy or deprecated
  gross_weight?: number;
  gross_weight_unit?: string;
  tare_weight?: number;
  volume?: number;
  recommended_truck_type?: string;
  is_returning?: boolean;
  return_location_info?: {
    city?: string;
    port?: string;
    address?: string;
    country?: string;
  } | null;
  container_details?: {
    commodity?: string[];
    instruction?: string;
  };
}

export interface Truck {
  id: number;
  vin: string;
  plate_number: string;
  make: string | null;
  model: string | null;
  year: number | null;
  truck_type: "flatbed" | "trailer";
  status: "active" | "inactive" | "maintenance" | "out_of_service";
  registration_date: string;
  gov_id: string | null;
  capacity_quintal?: number;
  assigned?: boolean;
}

export interface Driver {
  id: number;
  first_name: string;
  last_name: string;
  phone_number: string;
  email: string;
  driver_license_number: string;
  license_expiry_date: string;
  status: string;
  assigned?: boolean;
}

export interface Facility {
  country: string;
  region: string;
  name: string;
  address: string;
  contact_name: string;
  contact_phone_number: string;
  contact_email: string;
}

export interface ShipmentDetails {
  bill_of_lading_number: string | null;
  pickup_number: string | null;
  delivery_number: string | null;
}

export interface Ship {
  id: number;
  shipper_id: number;
  origin: string; // Location code e.g. "addis_ababa"
  destination: string; // Location code e.g. "djibouti"
  pickup_date: string;
  delivery_date: string;
  pickup_facility: Facility;
  delivery_facility: Facility;
  shipment_details: ShipmentDetails;
  status: string;
  ship_items: ShipItem[];
  containers: Container[];
  ship_documents: ShipDocument[];
}

export interface ShipItem {
  id: number;
  ship_id: number;
  transporter_id: number;
  container_id: number;
  truck_id?: number | null;
  driver_id?: number | null;
  status: string; // ShipItemStatusEnum
  price: number;
  computed_price: number;
  currency: string;
  assigned_driver_id: number | null;
  assigned_truck_id: number | null;
  pickup_scheduled_time: string | null;
  delivery_scheduled_time: string | null;
  actual_pickup_time: string | null;
  actual_delivery_time: string | null;
  created_at: string;
  updated_at: string;
  container: Container;
  containers?: Container[];
  assigned_driver: Driver | null;
  assigned_truck: Truck | null;
  driver?: Driver | null;
  truck?: Truck | null;
  origin?: string;
  destination?: string;
  pickup_date?: string;
}

export interface ShipDocument {
  id: number;
  ship_id: number;
  document_type: string; // ShipDocumentTypeEnum
  status: string; // DocumentStatusEnum
  file_path: string;
  file_ext: string;
  expired_at: string | null;
  rejection_reason: string | null;
  presigned_url: string | null;
  created_at: string;
  updated_at: string;
}

export interface ShipDocumentsResponse {
  ship_id: number;
  documents: ShipDocument[];
}

// Payment Types
export interface PaymentResponse {
  id: number;
  payment_id: string; // UUID
  payment_type: "commission";
  total: string; // Decimal as string
  vat: string; // Decimal as string
  payment_method: "tele_birr";
  transaction_receipt: string | null;
  paid: boolean;
  confirmation_method: string | null;
  total_str: string; // Computed field
  vat_str: string; // Computed field
}

export interface CreateOrderRequest {
  payment_id: number;
  ship_id: number;
  title: string;
}

export interface CreateOrderResponse {
  status: boolean;
  error_message?: string | null;
  success_message?: string | null;
  result?: {
    payment_url: string;
  };
}

// ── Tracking Types ──

export interface TrackingContainer {
  container_number: string;
  container_size: string;
  container_type: string;
  return_location_info: Record<string, string> | null;
  is_returning: boolean;
}

export interface TrackingShipItem {
  transporter_name: string | null;
  containers: TrackingContainer[];
  origin: string | null;
  destination: string | null;
  pickup_date: string | null;
  delivery_date: string | null;
  status: string;
}

export interface LocationLog {
  latitude: number;
  longitude: number;
  speed: number;
  direction: number;
  is_moving: boolean;
  accuracy_radius: number;
  parking: boolean;
  park_duration: number;
  total_distance: number;
  gps_time: string;
  server_arrived_time: string;
  update_time: string;
}

export interface TrackingTruck {
  truck_id: number;
  ship_item: TrackingShipItem;
  location_log: LocationLog[];
  count_location_log: number;
}

export interface TrackShipResponse {
  status: boolean;
  error_message: string | null;
  success_message: string | null;
  result: TrackingTruck[];
}
