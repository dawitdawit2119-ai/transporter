import { useMutation } from "@tanstack/react-query";
import { confirmPasswordReset } from "../api/auth.api";
import type { PasswordResetConfirmRequest } from "../types/auth.types";

export function useConfirmPasswordReset() {
  return useMutation({
    mutationFn: (payload: PasswordResetConfirmRequest) =>
      confirmPasswordReset(payload),
  });
}
