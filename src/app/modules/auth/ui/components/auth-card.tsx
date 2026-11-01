"use client";

import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { useTranslation } from "react-i18next";
import { Card, CardContent } from "@/components/ui/card";
import { LanguageSwitcher } from "@/components/LanguageSwitcher";
import { cn } from "@/lib/utils";

interface AuthCardProps {
  title: string;
  subtitle?: string;
  /** Back link (defaults to the sign-in page). Pass null to hide. */
  backHref?: string | null;
  backLabel?: string;
  /** Wider card for long forms (sign-up). */
  wide?: boolean;
  children: React.ReactNode;
}

/** Card layout shared by the public auth pages (same look as the sign-in page). */
export function AuthCard({
  title,
  subtitle,
  backHref = "/sign-in",
  backLabel,
  wide = false,
  children,
}: AuthCardProps) {
  const { t } = useTranslation("auth");

  return (
    <div className="light-theme-only min-h-screen flex items-center justify-center bg-background text-foreground px-4 sm:px-6 py-6 sm:py-8">
      <div
        className={cn(
          "w-full mx-auto flex flex-col gap-4",
          wide ? "max-w-[450px] sm:max-w-2xl" : "max-w-[450px] sm:max-w-md",
        )}
      >
        <Card className="w-full overflow-hidden border-none shadow-none sm:border sm:shadow-sm bg-white">
          <CardContent className="p-5 sm:p-6 space-y-5">
            {backHref && (
              <Link
                href={backHref}
                className="inline-flex items-center gap-2 text-sm text-primary hover:text-primary/80 font-medium -ml-0.5"
              >
                <ArrowLeft className="h-4 w-4 shrink-0" aria-hidden />
                {backLabel ?? t("forgot_password.back_to_sign_in")}
              </Link>
            )}
            <div className="space-y-1">
              <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-primary">
                {title}
              </h1>
              {subtitle && (
                <p className="text-sm text-muted-foreground">{subtitle}</p>
              )}
            </div>
            {children}
          </CardContent>
        </Card>
        <div className="flex items-center justify-center gap-3">
          <p className="text-center text-xs text-gray-400">
            {t("brand.copyright", { year: new Date().getFullYear() })}
          </p>
          <LanguageSwitcher />
        </div>
      </div>
    </div>
  );
}

/** Centered spinner for Suspense fallbacks of auth pages. */
export function AuthPageFallback() {
  return (
    <div className="light-theme-only min-h-screen flex items-center justify-center bg-background">
      <div className="h-8 w-8 animate-spin rounded-full border-2 border-primary border-t-transparent" />
    </div>
  );
}
