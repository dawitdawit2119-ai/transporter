"use client";

import { useState } from "react";
import { useTranslation } from "react-i18next";
import { AlertOctagon, CalendarCheck2, CalendarClock, Loader2, Plus, RotateCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { NativeSelect } from "@/app/modules/home/ui/components/form-bits";
import {
  EmptyState,
  ErrorState,
  ListSkeleton,
  Pager,
  SegmentedTabs,
} from "@/app/modules/home/ui/components/state-blocks";
import { formatDay } from "@/app/modules/home/ui/lib/display";
import {
  COMPLIANCE_ENTITY_TYPES,
  COMPLIANCE_ITEM_TYPES,
  useComplianceCalendar,
  useComplianceItems,
  type ComplianceItem,
} from "../../server/compliance";
import { ComplianceItemDialog } from "../components/compliance-item-dialog";
import { ComplianceItemRow } from "../components/compliance-item-row";
import { DeleteComplianceItemDialog } from "../components/delete-compliance-item-dialog";

const WINDOWS = [30, 60, 90, 180, 365] as const;

function Filters({
  entityType,
  itemType,
  onEntity,
  onItem,
  children,
}: {
  entityType: string;
  itemType: string;
  onEntity: (v: string) => void;
  onItem: (v: string) => void;
  children?: React.ReactNode;
}) {
  const { t } = useTranslation("compliance");
  return (
    <div className="grid grid-cols-2 gap-2 sm:flex sm:flex-wrap sm:items-center">
      {children}
      <NativeSelect
        aria-label={t("filters.entity")}
        value={entityType}
        onChange={(e) => onEntity(e.target.value)}
        className="h-8 text-xs sm:w-40"
      >
        <option value="">{t("filters.all_entities")}</option>
        {COMPLIANCE_ENTITY_TYPES.map((e) => (
          <option key={e} value={e}>
            {t(`entity_types.${e}`)}
          </option>
        ))}
      </NativeSelect>
      <NativeSelect
        aria-label={t("filters.item_type")}
        value={itemType}
        onChange={(e) => onItem(e.target.value)}
        className="h-8 text-xs sm:w-48"
      >
        <option value="">{t("filters.all_types")}</option>
        {COMPLIANCE_ITEM_TYPES.map((it) => (
          <option key={it} value={it}>
            {t(`item_types.${it}`)}
          </option>
        ))}
      </NativeSelect>
    </div>
  );
}

function ItemList({
  items,
  onEdit,
  onDelete,
}: {
  items: ComplianceItem[];
  onEdit: (i: ComplianceItem) => void;
  onDelete: (i: ComplianceItem) => void;
}) {
  return (
    <ul className="divide-y rounded-lg border">
      {items.map((i) => (
        <ComplianceItemRow key={i.id} item={i} onEdit={onEdit} onDelete={onDelete} />
      ))}
    </ul>
  );
}

function CalendarTab({ onEdit, onDelete }: { onEdit: (i: ComplianceItem) => void; onDelete: (i: ComplianceItem) => void }) {
  const { t } = useTranslation("compliance");
  const [windowDays, setWindowDays] = useState<number>(60);
  const [entityType, setEntityType] = useState("");
  const [itemType, setItemType] = useState("");
  const { data, isLoading, isError, error, refetch, isFetching } = useComplianceCalendar({
    window_days: windowDays,
    entity_type: entityType || undefined,
    item_type: itemType || undefined,
  });

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <Filters entityType={entityType} itemType={itemType} onEntity={setEntityType} onItem={setItemType}>
          <NativeSelect
            aria-label={t("filters.window")}
            value={String(windowDays)}
            onChange={(e) => setWindowDays(Number(e.target.value))}
            className="col-span-2 h-8 text-xs sm:w-40"
          >
            {WINDOWS.map((w) => (
              <option key={w} value={w}>
                {t("filters.next_days", { count: w })}
              </option>
            ))}
          </NativeSelect>
        </Filters>
        <div className="flex items-center gap-2 text-[11px] text-muted-foreground">
          {data && <span>{t("calendar.as_of", { date: formatDay(data.as_of) })}</span>}
          <Button variant="ghost" size="icon-sm" aria-label={t("calendar.refresh")} onClick={() => refetch()} disabled={isFetching}>
            {isFetching ? <Loader2 className="h-4 w-4 animate-spin" /> : <RotateCw className="h-4 w-4" />}
          </Button>
        </div>
      </div>

      {isLoading ? (
        <ListSkeleton rows={4} />
      ) : isError || !data ? (
        <ErrorState message={error instanceof Error ? error.message : undefined} onRetry={() => refetch()} />
      ) : data.overdue.length === 0 && data.upcoming.length === 0 ? (
        <EmptyState
          icon={<CalendarCheck2 className="h-10 w-10" />}
          title={t("calendar.all_clear")}
          description={t("calendar.all_clear_hint", { count: data.window_days })}
        />
      ) : (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          <Card className="gap-0 border-red-200 py-0 dark:border-red-900/60">
            <CardHeader className="p-4 pb-2">
              <CardTitle className="flex items-center gap-2 text-sm text-red-700 dark:text-red-400">
                <AlertOctagon className="h-4 w-4" />
                {t("calendar.overdue", { count: data.overdue.length })}
              </CardTitle>
            </CardHeader>
            <CardContent className="p-4 pt-0">
              {data.overdue.length === 0 ? (
                <p className="text-xs text-muted-foreground">{t("calendar.no_overdue")}</p>
              ) : (
                <>
                  <p className="mb-2 text-[11px] text-red-700/80 dark:text-red-300/80">{t("calendar.overdue_hint")}</p>
                  <ItemList items={data.overdue} onEdit={onEdit} onDelete={onDelete} />
                </>
              )}
            </CardContent>
          </Card>
          <Card className="gap-0 py-0">
            <CardHeader className="p-4 pb-2">
              <CardTitle className="flex items-center gap-2 text-sm">
                <CalendarClock className="h-4 w-4 text-amber-600" />
                {t("calendar.upcoming", { count: data.upcoming.length, days: data.window_days })}
              </CardTitle>
            </CardHeader>
            <CardContent className="p-4 pt-0">
              {data.upcoming.length === 0 ? (
                <p className="text-xs text-muted-foreground">{t("calendar.no_upcoming")}</p>
              ) : (
                <ItemList items={data.upcoming} onEdit={onEdit} onDelete={onDelete} />
              )}
            </CardContent>
          </Card>
        </div>
      )}
    </div>
  );
}

