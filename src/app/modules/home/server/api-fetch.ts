import { request } from "@/lib/api-client";

/**
 * Thin JSON wrapper used by the home / compliance / claims / ratings / settings modules and the
 * new driver features. It goes through the shared `request()` in src/lib/api-client.ts (auth
 * header, token refresh, Accept-Language) and turns its `{ data, error }` result into a
 * value-or-throw API that TanStack Query understands.
 */
export class ApiError extends Error {
  status: number;
  code?: string;
  fields?: Record<string, string>;

  constructor(message: string, status: number, code?: string, fields?: Record<string, string>) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.code = code;
    this.fields = fields;
  }
}

export function isApiError(err: unknown): err is ApiError {
  return err instanceof ApiError;
}

export async function apiFetch<T>(endpoint: string, options: RequestInit = {}): Promise<T> {
  const res = await request<T>(endpoint, options);
  if (res.error !== undefined || res.status >= 400 || res.status === 0) {
    throw new ApiError(
      res.error || "Request failed",
      res.status,
      res.errorCode || (res.code && !/^\d+$/.test(res.code) ? res.code : undefined),
      res.fields,
    );
  }
  return res.data as T;
}

export function toQuery(params: Record<string, string | number | boolean | null | undefined>): string {
  const sp = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) {
    if (v !== undefined && v !== null && v !== "") sp.append(k, String(v));
  }
  const s = sp.toString();
  return s ? `?${s}` : "";
}

/** Generic CUD envelope: `{ status, success_message, error_message, result }`. */
export type CudResponse<T> = {
  status: boolean;
  success_message?: string | null;
  error_message?: string | null;
  result: T | null;
};

export function unwrap<T>(res: CudResponse<T>): T {
  if (res.result === null || res.result === undefined) {
    throw new Error(res.error_message || "Empty response");
  }
  return res.result;
}

export type Paginated<T> = {
  status?: boolean;
  message?: string | null;
  items: T[];
  total: number;
  page: number;
  per_page: number;
  pages: number;
};

/** Decimal values come back as strings; tolerate numbers and nulls. */
export type Money = string | number;

export function toNumber(v: Money | null | undefined): number {
  if (v === null || v === undefined || v === "") return 0;
  const n = typeof v === "number" ? v : Number(v);
  return Number.isFinite(n) ? n : 0;
}
