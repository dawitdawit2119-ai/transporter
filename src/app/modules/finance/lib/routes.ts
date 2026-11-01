/** Static-export friendly routes (no dynamic segments; ids go in the query). */
export const FINANCE_PATH = "/finance";

export type FinanceTab =
  | "overview"
  | "payables"
  | "payouts"
  | "fuel-advances"
  | "accounts";

export const FINANCE_TABS: FinanceTab[] = [
  "overview",
  "payables",
  "payouts",
  "fuel-advances",
  "accounts",
];

export function financeTabHref(tab: FinanceTab): string {
  return tab === "overview" ? FINANCE_PATH : `${FINANCE_PATH}?tab=${tab}`;
}

/** Ship detail page of the transporter app (static placeholder + ?id=). */
export function shipHref(shipId: number): string {
  return `/ships/placeholder?id=${shipId}`;
}
