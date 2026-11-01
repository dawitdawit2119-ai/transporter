"use client";

import type { ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { AlertTriangle, CloudOff, Inbox, RotateCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";

/** Shown in place of a dashboard section the backend returned as null. */
export function SectionUnavailable({ className }: { className?: string }) {
  const { t } = useTranslation("dashboard");
  return (
    <div
      className={cn(
        "flex items-center gap-2 rounded-lg border border-dashed border-border/70 px-3 py-4 text-xs text-muted-foreground",
        className,
      )}
    >
      <CloudOff className="h-4 w-4 shrink-0" aria-hidden />
      <span>{t("ui.unavailable")}</span>
    </div>
  );
}

export function ErrorState({
  message,
  onRetry,
  className,
}: {
  message?: string;
  onRetry?: () => void;
  className?: string;
}) {
  const { t } = useTranslation("dashboard");
  return (
    <div
      role="alert"
      className={cn(
        "flex flex-col items-center justify-center gap-3 rounded-lg border border-destructive/30 bg-destructive/5 px-4 py-8 text-center",
        className,
      )}
    >
      <AlertTriangle className="h-8 w-8 text-destructive/80" aria-hidden />
      <p className="text-sm font-medium">{t("ui.load_failed")}</p>
      {message && <p className="text-xs text-muted-foreground max-w-sm break-words">{message}</p>}
      {onRetry && (
        <Button variant="outline" size="sm" onClick={onRetry} className="gap-2">
          <RotateCw className="h-3.5 w-3.5" />
          {t("ui.retry")}
        </Button>
      )}
    </div>
  );
}

export function EmptyState({
  title,
  description,
  icon,
  action,
  className,
}: {
  title: string;
  description?: string;
  icon?: ReactNode;
  action?: ReactNode;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "flex flex-col items-center justify-center rounded-lg border border-dashed border-border/60 px-4 py-10 text-center",
        className,
      )}
    >
      <div className="mb-3 text-muted-foreground/50">{icon ?? <Inbox className="h-10 w-10" aria-hidden />}</div>
      <p className="text-sm font-medium">{title}</p>
      {description && <p className="mt-1 text-xs text-muted-foreground max-w-sm">{description}</p>}
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

export function ListSkeleton({ rows = 3, className }: { rows?: number; className?: string }) {
  return (
    <div className={cn("space-y-3", className)}>
      {Array.from({ length: rows }).map((_, i) => (
        <Skeleton key={i} className="h-16 w-full rounded-lg" />
      ))}
    </div>
  );
}

/** Simple prev / next pager for paginated lists. */
export function Pager({
  page,
  pages,
  onChange,
  disabled,
}: {
  page: number;
  pages: number;
  onChange: (page: number) => void;
  disabled?: boolean;
}) {
  const { t } = useTranslation("dashboard");
  if (pages <= 1) return null;
  return (
    <div className="flex items-center justify-between gap-2 pt-2">
      <Button variant="outline" size="sm" disabled={disabled || page <= 1} onClick={() => onChange(page - 1)}>
        {t("ui.prev")}
      </Button>
      <span className="text-xs text-muted-foreground">{t("ui.page_of", { page, pages })}</span>
      <Button variant="outline" size="sm" disabled={disabled || page >= pages} onClick={() => onChange(page + 1)}>
        {t("ui.next")}
      </Button>
    </div>
  );
}

/** Lightweight segmented tabs (this project has no shadcn Tabs). */
export function SegmentedTabs<T extends string>({
  value,
  onChange,
  options,
  className,
}: {
  value: T;
  onChange: (v: T) => void;
  options: { value: T; label: ReactNode }[];
  className?: string;
}) {
  return (
    <div
      role="tablist"
      className={cn("flex w-full gap-1 overflow-x-auto rounded-lg bg-muted p-1 sm:w-auto sm:inline-flex", className)}
    >
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          role="tab"
          aria-selected={value === o.value}
          onClick={() => onChange(o.value)}
          className={cn(
            "flex-1 whitespace-nowrap rounded-md px-3 py-1.5 text-xs font-medium transition-colors sm:flex-none",
            value === o.value
              ? "bg-background text-foreground shadow-sm"
              : "text-muted-foreground hover:text-foreground",
          )}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}
