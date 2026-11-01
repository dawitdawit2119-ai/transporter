"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { useTranslation } from "react-i18next";
import { FileText, Fuel, Landmark, Receipt, Wallet } from "lucide-react";
import { cn } from "@/lib/utils";
import { FINANCE_TABS, financeTabHref, type FinanceTab } from "../../lib/routes";
import { StatementTab } from "../components/statement-tab";
import { PayablesTab } from "../components/payables-tab";
import { PayoutsTab } from "../components/payouts-tab";
import { FuelAdvancesTab } from "../components/fuel-advances-tab";
import { PayoutAccountsTab } from "../components/payout-accounts-tab";

const ICONS: Record<FinanceTab, React.ElementType> = {
  overview: Wallet,
  payables: Receipt,
  payouts: FileText,
  "fuel-advances": Fuel,
  accounts: Landmark,
};

function isTab(v: string | null): v is FinanceTab {
  return !!v && (FINANCE_TABS as string[]).includes(v);
}

export function FinanceView() {
  const { t } = useTranslation("finance");
  const router = useRouter();
  const params = useSearchParams();
  const raw = params.get("tab");
  const tab: FinanceTab = isTab(raw) ? raw : "overview";

  return (
    <div className="mx-auto w-full max-w-5xl space-y-4 px-0 pb-8">
      <div>
        <h1 className="text-xl font-bold sm:text-2xl">{t("title")}</h1>
        <p className="text-sm text-muted-foreground">{t("subtitle")}</p>
      </div>

      <div
        role="tablist"
        aria-label={t("title")}
        className="-mx-1 flex gap-1 overflow-x-auto rounded-xl bg-muted/60 p-1 [scrollbar-width:none]"
      >
        {FINANCE_TABS.map((key) => {
          const Icon = ICONS[key];
          const active = key === tab;
          return (
            <button
              key={key}
              role="tab"
              type="button"
              aria-selected={active}
              onClick={() => router.replace(financeTabHref(key), { scroll: false })}
              className={cn(
                "flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg px-3 py-2 text-sm font-medium transition-colors",
                active
                  ? "bg-background text-foreground shadow-sm"
                  : "text-muted-foreground hover:text-foreground",
              )}
            >
              <Icon className="h-4 w-4" />
              {t(`tabs.${key}`)}
            </button>
          );
        })}
      </div>

      <div role="tabpanel">
        {tab === "overview" && <StatementTab />}
        {tab === "payables" && <PayablesTab />}
        {tab === "payouts" && <PayoutsTab />}
        {tab === "fuel-advances" && <FuelAdvancesTab />}
        {tab === "accounts" && <PayoutAccountsTab />}
      </div>
    </div>
  );
}
