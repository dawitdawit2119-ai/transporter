import {
  keepPreviousData,
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import { financeApi } from "../api/finance.api";
import type {
  FuelAdvanceCreate,
  FuelAdvanceListParams,
  ListParams,
  PayableListParams,
  PayoutAccountCreate,
  StatementRange,
} from "../types/finance.types";

export const financeKeys = {
  all: ["transporter-finance"] as const,
  statement: (range: StatementRange) =>
    [...financeKeys.all, "statement", range] as const,
  payables: (params: PayableListParams) =>
    [...financeKeys.all, "payables", params] as const,
  payouts: (params: ListParams) =>
    [...financeKeys.all, "payouts", params] as const,
  fuelAdvances: (params: FuelAdvanceListParams) =>
    [...financeKeys.all, "fuel-advances", params] as const,
  allowance: (shipItemId: number) =>
    [...financeKeys.all, "allowance", shipItemId] as const,
  banks: () => [...financeKeys.all, "banks"] as const,
  accounts: (includeDisabled: boolean) =>
    [...financeKeys.all, "accounts", includeDisabled] as const,
};

export function useStatement(range: StatementRange) {
  return useQuery({
    queryKey: financeKeys.statement(range),
    queryFn: () => financeApi.getStatement(range),
    placeholderData: keepPreviousData,
  });
}

export function usePayables(params: PayableListParams) {
  return useQuery({
    queryKey: financeKeys.payables(params),
    queryFn: () => financeApi.listPayables(params),
    placeholderData: keepPreviousData,
  });
}

export function usePayouts(params: ListParams) {
  return useQuery({
    queryKey: financeKeys.payouts(params),
    queryFn: () => financeApi.listPayouts(params),
    placeholderData: keepPreviousData,
  });
}

export function useFuelAdvances(params: FuelAdvanceListParams) {
  return useQuery({
    queryKey: financeKeys.fuelAdvances(params),
    queryFn: () => financeApi.listFuelAdvances(params),
    placeholderData: keepPreviousData,
  });
}

export function useFuelAdvanceAllowance(shipItemId: number, enabled = true) {
  return useQuery({
    queryKey: financeKeys.allowance(shipItemId),
    queryFn: () => financeApi.getFuelAdvanceAllowance(shipItemId),
    enabled: enabled && Number.isFinite(shipItemId) && shipItemId > 0,
    staleTime: 0,
    retry: false,
  });
}

export function useRequestFuelAdvance() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body: FuelAdvanceCreate) => financeApi.requestFuelAdvance(body),
    onSuccess: () => qc.invalidateQueries({ queryKey: financeKeys.all }),
  });
}

export function useBanks(enabled = true) {
  return useQuery({
    queryKey: financeKeys.banks(),
    queryFn: () => financeApi.listBanks(),
    enabled,
    staleTime: 24 * 60 * 60 * 1000,
  });
}

export function usePayoutAccounts(includeDisabled = false) {
  return useQuery({
    queryKey: financeKeys.accounts(includeDisabled),
    queryFn: () => financeApi.listPayoutAccounts(includeDisabled),
  });
}

export function useAddPayoutAccount() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body: PayoutAccountCreate) => financeApi.addPayoutAccount(body),
    onSuccess: () => qc.invalidateQueries({ queryKey: financeKeys.all }),
  });
}

export function useDisablePayoutAccount() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, reason }: { id: number; reason?: string | null }) =>
      financeApi.disablePayoutAccount(id, reason),
    onSuccess: () => qc.invalidateQueries({ queryKey: financeKeys.all }),
  });
}

export function useSetDefaultPayoutAccount() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: number) => financeApi.setDefaultPayoutAccount(id),
    onSuccess: () => qc.invalidateQueries({ queryKey: financeKeys.all }),
  });
}
