"use client";

import type { ComponentType, ReactNode } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { cn } from "@/lib/utils";
import { SectionUnavailable } from "./state-blocks";

export type Tone = "default" | "good" | "warn" | "bad";

const toneClasses: Record<Tone, { icon: string; bg: string }> = {
  default: { icon: "text-green-800 dark:text-green-300", bg: "bg-green-100 dark:bg-green-900/50" },
  good: { icon: "text-emerald-700 dark:text-emerald-300", bg: "bg-emerald-100 dark:bg-emerald-900/50" },
  warn: { icon: "text-amber-700 dark:text-amber-300", bg: "bg-amber-100 dark:bg-amber-900/40" },
  bad: { icon: "text-red-700 dark:text-red-300", bg: "bg-red-100 dark:bg-red-900/40" },
};

export function KpiCard({
  title,
  value,
  hint,
  icon: Icon,
  tone = "default",
  unavailable,
  children,
  onClick,
  className,
}: {
  title: string;
  value?: ReactNode;
  hint?: ReactNode;
  icon: ComponentType<{ className?: string }>;
  tone?: Tone;
  unavailable?: boolean;
  children?: ReactNode;
  onClick?: () => void;
  className?: string;
}) {
  const tc = toneClasses[tone];
  return (
    <Card
      className={cn(
        "overflow-hidden border-border/60 gap-0 py-0",
        onClick && "cursor-pointer transition-colors hover:border-primary/40",
        className,
      )}
      onClick={onClick}
      role={onClick ? "button" : undefined}
      tabIndex={onClick ? 0 : undefined}
      onKeyDown={onClick ? (e) => (e.key === "Enter" || e.key === " ") && onClick() : undefined}
    >
      <CardHeader className="flex flex-row items-center justify-between space-y-0 p-3 pb-1">
        <CardTitle className="text-xs font-medium text-muted-foreground leading-tight">{title}</CardTitle>
        <div className={cn("p-1.5 rounded-md shrink-0", tc.bg)}>
          <Icon className={cn("h-3.5 w-3.5", tc.icon)} />
        </div>
      </CardHeader>
      <CardContent className="p-3 pt-0">
        {unavailable ? (
          <SectionUnavailable className="mt-1 py-2" />
        ) : (
          <>
            <div className="text-lg font-bold tracking-tight tabular-nums break-words">{value}</div>
            {hint && <div className="text-[11px] text-muted-foreground mt-0.5 leading-tight">{hint}</div>}
            {children}
          </>
        )}
      </CardContent>
    </Card>
  );
}

/** Horizontal stacked bar (no chart library). */
export function StackedBar({
  segments,
  className,
}: {
  segments: { value: number; className: string; label: string }[];
  className?: string;
}) {
  const total = segments.reduce((s, x) => s + Math.max(0, x.value), 0);
  return (
    <div className={cn("space-y-1.5", className)}>
      <div className="flex h-2.5 w-full overflow-hidden rounded-full bg-muted" aria-hidden>
        {total > 0 &&
          segments.map((s, i) =>
            s.value > 0 ? (
              <div key={i} className={s.className} style={{ width: `${(s.value / total) * 100}%` }} />
            ) : null,
          )}
      </div>
      <ul className="flex flex-wrap gap-x-3 gap-y-1 text-[11px] text-muted-foreground">
        {segments.map((s, i) => (
          <li key={i} className="flex items-center gap-1">
            <span className={cn("inline-block h-2 w-2 rounded-full", s.className)} aria-hidden />
            {s.label}
          </li>
        ))}
      </ul>
    </div>
  );
}

/** Circular gauge 0..1 drawn with SVG. */
export function Gauge({
  value,
  label,
  size = 72,
  className,
}: {
  value: number | null | undefined;
  label?: string;
  size?: number;
  className?: string;
}) {
  const r = (size - 10) / 2;
  const c = 2 * Math.PI * r;
  const v = value === null || value === undefined ? 0 : Math.max(0, Math.min(1, value));
  const color = v >= 0.85 ? "text-emerald-500" : v >= 0.6 ? "text-amber-500" : "text-red-500";
  return (
    <div className={cn("relative inline-flex items-center justify-center", className)} style={{ width: size, height: size }}>
      <svg width={size} height={size} className="-rotate-90" aria-hidden>
        <circle cx={size / 2} cy={size / 2} r={r} strokeWidth={8} className="fill-none stroke-muted" />
        {value !== null && value !== undefined && (
          <circle
            cx={size / 2}
            cy={size / 2}
            r={r}
            strokeWidth={8}
            strokeLinecap="round"
            className={cn("fill-none stroke-current", color)}
            strokeDasharray={`${c * v} ${c}`}
          />
        )}
      </svg>
      <span className="absolute text-sm font-bold tabular-nums">{label ?? "—"}</span>
    </div>
  );
}
