"use client";

import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Info } from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { ErrorState, SegmentedTabs } from "@/app/modules/home/ui/components/state-blocks";
import { useContactPreferences, type PreferenceScope } from "../../server/notifications";
import { ContactPreferencesForm, preferenceKey } from "../components/contact-preferences-form";
import { TelegramLinkCard } from "../components/telegram-link-card";

function PreferencesSection({ scope }: { scope: "me" | "organization" }) {
  const { t } = useTranslation("settings");
  const { data, isLoading, isError, error, refetch } = useContactPreferences(scope as PreferenceScope);

  return (
    <div className="space-y-4">
      <Card className="border-border/60 shadow-sm">
        <CardHeader>
          <CardTitle className="text-base">{scope === "me" ? t("sections.me_title") : t("sections.org_title")}</CardTitle>
          <CardDescription>{scope === "me" ? t("sections.me_subtitle") : t("sections.org_subtitle")}</CardDescription>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <div className="space-y-3">
              <Skeleton className="h-10 w-full" />
              <Skeleton className="h-32 w-full" />
            </div>
          ) : isError || !data ? (
            <ErrorState message={error instanceof Error ? error.message : undefined} onRetry={() => refetch()} />
          ) : (
            <ContactPreferencesForm key={preferenceKey(data)} scope={scope} preference={data} />
          )}
        </CardContent>
      </Card>
      {scope === "me" && data && <TelegramLinkCard preference={data} />}
    </div>
  );
}

export function SettingsView() {
  const { t } = useTranslation("settings");
  const [tab, setTab] = useState<"me" | "organization">("me");
  return (
    <div className="space-y-5 max-w-3xl pb-8">
      <div>
        <h1 className="text-xl sm:text-2xl font-bold tracking-tight">{t("title")}</h1>
        <p className="text-muted-foreground mt-1 text-xs sm:text-sm">{t("subtitle")}</p>
      </div>

      <div className="flex items-start gap-2 rounded-lg border border-sky-200 bg-sky-50 px-3 py-2 text-xs text-sky-900 dark:border-sky-900 dark:bg-sky-950/30 dark:text-sky-200">
        <Info className="h-4 w-4 shrink-0 mt-0.5" />
        <span>{t("sms_verified_only")}</span>
      </div>

      <SegmentedTabs
        value={tab}
        onChange={setTab}
        options={[
          { value: "me", label: t("tabs.me") },
          { value: "organization", label: t("tabs.organization") },
        ]}
      />
      {tab === "me" ? <PreferencesSection key="me" scope="me" /> : <PreferencesSection key="org" scope="organization" />}
      <p className="text-[11px] text-muted-foreground">{t("drivers_hint")}</p>
    </div>
  );
}
