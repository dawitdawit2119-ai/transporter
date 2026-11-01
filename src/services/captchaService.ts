import i18n from "@/i18n";
import { API_URL } from "@/lib/api-client";

export interface CaptchaData {
  captchaId: string;
  /** base64 data URL (blob URLs can fail in the Capacitor WebView). */
  imageUrl: string;
  /** When this captcha was fetched (ms epoch). The backend keeps it for ~120 s. */
  fetchedAt: number;
}

export interface VerifyCaptchaResponse {
  success: boolean;
  message: string;
  detail?: string;
}

/** Captchas expire on the backend after 120 s and are single-use. */
export const CAPTCHA_TTL_MS = 120_000;
/** Load a new captcha a bit before the backend TTL runs out. */
export const CAPTCHA_REFRESH_MS = 100_000;

/** Convert blob to base64 data URL so img works in Capacitor WebView (blob URLs can fail there). */
function blobToDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result as string);
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(blob);
  });
}

export const captchaService = {
  /**
   * GET /auth/captcha: PNG body + `X-Captcha-Id` header (the backend must expose
   * it via CORS). Each captcha is single-use: send captcha_id + captcha_solution
   * with the login / sign-up request and load a new one after every failure.
   */
  async getCaptcha(signal?: AbortSignal): Promise<CaptchaData> {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 10_000);
    const onAbort = () => controller.abort();
    signal?.addEventListener("abort", onAbort);

    try {
      let response: Response;
      try {
        response = await fetch(`${API_URL}/auth/captcha`, {
          method: "GET",
          // Public pre-login endpoint: no cookies needed.
          credentials: "omit",
          cache: "no-store",
          headers: { "Accept-Language": i18n.language || "en" },
          signal: controller.signal,
        });
      } catch (fetchError) {
        if (signal?.aborted) throw fetchError;
        throw new Error(i18n.t("auth:errors.network_error"));
      }

      if (!response.ok) {
        throw new Error(i18n.t("auth:errors.captcha_load_failed"));
      }

      const captchaId =
        response.headers.get("X-Captcha-Id") ||
        response.headers.get("x-captcha-id");
      const imageBlob = await response.blob();

      if (!captchaId || imageBlob.size === 0) {
        // A missing id usually means CORS doesn't expose X-Captcha-Id.
        if (process.env.NODE_ENV === "development") {
          console.error("CAPTCHA: missing X-Captcha-Id header or empty image");
        }
        throw new Error(i18n.t("auth:errors.captcha_load_failed"));
      }

      return {
        captchaId,
        imageUrl: await blobToDataUrl(imageBlob),
        fetchedAt: Date.now(),
      };
    } finally {
      clearTimeout(timeoutId);
      signal?.removeEventListener("abort", onAbort);
    }
  },

  /**
   * POST /auth/verify-captcha. Note: this CONSUMES the captcha; forms that send
   * captcha_id/captcha_solution with their own request must not call it first.
   */
  async verifyCaptcha(
    captchaId: string,
    solution: string,
  ): Promise<VerifyCaptchaResponse> {
    const formData = new URLSearchParams();
    formData.append("captcha_id", captchaId);
    formData.append("captcha_solution", solution);

    let response: Response;
    try {
      response = await fetch(`${API_URL}/auth/verify-captcha`, {
        method: "POST",
        credentials: "omit",
        headers: {
          "Content-Type": "application/x-www-form-urlencoded",
          "Accept-Language": i18n.language || "en",
        },
        body: formData,
      });
    } catch {
      throw new Error(i18n.t("auth:errors.network_error"));
    }

    if (!response.ok) {
      const body = (await response.json().catch(() => null)) as {
        code?: string;
      } | null;
      throw new Error(
        body?.code === "CAPTCHA_EXPIRED"
          ? i18n.t("auth:errors.captcha_expired")
          : i18n.t("auth:errors.captcha_incorrect"),
      );
    }

    return response.json();
  },
};
