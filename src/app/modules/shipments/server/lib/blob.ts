import { Capacitor } from "@capacitor/core";
import { Directory, Filesystem } from "@capacitor/filesystem";
import { FileOpener } from "@capacitor-community/file-opener";
import i18n from "@/i18n";
import { authFetch, tokenStorage } from "@/lib/api-client";
import { TripActionError } from "./action-error";

const API_URL = process.env.NEXT_PUBLIC_API_URL;

/**
 * Authenticated GET for binary responses (Telegram POD photos, the document ZIP).
 * `request()` parses JSON, so binaries go through here.
 * TODO: switch to the shared `authFetch` (single-flight token refresh) once it lands in
 * src/lib/api-client.ts.
 */
export async function fetchAuthorizedBlob(endpoint: string): Promise<Blob> {
  const token = tokenStorage.getAccessToken();
  let response: Response;
  try {
    response = await authFetch(`${API_URL}${endpoint}`, {
      method: "GET",
      credentials: "include",
      headers: {
        "Accept-Language": i18n.language || "en",
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
    });
  } catch {
    throw new TripActionError("Network error - Unable to connect to server", 0);
  }

  if (!response.ok) {
    let message = response.statusText || "Request failed";
    let code: string | undefined;
    const contentType = response.headers.get("content-type") || "";
    if (contentType.includes("application/json")) {
      try {
        const body = (await response.json()) as Record<string, unknown>;
        message = (body.error as string) || (body.detail as string) || (body.message as string) || message;
        code = body.code as string | undefined;
      } catch {
        /* keep defaults */
      }
    }
    throw new TripActionError(message, response.status, code);
  }
  return response.blob();
}

function blobToBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => resolve(String(reader.result).split(",")[1] ?? "");
    reader.onerror = () => reject(new Error("Failed to read file"));
    reader.readAsDataURL(blob);
  });
}

/** Save a blob: native -> cache dir + open with the system viewer; web -> browser download. */
export async function saveBlob(blob: Blob, fileName: string, contentType?: string): Promise<void> {
  if (Capacitor.isNativePlatform()) {
    const data = await blobToBase64(blob);
    const saved = await Filesystem.writeFile({ path: fileName, data, directory: Directory.Cache });
    await FileOpener.open({
      filePath: saved.uri,
      contentType: contentType || blob.type || "application/octet-stream",
    });
    return;
  }
  const url = window.URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = fileName;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  window.URL.revokeObjectURL(url);
}
