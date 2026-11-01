"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { z } from "zod";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useTranslation } from "react-i18next";
import { toast } from "sonner";
import { Loader2, Mail, ShieldAlert, Trash2, UserPlus } from "lucide-react";

import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { ApiError } from "@/lib/api-client";
import { createTeamInviteSchema } from "@/lib/zod/auth.schema";
import {
  applyFieldErrors,
  getApiErrorMessage,
} from "@/app/modules/auth/lib/auth-errors";
import {
  useInviteTeammate,
  useOnboardingMe,
  useRevokeInvitation,
  useTeamInvitations,
} from "../../server/hooks/use-onboarding";
import type { TeamInvitation } from "../../server/types/onboarding.types";

type Values = z.infer<ReturnType<typeof createTeamInviteSchema>>;

const TEAM_ERROR_KEYS: Record<string, string> = {
  TOO_MANY_INVITATIONS: "onboarding:team.errors.too_many",
  TEAM_LIMIT_REACHED: "onboarding:team.errors.limit",
  NOT_ORGANIZATION_OWNER: "onboarding:team.errors.not_owner",
  ORGANIZATION_PENDING_APPROVAL: "onboarding:team.errors.not_approved",
  INVITATION_NOT_FOUND: "onboarding:team.errors.not_found",
};

