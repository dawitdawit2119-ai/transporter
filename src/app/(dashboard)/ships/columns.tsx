"use client";

import { ColumnDef } from "@tanstack/react-table";
import { Ship } from "@/types/ship";
import { Button } from "@/components/ui/button";
import { ArrowUpDown, Eye } from "lucide-react";
import { useRouter } from "next/navigation";
import { ShipStatusBadge } from "@/app/modules/shipments/ui/components/ship-status-badge";
import { useTranslation } from "react-i18next";
import type { TFunction } from "i18next";
import { formatDate } from "@/lib/format";

function ActionCell({ ship }: { ship: Ship }) {
  const router = useRouter();
  const { t } = useTranslation("common");
  return (
    <div className="flex justify-end" onClick={(e) => e.stopPropagation()}>
      <Button
        variant="ghost"
        size="icon"
        className="h-8 w-8 text-muted-foreground hover:text-foreground"
        onClick={(e) => {
          e.stopPropagation();
          router.push(`/ships/placeholder?id=${ship.id}`);
        }}
        title={t("buttons.edit")}
      >
        <Eye className="h-4 w-4" />
      </Button>
    </div>
  );
}

function StatusBadge({ status }: { status: string }) {
  return <ShipStatusBadge status={status} size="sm" />;
}

function formatLocation(s: string) {
  return (s || "-").replace(/_/g, " ").replace(/\b\w/g, (l) => l.toUpperCase());
}

export const getColumns = (t: TFunction): ColumnDef<Ship>[] => [
  {
    accessorKey: "id",
    id: "id",
    enableHiding: false,
    header: t("shipments:columns.shipment_id"),
    cell: ({ row }) => (
      <span className="font-mono text-sm font-bold text-primary">
        #{row.getValue("id")}
      </span>
    ),
  },
  {
    accessorKey: "origin",
    id: "origin",
    header: ({ column }) => (
      <Button
        variant="ghost"
        size="sm"
        className="-ml-3 h-8"
        onClick={() => column.toggleSorting(column.getIsSorted() === "asc")}
      >
        {t("shipments:columns.origin")}
        <ArrowUpDown className="ml-2 h-3.5 w-3.5 opacity-50" />
      </Button>
    ),
    cell: ({ row }) => {
      const origin = formatLocation(row.original.origin);
      const destination = formatLocation(row.original.destination);
      const facility = row.original.pickup_facility?.name;
      return (
        <div className="flex flex-col gap-0.5">
          <span className="text-sm font-medium">
            {origin} → {destination}
          </span>
          {facility && (
            <span className="text-xs text-muted-foreground truncate">
              {facility}
            </span>
          )}
        </div>
      );
    },
  },
  {
    accessorKey: "pickup_date",
    id: "pickup_date",
    header: t("shipments:columns.pickup_date"),
    cell: ({ row }) => (
      <span className="text-sm text-muted-foreground">
        {row.original.pickup_date ? formatDate(row.original.pickup_date) : "—"}
      </span>
    ),
  },
  {
    accessorKey: "delivery_date",
    id: "delivery_date",
    header: t("shipments:columns.delivery_date"),
    cell: ({ row }) => (
      <span className="text-sm text-muted-foreground">
        {row.original.delivery_date ? formatDate(row.original.delivery_date) : "—"}
      </span>
    ),
  },
  {
    accessorKey: "status",
    id: "status",
    header: ({ column }) => (
      <Button
        variant="ghost"
        size="sm"
        className="-ml-3 h-8"
        onClick={() => column.toggleSorting(column.getIsSorted() === "asc")}
      >
        {t("shipments:columns.status")}
        <ArrowUpDown className="ml-2 h-3.5 w-3.5 opacity-50" />
      </Button>
    ),
    cell: ({ row }) => (
      <StatusBadge status={row.getValue("status") as string} />
    ),
  },
  {
    id: "actions",
    enableHiding: false,
    cell: ({ row }) => <ActionCell ship={row.original} />,
  },
];
