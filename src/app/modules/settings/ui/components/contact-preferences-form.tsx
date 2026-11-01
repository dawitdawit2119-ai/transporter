"use client";

import { useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { toast } from "sonner";
import { BadgeCheck, Loader2, Mail, MessageSquare, Moon, Send } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { Field, NativeSelect } from "@/app/modules/home/ui/components/form-bits";
import { isApiError } from "@/app/modules/home/server/api-fetch";
import {
  isDriverScope,
  NOTIFICATION_LANGUAGES,
  useUpdateContactPreferences,
  type ContactPreference,
  type ContactPreferenceUpdate,
  type NotificationLanguage,
  type PreferenceScope,
} from "../../server/notifications";
import { PhoneVerificationPanel } from "./phone-verification-panel";

const HOURS = Array.from({ length: 24 }, (_, h) => h);
const hourLabel = (h: number) => `${String(h).padStart(2, "0")}:00`;

// Loose client check; the backend normalises Ethiopian local / E.164 numbers and has the final say.
const PHONE_RE = /^\+?\d{9,15}$/;

type State = {
  phone: string;
  language: NotificationLanguage;
  sms: boolean;
  telegram: boolean;
  email: boolean;
  quiet: boolean;
  quietStart: number;
  quietEnd: number;
};

function fromPref(p: ContactPreference): State {
  return {
    phone: p.phone ?? "",
    language: p.language,
    sms: p.sms_enabled,
    telegram: p.telegram_enabled,
    email: p.email_enabled,
    quiet: p.quiet_hours_start !== null && p.quiet_hours_end !== null,
    quietStart: p.quiet_hours_start ?? 22,
    quietEnd: p.quiet_hours_end ?? 6,
  };
}

function ToggleRow({
  icon: Icon,
  label,
  hint,
  checked,
  onChange,
  disabled,
  id,
}: {
  icon: React.ComponentType<{ className?: string }>;
  label: string;
  hint?: string;
  checked: boolean;
  onChange: (v: boolean) => void;
  disabled?: boolean;
  id: string;
}) {
  return (
    <div className="flex items-center gap-3 py-2.5">
      <Icon className="h-4 w-4 text-muted-foreground shrink-0" />
      <label htmlFor={id} className="flex-1 min-w-0 cursor-pointer">
        <span className="block text-sm">{label}</span>
        {hint && <span className="block text-[11px] text-muted-foreground">{hint}</span>}
      </label>
      <Switch id={id} checked={checked} onCheckedChange={onChange} disabled={disabled} />
    </div>
  );
}

/** Render with `key={preferenceKey(preference)}` so local edits reset when the server copy changes. */
export function preferenceKey(p: ContactPreference): string {
  return JSON.stringify(p);
}

export function ContactPreferencesForm({ scope, preference }: { scope: PreferenceScope; preference: ContactPreference }) {
  const { t } = useTranslation(["settings"]);
  const update = useUpdateContactPreferences(scope);
  const initial = useMemo(() => fromPref(preference), [preference]);
  const [s, setS] = useState<State>(initial);
  const [phoneError, setPhoneError] = useState<string | null>(null);
  const forDriver = isDriverScope(scope);

  const patch = (p: Partial<State>) => setS((prev) => ({ ...prev, ...p }));
  const idp = `${scope.replace(":", "-")}-pref`;

  const payload = useMemo<ContactPreferenceUpdate>(() => {
    const out: ContactPreferenceUpdate = {};
    const phone = s.phone.replace(/[\s-]/g, "");
    if (phone !== (initial.phone ?? "").replace(/[\s-]/g, "")) out.phone = phone;
    if (s.language !== initial.language) out.language = s.language;
    if (s.sms !== initial.sms) out.sms_enabled = s.sms;
    if (s.telegram !== initial.telegram) out.telegram_enabled = s.telegram;
    if (!forDriver) {
      if (s.email !== initial.email) out.email_enabled = s.email;
      if (s.quiet) {
        if (!initial.quiet || s.quietStart !== initial.quietStart || s.quietEnd !== initial.quietEnd) {
          out.quiet_hours_start = s.quietStart;
          out.quiet_hours_end = s.quietEnd;
        }
      } else if (initial.quiet) {
        out.clear_quiet_hours = true;
      }
    }
    return out;
  }, [s, initial, forDriver]);
  const dirty = Object.keys(payload).length > 0;

  const save = (e: React.FormEvent) => {
    e.preventDefault();
    if (payload.phone !== undefined && payload.phone !== "" && !PHONE_RE.test(payload.phone)) {
      setPhoneError(t("settings:prefs.phone_invalid"));
      return;
    }
    setPhoneError(null);
    update.mutate(payload, {
      onSuccess: (res) => {
        if (payload.phone && !res.preference.phone_verified) toast.info(t("settings:prefs.phone_changed_toast"));
        else toast.success(t("settings:prefs.saved"));
      },
      onError: (err) => {
        if (isApiError(err) && err.code === "QUIET_HOURS_INCOMPLETE") toast.error(t("settings:prefs.quiet_incomplete"));
        else if (isApiError(err) && err.status === 422) {
          setPhoneError(t("settings:prefs.phone_invalid"));
          toast.error(t("settings:prefs.save_failed"));
        } else toast.error(err.message);
      },
    });
  };

  const busy = update.isPending;
  const smsBlocked = s.sms && !preference.phone_verified;
  const phoneLabel =
    scope === "me" ? t("settings:prefs.my_phone") : scope === "organization" ? t("settings:prefs.org_phone") : t("settings:prefs.driver_phone");

  return (
    <form onSubmit={save} className="space-y-5" noValidate>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <Field label={phoneLabel} htmlFor={`${idp}-phone`} error={phoneError ?? undefined} hint={t("settings:prefs.phone_hint")}>
          <div className="relative">
            <Input
              id={`${idp}-phone`}
              type="tel"
              inputMode="tel"
              autoComplete="tel"
              placeholder="+2519XXXXXXXX"
              value={s.phone}
              disabled={busy}
              aria-invalid={!!phoneError}
              onChange={(e) => patch({ phone: e.target.value })}
              className="pr-24"
            />
            {preference.phone && s.phone === initial.phone && (
              <span
                className={`absolute inset-y-0 right-2 flex items-center gap-1 text-[11px] font-medium ${
                  preference.phone_verified ? "text-emerald-700 dark:text-emerald-400" : "text-amber-700 dark:text-amber-400"
                }`}
              >
                {preference.phone_verified ? (
                  <>
                    <BadgeCheck className="h-3.5 w-3.5" />
                    {t("settings:prefs.verified")}
                  </>
                ) : (
                  t("settings:prefs.unverified")
                )}
              </span>
            )}
          </div>
        </Field>

        <Field label={t("settings:prefs.language")} htmlFor={`${idp}-lang`}>
          <NativeSelect
            id={`${idp}-lang`}
            value={s.language}
            onChange={(e) => patch({ language: e.target.value as NotificationLanguage })}
            disabled={busy}
          >
            {NOTIFICATION_LANGUAGES.map((l) => (
              <option key={l} value={l}>
                {t(`settings:languages.${l}`)}
              </option>
            ))}
          </NativeSelect>
        </Field>
      </div>

      {!preference.phone_verified && preference.phone && <PhoneVerificationPanel scope={scope} phone={preference.phone} />}

      <div>
        <p className="text-xs font-medium mb-1">{t("settings:prefs.channels")}</p>
        <div className="divide-y rounded-lg border px-3">
          <ToggleRow
            id={`${idp}-sms`}
            icon={MessageSquare}
            label={t("settings:prefs.sms")}
            hint={smsBlocked ? t("settings:prefs.sms_unverified_hint") : t("settings:prefs.sms_hint")}
            checked={s.sms}
            onChange={(v) => patch({ sms: v })}
            disabled={busy}
          />
          <ToggleRow
            id={`${idp}-telegram`}
            icon={Send}
            label={t("settings:prefs.telegram")}
            hint={
              scope === "organization"
                ? t("settings:prefs.telegram_org_hint")
                : preference.telegram_linked
                  ? t("settings:prefs.telegram_linked_hint")
                  : t("settings:prefs.telegram_not_linked_hint")
            }
            checked={s.telegram}
            onChange={(v) => patch({ telegram: v })}
            disabled={busy}
          />
          {!forDriver && (
            <ToggleRow
              id={`${idp}-email`}
              icon={Mail}
              label={t("settings:prefs.email")}
              checked={s.email}
              onChange={(v) => patch({ email: v })}
              disabled={busy}
            />
          )}
        </div>
      </div>

      {!forDriver && (
        <div className="rounded-lg border px-3 py-1">
          <ToggleRow
            id={`${idp}-quiet`}
            icon={Moon}
            label={t("settings:prefs.quiet_hours")}
            hint={t("settings:prefs.quiet_hours_hint")}
            checked={s.quiet}
            onChange={(v) => patch({ quiet: v })}
            disabled={busy}
          />
          {s.quiet && (
            <div className="grid grid-cols-2 gap-3 pb-3">
              <Field label={t("settings:prefs.quiet_from")} htmlFor={`${idp}-qs`}>
                <NativeSelect
                  id={`${idp}-qs`}
                  value={String(s.quietStart)}
                  onChange={(e) => patch({ quietStart: Number(e.target.value) })}
                  disabled={busy}
                >
                  {HOURS.map((h) => (
                    <option key={h} value={h}>
                      {hourLabel(h)}
                    </option>
                  ))}
                </NativeSelect>
              </Field>
              <Field label={t("settings:prefs.quiet_to")} htmlFor={`${idp}-qe`}>
                <NativeSelect
                  id={`${idp}-qe`}
                  value={String(s.quietEnd)}
                  onChange={(e) => patch({ quietEnd: Number(e.target.value) })}
                  disabled={busy}
                >
                  {HOURS.map((h) => (
                    <option key={h} value={h}>
                      {hourLabel(h)}
                    </option>
                  ))}
                </NativeSelect>
              </Field>
            </div>
          )}
        </div>
      )}

      <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
        <Button type="button" variant="ghost" disabled={busy || !dirty} onClick={() => setS(initial)}>
          {t("settings:prefs.reset")}
        </Button>
        <Button type="submit" disabled={busy || !dirty} className="gap-2">
          {busy && <Loader2 className="h-4 w-4 animate-spin" />}
          {busy ? t("settings:prefs.saving") : t("settings:prefs.save")}
        </Button>
      </div>
    </form>
  );
}
