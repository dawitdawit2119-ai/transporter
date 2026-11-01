/**
 * Ship / ship item status rules, mirrored from the backend
 * (platform-backend src/domain/ship_status.py, src/domain/enums/ship*.py and
 * src/services/ship_item_lifecycle.py).
 *
 * Transporter view of a trip (one ship item = one truck load):
 *   accepted_by_shipper -> started (commission paid) -> picked_up -> delivered
 *
 * The ship status is derived from its items:
 *   accepted_by_shipper -> allocated (all commissions paid)
 *   -> ready_for_pickup (every item has a truck + driver)
 *   -> in_transit (any item picked up / delivered) -> completed (all delivered)
 */

export const SHIP_STATUSES = [
  "created",
  "price_requested",
  "priced",
  "accepted_by_shipper",
  "rejected_by_shipper",
  "allocated",
  "ready_for_pickup",
  "in_transit",
  "delivered",
  "completed",
] as const;

export type ShipStatus = (typeof SHIP_STATUSES)[number];

/** Statuses a transporter actually sees (ships reach the transporter once accepted). */
export const TRANSPORTER_SHIP_FILTER_STATUSES: readonly ShipStatus[] = [
  "accepted_by_shipper",
  "allocated",
  "ready_for_pickup",
  "in_transit",
  "completed",
];

/** Accepted and being executed (backend ACTIVE_SHIP_STATUSES). */
export const ACTIVE_SHIP_STATUSES: readonly ShipStatus[] = [
  "accepted_by_shipper",
  "allocated",
  "ready_for_pickup",
  "in_transit",
];

/** Progress steps of a ship on the transporter side (the backend never sets `delivered` on a ship). */
export const SHIP_PROGRESS_STEPS: readonly ShipStatus[] = [
  "accepted_by_shipper",
  "allocated",
  "ready_for_pickup",
  "in_transit",
  "completed",
];

export const SHIP_ITEM_STATUSES = [
  "created",
  "priced",
  "accepted_by_shipper",
  "rejected_by_shipper",
  "started",
  "picked_up",
  "delivered",
] as const;

export type ShipItemStatus = (typeof SHIP_ITEM_STATUSES)[number];

/** Trip progress steps of a ship item on the transporter side. */
export const SHIP_ITEM_PROGRESS_STEPS: readonly ShipItemStatus[] = [
  "accepted_by_shipper",
  "started",
  "picked_up",
  "delivered",
];

/** Lower-case + underscores ("In Transit" / "IN_TRANSIT" -> "in_transit"). */
export function normalizeStatus(status?: string | null): string {
  return (status ?? "").trim().toLowerCase().replace(/[\s-]+/g, "_");
}

export function isActiveShipStatus(status?: string | null): boolean {
  return (ACTIVE_SHIP_STATUSES as readonly string[]).includes(normalizeStatus(status));
}

/** Milestones / ETA stay readable after completion. */
export function hasTrackingHistory(status?: string | null): boolean {
  return isActiveShipStatus(status) || normalizeStatus(status) === "completed";
}

/** Commission paid for this item (backend PAID_ITEM_STATUSES). */
export function isItemPaid(status?: string | null): boolean {
  return ["started", "picked_up", "delivered"].includes(normalizeStatus(status));
}

/** Truck / driver may be (re)assigned (backend ASSIGN_ALLOWED_STATUSES). */
export function canAssignResources(status?: string | null): boolean {
  return ["accepted_by_shipper", "started"].includes(normalizeStatus(status));
}

/** Mark as picked up: status started + truck + driver. */
export function canMarkPickedUp(
  status: string | null | undefined,
  hasTruck: boolean,
  hasDriver: boolean,
): boolean {
  return normalizeStatus(status) === "started" && hasTruck && hasDriver;
}

/** Delivery documents may be uploaded (backend IN_PROGRESS_ITEM_STATUSES). */
export function canUploadDeliveryDocuments(
  itemStatus?: string | null,
  shipStatus?: string | null,
): boolean {
  const okItem = ["started", "picked_up"].includes(normalizeStatus(itemStatus));
  // The ship status check only applies when we know it.
  const okShip = shipStatus == null || isActiveShipStatus(shipStatus);
  return okItem && okShip;
}

/** The item can be marked delivered once every required document is in. */
export function canMarkDelivered(status?: string | null): boolean {
  return ["started", "picked_up"].includes(normalizeStatus(status));
}

/** The transporter still owes the commission for this ship. */
export function isAwaitingCommission(shipStatus?: string | null): boolean {
  return normalizeStatus(shipStatus) === "accepted_by_shipper";
}

export type StatusTone =
  | "slate"
  | "orange"
  | "violet"
  | "blue"
  | "red"
  | "indigo"
  | "lime"
  | "amber"
  | "cyan"
  | "emerald";

export const TONE_CLASSES: Record<StatusTone, { bg: string; text: string; dot: string; accent: string }> = {
  slate: { bg: "bg-slate-400/10", text: "text-slate-700 dark:text-slate-300", dot: "bg-slate-400", accent: "bg-slate-400/40" },
  orange: { bg: "bg-orange-500/10", text: "text-orange-700 dark:text-orange-400", dot: "bg-orange-500", accent: "bg-orange-500/40" },
  violet: { bg: "bg-violet-500/10", text: "text-violet-700 dark:text-violet-400", dot: "bg-violet-500", accent: "bg-violet-500/40" },
  blue: { bg: "bg-blue-500/10", text: "text-blue-700 dark:text-blue-400", dot: "bg-blue-500", accent: "bg-blue-500/40" },
  red: { bg: "bg-red-500/10", text: "text-red-700 dark:text-red-400", dot: "bg-red-500", accent: "bg-red-500/40" },
  indigo: { bg: "bg-indigo-500/10", text: "text-indigo-700 dark:text-indigo-400", dot: "bg-indigo-500", accent: "bg-indigo-500/40" },
  lime: { bg: "bg-lime-500/10", text: "text-lime-700 dark:text-lime-400", dot: "bg-lime-500", accent: "bg-lime-500/40" },
  amber: { bg: "bg-amber-500/10", text: "text-amber-700 dark:text-amber-400", dot: "bg-amber-500", accent: "bg-amber-500/40" },
  cyan: { bg: "bg-cyan-500/10", text: "text-cyan-700 dark:text-cyan-400", dot: "bg-cyan-500", accent: "bg-cyan-500/40" },
  emerald: { bg: "bg-emerald-500/10", text: "text-emerald-700 dark:text-emerald-400", dot: "bg-emerald-500", accent: "bg-emerald-500/40" },
};

export function shipStatusTone(status?: string | null): StatusTone {
  switch (normalizeStatus(status)) {
    case "price_requested":
      return "orange";
    case "priced":
      return "violet";
    case "accepted_by_shipper":
      return "blue";
    case "rejected_by_shipper":
      return "red";
    case "allocated":
      return "indigo";
    case "ready_for_pickup":
      return "lime";
    case "in_transit":
      return "amber";
    case "delivered":
      return "cyan";
    case "completed":
      return "emerald";
    default:
      return "slate";
  }
}

export function shipItemStatusTone(status?: string | null): StatusTone {
  switch (normalizeStatus(status)) {
    case "priced":
      return "violet";
    case "accepted_by_shipper":
      return "blue";
    case "rejected_by_shipper":
      return "red";
    case "started":
      return "indigo";
    case "picked_up":
      return "amber";
    case "delivered":
      return "emerald";
    default:
      return "slate";
  }
}
