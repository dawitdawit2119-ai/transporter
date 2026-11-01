"use client";

import { useTranslation } from "react-i18next";
import { toast } from "sonner";
import { Download, FileArchive, FileText, Loader2 } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import {
  useDownloadShipVault,
  useShipVault,
} from "@/app/modules/shipments/server/hooks/use-trip";
import { errorMessage } from "@/app/modules/shipments/server/lib/action-error";
import { documentTypeLabelKey } from "@/app/modules/shipments/server/lib/delivery-requirements";

/** Document vault for a ship: the transporter sees only their own items' documents. */
export function ShipDocumentsVaultCard({ shipId }: { shipId: number | string }) {
  const { t } = useTranslation(["trips"]);
  const { data, isLoading, isError } = useShipVault(shipId);
  const download = useDownloadShipVault();
  const items = data?.items ?? [];

  const handleDownload = () => {
    const root = data?.tracking_number || `ship_${shipId}`;
    download.mutate(
      { shipId, fileName: `${root}_documents.zip` },
      {
        onSuccess: () => toast.success(t("trips:vault.downloaded")),
        onError: (err) => toast.error(errorMessage(err, t("trips:trip.errors.generic"))),
      },
    );
  };

  return (
    <Card className="border border-border bg-card">
      <CardHeader className="pb-2">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div>
            <CardTitle className="flex items-center gap-2 text-sm font-semibold">
              <FileArchive className="h-4 w-4 text-orange-600" />
              {t("trips:vault.title")}
            </CardTitle>
            <p className="text-xs text-muted-foreground mt-0.5">{t("trips:vault.description")}</p>
          </div>
          {items.length > 0 && (
            <Button size="sm" variant="outline" onClick={handleDownload} disabled={download.isPending}>
              {download.isPending ? (
                <Loader2 className="h-3.5 w-3.5 mr-1.5 animate-spin" />
              ) : (
                <Download className="h-3.5 w-3.5 mr-1.5" />
              )}
              {download.isPending ? t("trips:vault.downloading") : t("trips:vault.download_zip")}
            </Button>
          )}
        </div>
      </CardHeader>
      <CardContent>
        {isLoading ? (
          <Skeleton className="h-12 w-full" />
        ) : isError ? (
          <p className="text-sm text-muted-foreground">{t("trips:vault.unavailable")}</p>
        ) : items.length === 0 ? (
          <p className="text-sm text-muted-foreground">{t("trips:vault.empty")}</p>
        ) : (
          <>
            <p className="text-[11px] text-muted-foreground mb-1">
              {t("trips:vault.files", { count: items.length })}
            </p>
            <ul className="divide-y divide-border">
              {items.map((entry) => {
                const typeKey = documentTypeLabelKey(entry.document_type);
                return (
                  <li key={`${entry.category}-${entry.document_id}`} className="flex items-center gap-2 py-2">
                    <FileText className="h-4 w-4 text-muted-foreground shrink-0" />
                    <div className="min-w-0 flex-1">
                      <p className="text-xs font-medium truncate">{entry.file.split("/").pop()}</p>
                      <p className="text-[10px] text-muted-foreground">
                        {t(`trips:vault.category.${entry.category}`, { defaultValue: entry.category })} ·{" "}
                        {typeKey.startsWith("trips:")
                          ? t(typeKey, { container: "" }).replace(/\s—\s*$/, "")
                          : entry.document_type.replace(/_/g, " ")}
                      </p>
                    </div>
                  </li>
                );
              })}
            </ul>
          </>
        )}
      </CardContent>
    </Card>
  );
}
