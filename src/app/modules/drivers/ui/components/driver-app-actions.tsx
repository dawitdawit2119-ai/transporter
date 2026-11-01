"use client";

import { useState } from "react";
import { useTranslation } from "react-i18next";
import type { TFunction } from "i18next";
import { toast } from "sonner";
import { Loader2, LogOut, Smartphone } from "lucide-react";
import { Button } from "@/components/ui/button";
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
import { isApiError } from "@/app/modules/home/server/api-fetch";
import { useInviteDriver, useRevokeDriverSessions } from "../../server/driver-quality";

function inviteError(t: TFunction, err: unknown): string {
  if (isApiError(err)) {
    if (err.status === 429) return t("drivers:app.invite_limit");
    if (err.code === "DRIVER_NOT_ACTIVE") return t("drivers:app.not_active");
    if (err.code === "INVALID_DRIVER_PHONE") return t("drivers:app.invalid_phone");
    if (err.code === "DRIVER_NOT_FOUND") return t("drivers:labels.not_found");
    return err.message;
  }
  return err instanceof Error ? err.message : t("drivers:app.invite_failed");
}

/** "Invite to driver app" (SMS, max 3 per driver per day) + "Sign out everywhere". */
export function DriverAppActions({
  driverId,
  driverName,
  driverStatus,
  layout = "card",
}: {
  driverId: number;
  driverName?: string;
  driverStatus?: string;
  layout?: "card" | "inline";
}) {
  const { t } = useTranslation(["drivers"]);
  const invite = useInviteDriver();
  const revoke = useRevokeDriverSessions();
  const [confirmRevoke, setConfirmRevoke] = useState(false);
  const [sentTo, setSentTo] = useState<string | null>(null);
  const inactive = driverStatus !== undefined && driverStatus !== "active";

  const doInvite = () =>
    invite.mutate(driverId, {
      onSuccess: (r) => {
        setSentTo(r.phone_masked);
        toast.success(t("drivers:app.invite_sent", { phone: r.phone_masked ?? "" }));
      },
      onError: (e) => toast.error(inviteError(t, e)),
    });

  const buttons = (
    <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap">
      <Button
        size="sm"
        className="gap-2"
        disabled={invite.isPending || inactive}
        onClick={doInvite}
        title={inactive ? t("drivers:app.not_active") : undefined}
      >
        {invite.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Smartphone className="h-4 w-4" />}
        {t("drivers:app.invite")}
      </Button>
      <Button
        size="sm"
        variant="outline"
        className="gap-2 text-destructive hover:text-destructive"
        disabled={revoke.isPending}
        onClick={() => setConfirmRevoke(true)}
      >
        {revoke.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <LogOut className="h-4 w-4" />}
        {t("drivers:app.sign_out_everywhere")}
      </Button>
    </div>
  );

  return (
    <>
      {layout === "inline" ? (
        buttons
      ) : (
        <section className="rounded-xl border border-border/50 bg-card shadow-sm overflow-hidden">
          <div className="flex items-center gap-2 border-b border-border/50 bg-muted/30 p-3">
            <div className="rounded-lg bg-emerald-500/10 p-1.5 text-emerald-600">
              <Smartphone className="h-3.5 w-3.5" />
            </div>
            <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              {t("drivers:app.title")}
            </span>
          </div>
          <div className="space-y-3 p-4">
            <p className="text-xs text-muted-foreground">{t("drivers:app.explain")}</p>
            {buttons}
            {inactive && <p className="text-[11px] text-amber-700 dark:text-amber-400">{t("drivers:app.not_active")}</p>}
            {sentTo && <p className="text-[11px] text-emerald-700 dark:text-emerald-400">{t("drivers:app.invite_sent", { phone: sentTo })}</p>}
            <p className="text-[11px] text-muted-foreground">{t("drivers:app.limit_hint")}</p>
          </div>
        </section>
      )}

      <AlertDialog open={confirmRevoke} onOpenChange={(o) => !revoke.isPending && setConfirmRevoke(o)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{t("drivers:app.sign_out_title")}</AlertDialogTitle>
            <AlertDialogDescription>
              {t("drivers:app.sign_out_description", { name: driverName ?? "" })}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={revoke.isPending}>{t("drivers:app.cancel")}</AlertDialogCancel>
            <AlertDialogAction
              disabled={revoke.isPending}
              className="bg-destructive text-white hover:bg-destructive/90"
              onClick={(e) => {
                e.preventDefault();
                revoke.mutate(driverId, {
                  onSuccess: (r) => {
                    toast.success(t("drivers:app.signed_out", { count: r.revoked_refresh_tokens }));
                    setConfirmRevoke(false);
                  },
                  onError: (err) => toast.error(err.message),
                });
              }}
            >
              {t("drivers:app.sign_out_confirm")}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
