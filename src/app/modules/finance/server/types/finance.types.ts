/**
 * Transporter finance contracts.
 * Source: platform-backend src/api/schemas/finance.py + src/domain/enums/finance.py
 * Money fields are Python Decimals: serialized as strings (e.g. "1250.00").
 */

export type Money = string | number;

export type PayableStatus = "pending" | "approved" | "paid" | "on_hold";
export type PayoutStatus = "pending" | "processing" | "sent" | "failed";
export type PayoutMethod =
  | "bank_transfer"
  | "telebirr"
  | "cbe_birr"
  | "cash"
  | "mock";
export type PayoutAccountMethod = "bank_transfer" | "telebirr" | "cbe_birr";
export type PayoutPurpose = "settlement" | "fuel_advance";
export type FuelAdvanceStatus =
  | "requested"
  | "approved"
  | "rejected"
  | "disbursed"
  | "settled";
export type PayoutAccountStatus =
  | "pending_verification"
  | "verified"
  | "disabled";

export const PAYABLE_STATUSES: PayableStatus[] = [
  "pending",
  "approved",
  "paid",
  "on_hold",
];
export const FUEL_ADVANCE_STATUSES: FuelAdvanceStatus[] = [
  "requested",
  "approved",
  "rejected",
  "disbursed",
  "settled",
];
export const PAYOUT_ACCOUNT_METHODS: PayoutAccountMethod[] = [
  "bank_transfer",
  "telebirr",
  "cbe_birr",
];

export type Paginated<T> = {
  status?: boolean;
  message?: string | null;
  items: T[];
  total: number;
  page: number;
  per_page: number;
  pages: number;
};

export type GenericCUDResponse<T> = {
  status: boolean;
  error_message?: string | null;
  success_message?: string | null;
  result?: T;
};

export type Payable = {
  id: number;
  organization_id: number;
  ship_item_id: number;
  ship_id: number;
  currency: string;
  gross_freight: Money;
  returning_fee: Money;
  gross_amount: Money;
  commission_rate: Money;
  commission_vat_rate: Money;
  commission_amount: Money;
  commission_vat: Money;
  commission_prepaid: boolean;
  commission_payment_id: number | null;
  commission_deducted: Money;
  fuel_advance_deducted: Money;
  claim_deducted: Money;
  net_amount: Money;
  status: PayableStatus;
  delivered_at: string;
  due_at: string;
  approved_at: string | null;
  hold_reason: string | null;
  sla_breached_at: string | null;
  paid_at: string | null;
  payout_id: number | null;
};

/** Masked payout destination (payout.destination / next_payout.default_account). */
export type MaskedDestination = {
  source?: string;
  payout_account_id?: number;
  method?: string;
  bank_code?: string | null;
  bank_name?: string | null;
  account_holder_name?: string | null;
  account_number_masked?: string | null;
  account_number?: string | null; // masked by the API
  phone_masked?: string | null;
  phone?: string | null; // masked by the API
  [key: string]: unknown;
};

export type Payout = {
  id: number;
  organization_id: number;
  reference: string | null;
  batch_reference: string | null;
  purpose: PayoutPurpose;
  amount: Money;
  currency: string;
  method: PayoutMethod;
  provider: string;
  provider_reference: string | null;
  destination: MaskedDestination | null;
  status: PayoutStatus;
  failure_reason: string | null;
  sent_at: string | null;
  failed_at: string | null;
  covered_payable_ids: number[] | null;
  fuel_advance_id: number | null;
  payout_account_id?: number | null;
  provider_status?: string | null;
  processing_started_at?: string | null;
  created_at: string;
};

export type FuelAdvance = {
  id: number;
  organization_id: number;
  ship_item_id: number;
  ship_id: number;
  currency: string;
  requested_amount: Money;
  approved_amount: Money | null;
  max_allowed: Money;
  status: FuelAdvanceStatus;
  reason: string | null;
  rejection_reason: string | null;
  reviewed_at: string | null;
  disbursement_method: PayoutMethod | null;
  payout_id: number | null;
  disbursed_at: string | null;
  payable_id: number | null;
  settled_at: string | null;
  created_at: string;
};

export type FuelAdvanceAllowance = {
  ship_item_id: number;
  gross_freight: Money;
  max_pct: Money; // fraction, e.g. "0.30"
  max_allowed: Money;
  already_committed: Money;
  remaining: Money;
  eligible: boolean;
  reason: string | null;
};

export type FuelAdvanceCreate = {
  ship_item_id: number;
  amount: string;
  reason?: string | null;
};

export type NextPayoutEstimate = {
  estimated_amount: Money;
  currency: string;
  payable_count: number;
  estimated_pay_by: string | null;
  on_hold_count: number;
  on_hold_amount: Money;
  in_flight_count: number;
  in_flight_amount: Money;
  default_account: MaskedDestination | null;
  notes: string[];
};

/** Keys returned in StatementResponse.totals (settlement_service.build_transporter_statement). */
export type StatementTotals = {
  gross_earned?: Money;
  commission_deducted?: Money;
  fuel_advance_deducted?: Money;
  claim_deducted?: Money;
  net_earned?: Money;
  paid_out?: Money;
  pending_payouts?: Money;
  outstanding_payables?: Money;
  advances_not_yet_deducted?: Money;
  balance_due?: Money;
  [key: string]: Money | undefined;
};

export type Statement = {
  transporter_id: number;
  date_from: string | null;
  date_to: string | null;
  totals: StatementTotals;
  payables: Payable[];
  fuel_advances: FuelAdvance[];
  payouts: Payout[];
  next_payout: NextPayoutEstimate | null;
};

export type StatementRange = {
  /** yyyy-mm-dd (local, Africa/Addis_Ababa) */
  from?: string;
  /** yyyy-mm-dd inclusive */
  to?: string;
};

export type PayoutAccount = {
  id: number;
  organization_id: number;
  method: PayoutAccountMethod;
  bank_code: string | null;
  bank_name: string | null;
  account_number_masked: string | null;
  phone_masked: string | null;
  account_holder_name: string;
  is_default: boolean;
  status: PayoutAccountStatus;
  verified_at: string | null;
  disabled_at: string | null;
  disabled_reason: string | null;
  created_at: string;
};

export type PayoutAccountCreate = {
  method: PayoutAccountMethod;
  account_holder_name: string;
  bank_code?: string | null;
  account_number?: string | null;
  phone?: string | null;
};

export type BankOption = { code: string; name: string };

export type ListParams = { page?: number; per_page?: number };
export type PayableListParams = ListParams & { status?: PayableStatus };
export type FuelAdvanceListParams = ListParams & { status?: FuelAdvanceStatus };
