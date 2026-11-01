"use client";

import * as React from "react";
import { Eye, EyeOff, Lock } from "lucide-react";
import { useTranslation } from "react-i18next";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import { PASSWORD_SPECIAL_CHARS } from "@/lib/zod/auth.schema";

type PasswordInputProps = Omit<React.ComponentProps<typeof Input>, "type"> & {
  /** Show the lock icon on the left (auth pages). */
  withIcon?: boolean;
};

/** Password field with a show/hide toggle. */
export const PasswordInput = React.forwardRef<HTMLInputElement, PasswordInputProps>(
  function PasswordInput({ className, withIcon = false, ...props }, ref) {
    const [visible, setVisible] = React.useState(false);
    const { t } = useTranslation("auth");

    return (
      <div className="relative">
        {withIcon && (
          <Lock className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400 pointer-events-none" />
        )}
        <Input
          ref={ref}
          type={visible ? "text" : "password"}
          autoComplete={props.autoComplete ?? "new-password"}
          className={cn(withIcon && "pl-9", "pr-10", className)}
          {...props}
        />
        <button
          type="button"
          onClick={() => setVisible((v) => !v)}
          className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-primary transition-colors"
          aria-label={
            visible
              ? t("common_actions.hide_password")
              : t("common_actions.show_password")
          }
          tabIndex={-1}
        >
          {visible ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
        </button>
      </div>
    );
  },
);

/** Short description of the backend password policy. */
export function PasswordPolicyHint({ className }: { className?: string }) {
  const { t } = useTranslation("auth");
  return (
    <p className={cn("text-xs text-muted-foreground", className)}>
      {t("validation.password_policy_hint", { chars: PASSWORD_SPECIAL_CHARS })}
    </p>
  );
}
