"use client";

import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Star } from "lucide-react";
import { cn } from "@/lib/utils";

export function StarDisplay({
  value,
  size = "sm",
  className,
}: {
  value: number | null | undefined;
  size?: "sm" | "md";
  className?: string;
}) {
  const v = value ?? 0;
  const px = size === "md" ? "h-5 w-5" : "h-3.5 w-3.5";
  return (
    <span className={cn("inline-flex items-center gap-0.5", className)} aria-label={`${v.toFixed(1)} / 5`}>
      {[1, 2, 3, 4, 5].map((i) => {
        const fill = Math.max(0, Math.min(1, v - (i - 1)));
        return (
          <span key={i} className={cn("relative inline-block", px)} aria-hidden>
            <Star className={cn("absolute inset-0 text-muted-foreground/30", px)} />
            <span className="absolute inset-0 overflow-hidden" style={{ width: `${fill * 100}%` }}>
              <Star className={cn("fill-amber-400 text-amber-400", px)} />
            </span>
          </span>
        );
      })}
    </span>
  );
}

/** 1–5 star picker with large touch targets. */
export function StarRatingInput({
  value,
  onChange,
  disabled,
}: {
  value: number;
  onChange: (v: number) => void;
  disabled?: boolean;
}) {
  const { t } = useTranslation("dashboard");
  const [hover, setHover] = useState(0);
  const shown = hover || value;
  return (
    <div className="flex flex-col gap-1">
      <div className="flex items-center gap-1" role="radiogroup" aria-label={t("ratings.stars_label")} onMouseLeave={() => setHover(0)}>
        {[1, 2, 3, 4, 5].map((i) => (
          <button
            key={i}
            type="button"
            role="radio"
            aria-checked={value === i}
            aria-label={t("ratings.star_n", { count: i })}
            disabled={disabled}
            onMouseEnter={() => setHover(i)}
            onClick={() => onChange(i)}
            className="p-1.5 rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-50"
          >
            <Star
              className={cn("h-8 w-8 transition-colors", i <= shown ? "fill-amber-400 text-amber-400" : "text-muted-foreground/40")}
            />
          </button>
        ))}
      </div>
      <span className="text-xs text-muted-foreground h-4">{shown ? t(`ratings.star_label.${shown}`) : ""}</span>
    </div>
  );
}
