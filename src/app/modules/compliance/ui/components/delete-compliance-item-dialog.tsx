"use client";

import { useTranslation } from "react-i18next";
import { toast } from "sonner";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { useDeleteComplianceItem, type ComplianceItem } from "../../server/compliance";
import { complianceErrorMessage } from "./compliance-item-dialog";

export function DeleteComplianceItemDialog({
  item,
  onClose,
}: {
  item: ComplianceItem | null;
  onClose: () => void;
}) {
  const { t } = useTranslation(["compliance"]);
  const del = useDeleteComplianceItem();
  return (
    <AlertDialog open={!!item} onOpenChange={(o) => !o && !del.isPending && onClose()}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>{t("compliance:delete.title")}</AlertDialogTitle>
          <AlertDialogDescription>
            {t("compliance:delete.description", {
              name: item ? item.title || t(`compliance:item_types.${item.item_type}`) : "",
            })}
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel disabled={del.isPending}>{t("compliance:form.cancel")}</AlertDialogCancel>
          <AlertDialogAction
            disabled={del.isPending}
            className="bg-destructive text-white hover:bg-destructive/90"
            onClick={(e) => {
              e.preventDefault();
              if (!item) return;
              del.mutate(item.id, {
                onSuccess: () => {
                  toast.success(t("compliance:delete.done"));
                  onClose();
                },
                onError: (err) => toast.error(complianceErrorMessage(t, err)),
              });
            }}
          >
            {t("compliance:list.delete")}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
