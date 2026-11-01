"use client";

import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { toast } from "sonner";
import { CheckCircle2, Copy, ExternalLink, Link2, Link2Off, Loader2, RotateCw, Send } from "lucide-react";
import { useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { openInApp } from "@/lib/utils/open-in-app";
import {
  driverScope,
  settingsKeys,
  useTelegramLinkCode,
  useUnlinkTelegram,
  type ContactPreference,
  type TelegramLinkCode,
} from "../../server/notifications";

/**
 * Telegram linking. Without `driverId` it links the signed-in user (with unlink);
 * with `driverId` it creates a code for one of my drivers to send to the bot.
 */
export function TelegramLinkCard({
  preference,
  driverId,
  compact,
}: {
  preference: ContactPreference;
  driverId?: number;
  compact?: boolean;
}) {
  const { t } = useTranslation(["settings"]);
  const qc = useQueryClient();
  const linkCode = useTelegramLinkCode(driverId);
  const unlink = useUnlinkTelegram();
  const [code, setCode] = useState<TelegramLinkCode | null>(null);
  const [now, setNow] = useState(() => Date.now());
  const [checking, setChecking] = useState(false);
  const scope = driverId ? driverScope(driverId) : "me";

  const expiresAt = code ? new Date(code.expires_at).getTime() : 0;
  const secondsLeft = Math.max(0, Math.floor((expiresAt - now) / 1000));
  const expired = !!code && secondsLeft <= 0;

  useEffect(() => {
    if (!code || expired) return;
    const id = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, [code, expired]);

  const generate = () =>
    linkCode.mutate(undefined, {
      onSuccess: (c) => {
        setNow(Date.now());
        setCode(c);
      },
      onError: (e) => toast.error(e.message),
    });

  const copy = async (text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      toast.success(t("settings:telegram.copied"));
    } catch {
      toast.error(t("settings:telegram.copy_failed"));
    }
  };

  const checkLinked = async () => {
    setChecking(true);
    await qc.invalidateQueries({ queryKey: settingsKeys.preferences(scope) });
    setChecking(false);
    const fresh = qc.getQueryData<ContactPreference>(settingsKeys.preferences(scope));
    if (fresh?.telegram_linked) {
      setCode(null);
      toast.success(t("settings:telegram.linked"));
    } else toast.info(t("settings:telegram.not_yet"));
  };

  const mm = String(Math.floor(secondsLeft / 60));
  const ss = String(secondsLeft % 60).padStart(2, "0");

  const body = (
    <div className="space-y-4">
      {preference.telegram_linked ? (
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <p className="flex items-center gap-2 text-sm font-medium text-emerald-700 dark:text-emerald-400">
            <CheckCircle2 className="h-4 w-4" />
            {driverId ? t("settings:telegram.driver_linked") : t("settings:telegram.linked")}
          </p>
          {!driverId && (
            <Button
              variant="outline"
              size="sm"
              className="gap-2 text-destructive"
              disabled={unlink.isPending}
              onClick={() => {
                if (!window.confirm(t("settings:telegram.unlink_confirm"))) return;
                unlink.mutate(undefined, {
                  onSuccess: () => {
                    setCode(null);
                    toast.success(t("settings:telegram.unlinked"));
                  },
                  onError: (e) => toast.error(e.message),
                });
              }}
            >
              {unlink.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Link2Off className="h-4 w-4" />}
              {t("settings:telegram.unlink")}
            </Button>
          )}
        </div>
      ) : !code || expired ? (
        <div className="space-y-2">
          {expired && <p className="text-xs text-amber-700 dark:text-amber-400">{t("settings:telegram.expired")}</p>}
          {driverId && <p className="text-xs text-muted-foreground">{t("settings:telegram.driver_hint")}</p>}
          <Button onClick={generate} disabled={linkCode.isPending} size={compact ? "sm" : "default"} className="gap-2">
            {linkCode.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Link2 className="h-4 w-4" />}
            {expired ? t("settings:telegram.new_code") : t("settings:telegram.connect")}
          </Button>
        </div>
      ) : (
        <div className="space-y-4">
          <ol className="list-decimal space-y-1.5 pl-5 text-xs text-muted-foreground">
            {driverId && <li>{t("settings:telegram.step_driver_share")}</li>}
            {code.deep_link ? (
              <>
                <li>{t("settings:telegram.step_open")}</li>
                <li>{t("settings:telegram.step_start")}</li>
              </>
            ) : (
              <>
                <li>{t("settings:telegram.step_find_bot")}</li>
                <li>{t("settings:telegram.step_send_code", { code: code.code })}</li>
              </>
            )}
            <li>{t("settings:telegram.step_done")}</li>
          </ol>

          <div className="rounded-lg border bg-muted/40 p-3 text-center">
            <p className="text-[11px] text-muted-foreground">{t("settings:telegram.your_code")}</p>
            <p className="font-mono text-2xl font-bold tracking-[0.25em] select-all break-all">{code.code}</p>
            <p className="text-[11px] text-muted-foreground mt-1">{t("settings:telegram.expires_in", { time: `${mm}:${ss}` })}</p>
          </div>

          <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap">
            {code.deep_link && !driverId && (
              <Button className="gap-2" onClick={() => openInApp(code.deep_link!)}>
                <ExternalLink className="h-4 w-4" />
                {t("settings:telegram.open_telegram")}
              </Button>
            )}
            <Button
              variant="outline"
              className="gap-2"
              onClick={() => copy(code.deep_link ? code.deep_link : `/start ${code.code}`)}
            >
              <Copy className="h-4 w-4" />
              {code.deep_link ? t("settings:telegram.copy_link") : t("settings:telegram.copy_code")}
            </Button>
            <Button variant="ghost" className="gap-2" disabled={checking} onClick={checkLinked}>
              {checking ? <Loader2 className="h-4 w-4 animate-spin" /> : <RotateCw className="h-4 w-4" />}
              {t("settings:telegram.check")}
            </Button>
          </div>
        </div>
      )}
    </div>
  );

  if (compact) return body;

  return (
    <Card className="border-border/60 shadow-sm">
      <CardHeader>
        <CardTitle className="text-base flex items-center gap-2">
          <Send className="h-4 w-4 text-sky-500" />
          {t("settings:telegram.title")}
        </CardTitle>
        <CardDescription>{t("settings:telegram.subtitle")}</CardDescription>
      </CardHeader>
      <CardContent>{body}</CardContent>
    </Card>
  );
}
