"use client";

import { useTranslation } from "react-i18next";
import { BellRing, Send } from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton";
import { ErrorState } from "@/app/modules/home/ui/components/state-blocks";
import { driverScope, useContactPreferences } from "../../server/notifications";
import { ContactPreferencesForm, preferenceKey } from "./contact-preferences-form";
import { TelegramLinkCard } from "./telegram-link-card";

/** Driver notification contact (phone + language + SMS/Telegram) with phone verification and Telegram link. */
export function DriverContactPreferences({ driverId }: { driverId: number }) {
  const { t } = useTranslation(["settings"]);
  const scope = driverScope(driverId);
  const { data, isLoading, isError, error, refetch } = useContactPreferences(scope);

  return (
    <section className="rounded-xl border border-border/50 bg-card shadow-sm overflow-hidden">
      <div className="flex items-center gap-2 border-b border-border/50 bg-muted/30 p-3">
        <div className="rounded-lg bg-violet-500/10 p-1.5 text-violet-600">
          <BellRing className="h-3.5 w-3.5" />
        </div>
        <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
          {t("settings:driver.title")}
        </span>
      </div>
      <div className="space-y-4 p-4">
        <p className="text-xs text-muted-foreground">{t("settings:driver.subtitle")}</p>
        {isLoading ? (
          <div className="space-y-3">
            <Skeleton className="h-10 w-full" />
            <Skeleton className="h-24 w-full" />
          </div>
        ) : isError || !data ? (
          <ErrorState message={error instanceof Error ? error.message : undefined} onRetry={() => refetch()} />
        ) : (
          <>
            <ContactPreferencesForm key={preferenceKey(data)} scope={scope} preference={data} />
            <div className="rounded-lg border p-3 space-y-2">
              <p className="flex items-center gap-1.5 text-xs font-medium">
                <Send className="h-3.5 w-3.5 text-sky-500" />
                {t("settings:telegram.driver_title")}
              </p>
              <TelegramLinkCard preference={data} driverId={driverId} compact />
            </div>
          </>
        )}
      </div>
    </section>
  );
}