function AllItemsTab({ onEdit, onDelete }: { onEdit: (i: ComplianceItem) => void; onDelete: (i: ComplianceItem) => void }) {
  const { t } = useTranslation("compliance");
  const [page, setPage] = useState(1);
  const [entityType, setEntityType] = useState("");
  const [itemType, setItemType] = useState("");
  const [source, setSource] = useState("");
  const { data, isLoading, isError, error, refetch, isFetching } = useComplianceItems({
    page,
    per_page: 20,
    entity_type: entityType || undefined,
    item_type: itemType || undefined,
    source: source || undefined,
  });

  return (
    <div className="space-y-4">
      <Filters
        entityType={entityType}
        itemType={itemType}
        onEntity={(v) => {
          setEntityType(v);
          setPage(1);
        }}
        onItem={(v) => {
          setItemType(v);
          setPage(1);
        }}
      >
        <NativeSelect
          aria-label={t("filters.source")}
          value={source}
          onChange={(e) => {
            setSource(e.target.value);
            setPage(1);
          }}
          className="col-span-2 h-8 text-xs sm:w-44"
        >
          <option value="">{t("filters.all_sources")}</option>
          {(["manual", "document", "gps_device"] as const).map((s) => (
            <option key={s} value={s}>
              {t(`sources.${s}`)}
            </option>
          ))}
        </NativeSelect>
      </Filters>
      {isLoading ? (
        <ListSkeleton rows={5} />
      ) : isError || !data ? (
        <ErrorState message={error instanceof Error ? error.message : undefined} onRetry={() => refetch()} />
      ) : data.items.length === 0 ? (
        <EmptyState title={t("list.empty")} description={t("list.empty_hint")} />
      ) : (
        <>
          <ItemList items={data.items} onEdit={onEdit} onDelete={onDelete} />
          <Pager page={data.page} pages={data.pages} onChange={setPage} disabled={isFetching} />
        </>
      )}
    </div>
  );
}

export function ComplianceCalendarView() {
  const { t } = useTranslation("compliance");
  const [tab, setTab] = useState<"calendar" | "items">("calendar");
  const [adding, setAdding] = useState(false);
  const [editing, setEditing] = useState<ComplianceItem | null>(null);
  const [deleting, setDeleting] = useState<ComplianceItem | null>(null);

  return (
    <div className="space-y-4 pb-8 animate-in fade-in duration-300">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold tracking-tight">{t("title")}</h1>
          <p className="text-xs sm:text-sm text-muted-foreground">{t("subtitle")}</p>
        </div>
        <Button onClick={() => setAdding(true)} className="gap-2 self-start">
          <Plus className="h-4 w-4" />
          {t("add_item")}
        </Button>
      </div>

      <p className="rounded-lg border border-sky-200 bg-sky-50 px-3 py-2 text-xs text-sky-900 dark:border-sky-900 dark:bg-sky-950/30 dark:text-sky-200">
        {t("explain")}
      </p>

      <SegmentedTabs
        value={tab}
        onChange={setTab}
        options={[
          { value: "calendar", label: t("tabs.calendar") },
          { value: "items", label: t("tabs.items") },
        ]}
      />

      {tab === "calendar" ? (
        <CalendarTab onEdit={setEditing} onDelete={setDeleting} />
      ) : (
        <AllItemsTab onEdit={setEditing} onDelete={setDeleting} />
      )}

      <ComplianceItemDialog
        open={adding || !!editing}
        onOpenChange={(o) => {
          if (!o) {
            setAdding(false);
            setEditing(null);
          }
        }}
        item={editing}
      />
      <DeleteComplianceItemDialog item={deleting} onClose={() => setDeleting(null)} />
    </div>
  );
}
