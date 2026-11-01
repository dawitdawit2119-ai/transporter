"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { apiFetch, unwrap, type CudResponse } from "@/app/modules/home/server/api-fetch";

// Mirrors ContactPreference* / PhoneVerification* / TelegramLinkCode* in src/api/schemas/engagement.py

/** "me", "organization", or one of my drivers (`driver:12`). */
export type PreferenceScope = "me" | "organization" | `driver:${number}`;

export const driverScope = (driverId: number): PreferenceScope => `driver:${driverId}`;
export const isDriverScope = (s: PreferenceScope) => s.startsWith("driver:");
const driverIdOf = (s: PreferenceScope) => Number(s.slice("driver:".length));

export const NOTIFICATION_LANGUAGES = ["am", "en"] as const;
export type NotificationLanguage = (typeof NOTIFICATION_LANGUAGES)[number];

export type ContactPreference = {
  owner_type: "user" | "driver" | "organization";
  owner_id: number;
  /** Effective phone (preference phone, or the account phone). */
  phone: string | null;
  /** false while a newly entered phone awaits the OTP (SMS still goes to the old/account phone). */
  phone_verified: boolean;
  language: NotificationLanguage;
  sms_enabled: boolean;
  telegram_enabled: boolean;
  email_enabled: boolean;
  telegram_linked: boolean;
  quiet_hours_start: number | null;
  quiet_hours_end: number | null;
};

/** Drivers accept only phone / language / sms_enabled / telegram_enabled. */
export type ContactPreferenceUpdate = {
  phone?: string;
  language?: NotificationLanguage;
  sms_enabled?: boolean;
  telegram_enabled?: boolean;
  email_enabled?: boolean;
  quiet_hours_start?: number;
  quiet_hours_end?: number;
  clear_quiet_hours?: boolean;
};

export type PhoneVerificationRequestResult = {
  phone_masked: string;
  expires_at: string;
  resend_after_seconds: number;
};

export type TelegramLinkCode = { code: string; deep_link: string | null; expires_at: string };

function base(scope: PreferenceScope): string {
  if (scope === "me") return "/notifications/preferences/me";
  if (scope === "organization") return "/notifications/preferences/organization";
  return `/notifications/preferences/drivers/${driverIdOf(scope)}`;
}

export type PreferenceUpdateResult = { preference: ContactPreference; message: string | null };

export const notificationsApi = {
  async getPreferences(scope: PreferenceScope): Promise<ContactPreference> {
    return unwrap(await apiFetch<CudResponse<ContactPreference>>(base(scope)));
  },
  async updatePreferences(scope: PreferenceScope, payload: ContactPreferenceUpdate): Promise<PreferenceUpdateResult> {
    const res = await apiFetch<CudResponse<ContactPreference>>(base(scope), {
      method: "PUT",
      body: JSON.stringify(payload),
    });
    return { preference: unwrap(res), message: res.success_message ?? null };
  },
  async requestPhoneCode(scope: PreferenceScope): Promise<PhoneVerificationRequestResult> {
    return unwrap(
      await apiFetch<CudResponse<PhoneVerificationRequestResult>>(`${base(scope)}/phone/verification`, {
        method: "POST",
      }),
    );
  },
  async confirmPhoneCode(scope: PreferenceScope, code: string): Promise<ContactPreference> {
    return unwrap(
      await apiFetch<CudResponse<ContactPreference>>(`${base(scope)}/phone/verification/confirm`, {
        method: "POST",
        body: JSON.stringify({ code }),
      }),
    );
  },
  /** Links the current user, or (transporter) one of my drivers. */
  async createTelegramLinkCode(driverId?: number): Promise<TelegramLinkCode> {
    return unwrap(
      await apiFetch<CudResponse<TelegramLinkCode>>(`/notifications/telegram/link-code`, {
        method: "POST",
        body: JSON.stringify(driverId ? { driver_id: driverId } : {}),
      }),
    );
  },
  async unlinkTelegram(): Promise<ContactPreference> {
    return unwrap(
      await apiFetch<CudResponse<ContactPreference>>(`/notifications/preferences/me/telegram`, { method: "DELETE" }),
    );
  },
};

export const settingsKeys = {
  preferences: (scope: PreferenceScope) => ["notification-preferences", scope] as const,
};

export function useContactPreferences(scope: PreferenceScope, enabled = true) {
  return useQuery({
    queryKey: settingsKeys.preferences(scope),
    queryFn: () => notificationsApi.getPreferences(scope),
    staleTime: 60_000,
    enabled,
  });
}

function useSetPreference(scope: PreferenceScope) {
  const qc = useQueryClient();
  return (pref: ContactPreference) => qc.setQueryData(settingsKeys.preferences(scope), pref);
}

export function useUpdateContactPreferences(scope: PreferenceScope) {
  const set = useSetPreference(scope);
  return useMutation({
    mutationFn: (payload: ContactPreferenceUpdate) => notificationsApi.updatePreferences(scope, payload),
    onSuccess: (res) => set(res.preference),
  });
}

export function useRequestPhoneCode(scope: PreferenceScope) {
  return useMutation({ mutationFn: () => notificationsApi.requestPhoneCode(scope) });
}

export function useConfirmPhoneCode(scope: PreferenceScope) {
  const set = useSetPreference(scope);
  return useMutation({
    mutationFn: (code: string) => notificationsApi.confirmPhoneCode(scope, code),
    onSuccess: (pref) => set(pref),
  });
}

export function useTelegramLinkCode(driverId?: number) {
  return useMutation({ mutationFn: () => notificationsApi.createTelegramLinkCode(driverId) });
}

export function useUnlinkTelegram() {
  const set = useSetPreference("me");
  return useMutation({ mutationFn: () => notificationsApi.unlinkTelegram(), onSuccess: (pref) => set(pref) });
}
