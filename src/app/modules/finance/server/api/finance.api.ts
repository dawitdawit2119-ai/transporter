import { request, type ApiResponse } from "@/lib/api-client";
import { downloadFile } from "../../lib/download-file";
import type {
  BankOption,
  FuelAdvance,
  FuelAdvanceAllowance,
  FuelAdvanceCreate,
  FuelAdvanceListParams,
  GenericCUDResponse,
  ListParams,
  Paginated,
  Payable,
  PayableListParams,
  Payout,
  PayoutAccount,
  PayoutAccountCreate,
  Statement,
  StatementRange,
} from "../types/finance.types";

const BASE = "/finance/transporter";

/** Error thrown by the finance API wrappers (message is already humanized). */
export class FinanceApiError extends Error {
  status: number;
  code?: string;
  constructor(message: string, status: number, code?: string) {
    super(message);
    this.name = "FinanceApiError";
    this.status = status;
    this.code = code;
  }
}

/**
 * Unwraps the existing `request()` result shape into data-or-throw.
 * TODO(api-client): switch to `apiFetchJson` once it exists in src/lib/api-client.ts.
 */
async function unwrap<T>(promise: Promise<ApiResponse<T>>): Promise<T> {
  const res = await promise;
  if (res.error || res.status >= 400) {
    throw new FinanceApiError(
      res.error || "Request failed",
      res.status,
      res.errorCode ?? res.code,
    );
  }
  return res.data as T;
}

function query(params: Record<string, string | number | undefined | null>) {
  const qs = new URLSearchParams();
  Object.entries(params).forEach(([k, v]) => {
    if (v !== undefined && v !== null && v !== "") qs.set(k, String(v));
  });
  const s = qs.toString();
  return s ? `?${s}` : "";
}

/** Local Addis Ababa day boundaries (UTC+3, no DST) as ISO datetimes. */
function rangeQuery(range: StatementRange) {
  return query({
    date_from: range.from ? `${range.from}T00:00:00+03:00` : undefined,
    date_to: range.to ? `${range.to}T23:59:59+03:00` : undefined,
  });
}

const json = (body: unknown): RequestInit => ({
  method: "POST",
  body: JSON.stringify(body),
});

export const financeApi = {
  getStatement(range: StatementRange) {
    return unwrap(request<Statement>(`${BASE}/statement${rangeQuery(range)}`));
  },

  downloadStatementPdf(range: StatementRange) {
    const stamp = [range.from, range.to].filter(Boolean).join("_") || "all";
    return downloadFile({
      url: `${BASE}/statement/pdf${rangeQuery(range)}`,
      fallbackFileName: `statement_${stamp}.pdf`,
      mimeType: "application/pdf",
    });
  },

  listPayables(params: PayableListParams = {}) {
    return unwrap(
      request<Paginated<Payable>>(
        `${BASE}/payables${query({ page: params.page, per_page: params.per_page, status: params.status })}`,
      ),
    );
  },

  listPayouts(params: ListParams = {}) {
    return unwrap(
      request<Paginated<Payout>>(
        `${BASE}/payouts${query({ page: params.page, per_page: params.per_page })}`,
      ),
    );
  },

  listFuelAdvances(params: FuelAdvanceListParams = {}) {
    return unwrap(
      request<Paginated<FuelAdvance>>(
        `${BASE}/fuel-advances${query({ page: params.page, per_page: params.per_page, status: params.status })}`,
      ),
    );
  },

  getFuelAdvanceAllowance(shipItemId: number) {
    return unwrap(
      request<FuelAdvanceAllowance>(`${BASE}/fuel-advances/allowance/${shipItemId}`),
    );
  },

  requestFuelAdvance(body: FuelAdvanceCreate) {
    return unwrap(
      request<GenericCUDResponse<FuelAdvance>>(`${BASE}/fuel-advances`, json(body)),
    );
  },

  listBanks() {
    return unwrap(request<BankOption[]>(`${BASE}/payout-accounts/banks`));
  },

  listPayoutAccounts(includeDisabled = false) {
    return unwrap(
      request<PayoutAccount[]>(
        `${BASE}/payout-accounts${query({ include_disabled: includeDisabled ? "true" : undefined })}`,
      ),
    );
  },

  addPayoutAccount(body: PayoutAccountCreate) {
    return unwrap(
      request<GenericCUDResponse<PayoutAccount>>(`${BASE}/payout-accounts`, json(body)),
    );
  },

  disablePayoutAccount(id: number, reason?: string | null) {
    return unwrap(
      request<GenericCUDResponse<PayoutAccount>>(
        `${BASE}/payout-accounts/${id}/disable`,
        json({ reason: reason || null }),
      ),
    );
  },

  setDefaultPayoutAccount(id: number) {
    return unwrap(
      request<GenericCUDResponse<PayoutAccount>>(
        `${BASE}/payout-accounts/${id}/set-default`,
        { method: "POST" },
      ),
    );
  },
};