/** Owner-only page: invite teammates, list and revoke open invitations. */
export function TeamView() {
  const { t, i18n } = useTranslation(["onboarding", "auth", "common"]);
  const me = useOnboardingMe();
  const isOwner = !!me.data?.is_owner;
  const approved = me.data?.status === "approved";
  const invitations = useTeamInvitations(isOwner && approved);
  const invite = useInviteTeammate();
  const revoke = useRevokeInvitation();
  const [toRevoke, setToRevoke] = useState<TeamInvitation | null>(null);
  const schema = useMemo(() => createTeamInviteSchema(t), [t]);

  const form = useForm<Values>({
    resolver: zodResolver(schema),
    defaultValues: { email: "", first_name: "", last_name: "" },
  });

  const errorText = (err: unknown, fallback: string) => {
    const key =
      err instanceof ApiError && err.code ? TEAM_ERROR_KEYS[err.code] : undefined;
    return key ? t(key) : getApiErrorMessage(err, t, fallback);
  };

  const onInvite = async (v: Values) => {
    try {
      await invite.mutateAsync({
        email: v.email.trim().toLowerCase(),
        first_name: v.first_name.trim() || null,
        last_name: v.last_name.trim() || null,
      });
      toast.success(t("onboarding:team.invite_sent"));
      form.reset();
    } catch (err) {
      if (!applyFieldErrors(err, form.setError, ["email", "first_name", "last_name"])) {
        toast.error(errorText(err, "onboarding:team.invite_failed"));
      }
    }
  };

  const confirmRevoke = async () => {
    if (!toRevoke) return;
    try {
      await revoke.mutateAsync(toRevoke.id);
      toast.success(t("onboarding:team.revoked"));
    } catch (err) {
      toast.error(errorText(err, "onboarding:team.revoke_failed"));
    } finally {
      setToRevoke(null);
    }
  };

  const fmt = (v: string) => {
    const d = new Date(v);
    return Number.isNaN(d.getTime()) ? v : d.toLocaleString(i18n.language);
  };

  if (me.isLoading) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-8 w-48" />
        <Skeleton className="h-48 w-full" />
      </div>
    );
  }

  if (!isOwner || !approved) {
    return (
      <div className="space-y-4">
        <h1 className="text-2xl font-bold tracking-tight">
          {t("onboarding:team.title")}
        </h1>
        <Alert>
          <ShieldAlert className="h-4 w-4" />
          <AlertTitle>
            {!isOwner
              ? t("onboarding:team.owner_only_title")
              : t("onboarding:team.not_approved_title")}
          </AlertTitle>
          <AlertDescription>
            <p>
              {!isOwner
                ? t("onboarding:team.owner_only")
                : t("onboarding:team.errors.not_approved")}
            </p>
            {!approved && (
              <Link
                href="/onboarding"
                className="font-medium text-primary underline underline-offset-2"
              >
                {t("onboarding:banner.view_status")}
              </Link>
            )}
          </AlertDescription>
        </Alert>
      </div>
    );
  }

  const list = invitations.data ?? [];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">
          {t("onboarding:team.title")}
        </h1>
        <p className="text-sm text-muted-foreground">
          {t("onboarding:team.subtitle")}
        </p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-lg flex items-center gap-2">
            <UserPlus className="h-5 w-5 text-primary" />
            {t("onboarding:team.invite_title")}
          </CardTitle>
          <CardDescription>{t("onboarding:team.invite_subtitle")}</CardDescription>
        </CardHeader>
        <CardContent>
          <Form {...form}>
            <form
              onSubmit={form.handleSubmit(onInvite)}
              className="grid gap-4 sm:grid-cols-3"
              noValidate
            >
              <FormField
                control={form.control}
                name="email"
                render={({ field }) => (
                  <FormItem className="sm:col-span-3">
                    <FormLabel required>{t("auth:sign_in.email_label")}</FormLabel>
                    <FormControl>
                      <Input
                        type="email"
                        autoComplete="off"
                        placeholder="name@company.com"
                        {...field}
                      />
                    </FormControl>
                    <FormMessage className="text-xs" />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="first_name"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>{t("onboarding:team.first_name_optional")}</FormLabel>
                    <FormControl>
                      <Input autoComplete="off" {...field} />
                    </FormControl>
                    <FormMessage className="text-xs" />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="last_name"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>{t("onboarding:team.last_name_optional")}</FormLabel>
                    <FormControl>
                      <Input autoComplete="off" {...field} />
                    </FormControl>
                    <FormMessage className="text-xs" />
                  </FormItem>
                )}
              />
              <div className="flex items-end">
                <Button type="submit" className="w-full" disabled={invite.isPending}>
                  {invite.isPending ? (
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  ) : (
                    <Mail className="mr-2 h-4 w-4" />
                  )}
                  {t("onboarding:team.send_invite")}
                </Button>
              </div>
            </form>
          </Form>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-lg">
            {t("onboarding:team.open_invitations")}
          </CardTitle>
          <CardDescription>
            {t("onboarding:team.open_invitations_hint")}
          </CardDescription>
        </CardHeader>
        <CardContent>
          {invitations.isLoading ? (
            <Skeleton className="h-24 w-full" />
          ) : invitations.isError ? (
            <p className="text-sm text-destructive">
              {errorText(invitations.error, "onboarding:team.load_failed")}
            </p>
          ) : list.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              {t("onboarding:team.no_invitations")}
            </p>
          ) : (
            <ul className="divide-y">
              {list.map((inv) => {
                const name = [inv.first_name, inv.last_name]
                  .filter(Boolean)
                  .join(" ");
                return (
                  <li
                    key={inv.id}
                    className="flex flex-col gap-2 py-3 sm:flex-row sm:items-center sm:justify-between"
                  >
                    <div className="min-w-0">
                      <p className="font-medium truncate">{inv.email}</p>
                      <p className="text-xs text-muted-foreground">
                        {name ? `${name} · ` : ""}
                        {t("onboarding:team.expires", { date: fmt(inv.expires_at) })}
                      </p>
                    </div>
                    <Button
                      variant="outline"
                      size="sm"
                      className="text-destructive hover:text-destructive"
                      onClick={() => setToRevoke(inv)}
                    >
                      <Trash2 className="mr-2 h-4 w-4" />
                      {t("onboarding:team.revoke")}
                    </Button>
                  </li>
                );
              })}
            </ul>
          )}
        </CardContent>
      </Card>

      <Dialog
        open={!!toRevoke}
        onOpenChange={(open) => !open && setToRevoke(null)}
      >
        <DialogContent className="sm:max-w-[425px]">
          <DialogHeader>
            <DialogTitle>{t("onboarding:team.revoke_title")}</DialogTitle>
            <DialogDescription>
              {t("onboarding:team.revoke_message", { email: toRevoke?.email ?? "" })}
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setToRevoke(null)}>
              {t("common:buttons.cancel")}
            </Button>
            <Button
              variant="destructive"
              onClick={confirmRevoke}
              disabled={revoke.isPending}
            >
              {revoke.isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              {t("onboarding:team.revoke")}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
