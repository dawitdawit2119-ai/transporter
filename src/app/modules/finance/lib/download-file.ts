import { request, tokenStorage } from "@/lib/api-client";
import i18n from "@/i18n";

/**
 * Authenticated binary downloads (statement PDF) for the web and the Capacitor
 * native shell. Adapted from shipper src/app/modules/operations/lib/download-file.ts.
 *
 * TODO(api-client): when `authFetch` / `ApiError` land in src/lib/api-client.ts,
 * replace `authorizedFetch` + `refreshViaRequest` below with `authFetch` (it does
 * the auth header and the one-shot token refresh) and throw its `ApiError`.
 *
 * Until then:
 * - Authorization: Bearer <localStorage "wetruck_access_token">, credentials include.
 * - On 401 we trigger the token refresh that `request()` performs internally by
 *   calling a tiny authenticated GET, then retry once.
 * - Native: CapacitorHttp with responseType "blob" (base64), written to the cache
 *   dir and opened with the native viewer (share sheet fallback).
 */

const API_URL = process.env.NEXT_PUBLIC_API_URL ?? "";

export type DownloadOptions = {
  /** API path, e.g. "/finance/transporter/statement/pdf?date_from=..." */
  url: string;
  /** Used when the server does not send Content-Disposition. */
  fallbackFileName: string;
  mimeType?: string;
};

export class DownloadError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.name = "DownloadError";
    this.status = status;
  }
}

function resolveUrl(url: string): string {
  if (/^https?:\/\//i.test(url)) return url;
  return `${API_URL}${url.startsWith("/") ? url : `/${url}`}`;
}

function authHeaders(extra: Record<string, string> = {}): Record<string, string> {
  const headers: Record<string, string> = {
    "Accept-Language": i18n.language || "en",
    ...extra,
  };
  const token = tokenStorage.getAccessToken();
  if (token) headers.Authorization = `Bearer ${token}`;
  return headers;
}

/** Lets `request()` refresh the access token (it does so on 401). */
async function refreshViaRequest(): Promise<boolean> {
  const before = tokenStorage.getAccessToken();
  const res = await request<unknown>("/finance/transporter/payout-accounts/banks");
  const after = tokenStorage.getAccessToken();
  return !res.error || (after !== null && after !== before);
}

function fileNameFromDisposition(header: string | null | undefined): string | null {
  if (!header) return null;
  const star = /filename\*\s*=\s*(?:UTF-8'')?([^;]+)/i.exec(header);
  if (star?.[1]) {
    try {
      return decodeURIComponent(star[1].trim().replace(/^"|"$/g, ""));
    } catch {
      /* fall through */
    }
  }
  const plain = /filename\s*=\s*("?)([^";]+)\1/i.exec(header);
  return plain?.[2]?.trim() || null;
}

function sanitizeFileName(name: string): string {
  return name.replace(/[\\/:*?"<>|]+/g, "_").trim() || "download";
}

function headerValue(
  headers: Record<string, string> | undefined,
  name: string,
): string | undefined {
  if (!headers) return undefined;
  const key = Object.keys(headers).find(
    (k) => k.toLowerCase() === name.toLowerCase(),
  );
  return key ? headers[key] : undefined;
}

async function isNativePlatform(): Promise<boolean> {
  try {
    const { Capacitor } = await import("@capacitor/core");
    return Capacitor.isNativePlatform();
  } catch {
    return false;
  }
}

async function authorizedFetch(url: string): Promise<Response> {
  return fetch(resolveUrl(url), {
    method: "GET",
    headers: authHeaders({ Accept: "*/*" }),
    credentials: "include",
  });
}

async function errorMessage(response: Response): Promise<string> {
  try {
    const body = await response.json();
    const detail = body?.detail ?? body?.message ?? body?.error_message;
    if (typeof detail === "string") return detail;
  } catch {
    /* not JSON */
  }
  return `Download failed (${response.status})`;
}

async function downloadWeb(opts: DownloadOptions): Promise<void> {
  let response = await authorizedFetch(opts.url);
  if (response.status === 401 && (await refreshViaRequest())) {
    response = await authorizedFetch(opts.url);
  }
  if (!response.ok) {
    throw new DownloadError(await errorMessage(response), response.status);
  }
  const blob = await response.blob();
  const fileName = sanitizeFileName(
    fileNameFromDisposition(response.headers.get("content-disposition")) ??
      opts.fallbackFileName,
  );
  const objectUrl = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = objectUrl;
  link.download = fileName;
  link.rel = "noopener";
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(objectUrl), 30_000);
}

async function downloadNative(opts: DownloadOptions): Promise<void> {
  const { CapacitorHttp } = await import("@capacitor/core");
  const get = () =>
    CapacitorHttp.get({
      url: resolveUrl(opts.url),
      headers: authHeaders({ Accept: "*/*" }),
      responseType: "blob",
    });
  let resp = await get();
  if (resp.status === 401 && (await refreshViaRequest())) {
    resp = await get();
  }
  if (resp.status < 200 || resp.status >= 300 || !resp.data) {
    throw new DownloadError(`Download failed (${resp.status})`, resp.status);
  }

  let base64 = typeof resp.data === "string" ? resp.data : String(resp.data);
  if (base64.startsWith("data:")) {
    const idx = base64.indexOf(",");
    if (idx !== -1) base64 = base64.slice(idx + 1);
  }
  base64 = base64.replace(/\s/g, "");

  const fileName = sanitizeFileName(
    fileNameFromDisposition(headerValue(resp.headers, "content-disposition")) ??
      opts.fallbackFileName,
  );

  const { Filesystem, Directory } = await import("@capacitor/filesystem");
  const saved = await Filesystem.writeFile({
    path: fileName,
    data: base64,
    directory: Directory.Cache,
  });

  try {
    const { FileOpener } = await import("@capacitor-community/file-opener");
    await FileOpener.open({
      filePath: saved.uri,
      contentType: opts.mimeType ?? "application/pdf",
    });
  } catch {
    const { Share } = await import("@capacitor/share");
    await Share.share({ title: fileName, files: [saved.uri] });
  }
}

export async function downloadFile(opts: DownloadOptions): Promise<void> {
  if (typeof window === "undefined") return;
  if (await isNativePlatform()) {
    await downloadNative(opts);
  } else {
    await downloadWeb(opts);
  }
}
