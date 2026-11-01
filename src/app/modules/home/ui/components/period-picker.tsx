"use client";

import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { isoDay } from "../lib/display";

export type PeriodValue = { date_from: string; date_to: string; preset: number | "custom" };

export function presetPeriod(days: number): PeriodValue {
  const to = new Date();
  const from = new Date();
  from.setDate(to.getDate() - (days - 1));
  return { date_from: isoDay(from), date_to: isoDay(to), preset: days };
}

const PRESETS = [7, 30, 90] as const;

export function PeriodPicker({ value, onChange }: { value: PeriodValue; onChange: (v: PeriodValue) => void }) {
  const { t } = useTranslation("dashboard");
  const [custom, setCustom] = useState(value.preset === "custom");
  const [from, setFrom] = useState(value.date_from);
  const [to, setTo] = useState(value.date_to);
  const invalid = !from || !to || from > to;

  return (
    <div className="flex flex-col gap-2 sm:items-end">
      <div className="flex flex-wrap gap-1.5" role="group" aria-label={t("period.label")}>
        {PRESETS.map((d) => (
          <Button
            key={d}
            type="button"
            size="sm"
            variant={value.preset === d && !custom ? "default" : "outline"}
            className="h-8 px-3 text-xs"
            onClick={() => {
              setCustom(false);
              const p = presetPeriod(d);
              setFrom(p.date_from);
              setTo(p.date_to);
              onChange(p);
            }}
          >
            {t("period.last_days", { count: d })}
          </Button>
        ))}
        <Button
          type="button"
          size="sm"
          variant={custom ? "default" : "outline"}
          className="h-8 px-3 text-xs"
          onClick={() => setCustom(true)}
        >
          {t("period.custom")}
        </Button>
      </div>
      {custom && (
        <form
          className="flex flex-wrap items-center gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            if (!invalid) onChange({ date_from: from, date_to: to, preset: "custom" });
          }}
        >
          <Input
            type="date"
            value={from}
            max={to || undefined}
            onChange={(e) => setFrom(e.target.value)}
            className="h-8 w-[9.5rem] text-xs"
            aria-label={t("period.from")}
          />
          <span className="text-xs text-muted-foreground">–</span>
          <Input
            type="date"
            value={to}
            min={from || undefined}
            max={isoDay(new Date())}
            onChange={(e) => setTo(e.target.value)}
            className="h-8 w-[9.5rem] text-xs"
            aria-label={t("period.to")}
          />
          <Button type="submit" size="sm" className="h-8 text-xs" disabled={invalid}>
            {t("period.apply")}
          </Button>
        </form>
      )}
    </div>
  );
}
