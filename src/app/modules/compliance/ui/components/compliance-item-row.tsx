"use client";

import Link from "next/link";
import { useTranslation } from "react-i18next";
import { Building2, Cpu, Lock, MoreVertical, Pencil, Trash2, Truck, User } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { cn } from "@/lib/utils";
import { daysLeftLabel, driverHref, formatDay, truckHref } from "@/app/modules/home/ui/lib/display";
import type { ComplianceEntityType, ComplianceItem } from "../../server/compliance";

const ENTITY_ICON: Record<ComplianceEntityType, React.ComponentType<{ className?: string }>> = {
  truck: Truck,
  driver: User,
  organization: Building2,
  gps_device: Cpu,
};

export function entityHref(type: ComplianceEntityType, id: number): string | null {
  if (type === "truck") return truckHref(id);
  if (type === "driver") return driverHref(id);
  if (type === "gps_device") return `/gps-devices/placeholder?id=${id}`;
  return null;
}

/** Colour by days left: expired → red, ≤ 14 → amber, else neutral. */
export function DaysLeftBadge({ days }: { days: number | null }) {
  const { t } = useTranslation(["dashboard"]);
  const tone =
    days === null
      ? "bg-muted text-muted-foreground"
      : days < 0
        ? "bg-red-100 text-red-700 dark:bg-red-950/50 dark:text-red-300"
        : days <= 14
          ? "bg-amber-100 text-amber-800 dark:bg-amber-950/50 dark:text-amber-300"
          : "bg-emerald-100 text-emerald-800 dark:bg-emerald-950/50 dark:text-emerald-300";
  return (
    <span className={cn("inline-flex shrink-0 items-center rounded-full px-2 py-0.5 text-[11px] font-semibold", tone)}>
      {daysLeftLabel(t, days)}
    </span>
  );
}

export function ComplianceItemRow({
  item,
  onEdit,
  onDelete,
  showEntity = true,
}: {
  item: ComplianceItem;
  onEdit?: (item: ComplianceItem) => void;
  onDelete?: (item: ComplianceItem) => void;
  showEntity?: boolean;
}) {
  const { t } = useTranslation(["compliance"]);
  const Icon = ENTITY_ICON[item.entity_type] ?? Building2;
  const href = entityHref(item.entity_type, item.entity_id);
  const synced = item.source !== "manual";
  const entityText =
    item.entity_label || `${t(`compliance:entity_types.${item.entity_type}`)} #${item.entity_id}`;

  return (
    <li className="flex items-center gap-3 px-3 py-2.5">
      <div className="rounded-lg bg-muted p-2 shrink-0">
        <Icon className="h-4 w-4 text-muted-foreground" />
      </div>
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-medium">
          {item.title || t(`compliance:item_types.${item.item_type}`)}
          {item.title && (
            <span className="ml-1 text-xs font-normal text-muted-foreground">
              · {t(`compliance:item_types.${item.item_type}`)}
            </span>
          )}
        </p>
        <p className="flex flex-wrap items-center gap-x-2 text-[11px] text-muted-foreground">
          {showEntity &&
            (href ? (
              <Link href={href} className="truncate hover:underline">
                {entityText}
              </Link>
            ) : (
              <span className="truncate">{entityText}</span>
            ))}
          <span>{t("compliance:list.expires", { date: formatDay(item.expires_at) })}</span>
          {item.reference_number && <span className="font-mono">{item.reference_number}</span>}
          {synced && (
            <span className="inline-flex items-center gap-0.5" title={t("compliance:list.synced_hint")}>
              <Lock className="h-3 w-3" />
              {t(`compliance:sources.${item.source}`)}
            </span>
          )}
        </p>
      </div>
      <DaysLeftBadge days={item.days_left} />
      {!synced && (onEdit || onDelete) && (
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="ghost" size="icon-sm" aria-label={t("compliance:list.actions")}>
              <MoreVertical className="h-4 w-4" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            {onEdit && (
              <DropdownMenuItem onClick={() => onEdit(item)}>
                <Pencil className="mr-2 h-4 w-4" />
                {t("compliance:list.edit")}
              </DropdownMenuItem>
            )}
            {onDelete && (
              <DropdownMenuItem onClick={() => onDelete(item)} className="text-destructive focus:text-destructive">
                <Trash2 className="mr-2 h-4 w-4" />
                {t("compliance:list.delete")}
              </DropdownMenuItem>
            )}
          </DropdownMenuContent>
        </DropdownMenu>
      )}
    </li>
  );
}
