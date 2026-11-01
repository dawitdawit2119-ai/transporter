"use client";

import { useState } from "react";
import { useTranslation } from "react-i18next";
import { toast } from "sonner";
import { Loader2, Star } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { cn } from "@/lib/utils";
import { isApiError } from "@/app/modules/home/server/api-fetch";
import { Textarea } from "@/app/modules/home/ui/components/form-bits";
import { NEGATIVE_TAGS, SHIPPER_TAGS, useCreateRating } from "../../server/ratings";
import { StarRatingInput } from "./stars";

/**
 * Rate the shipper of one of my delivered ship items (1–5 stars, tags, comment).
 * Shows a "Rated" state after success or when the backend says it was already rated.
 */
export function RateShipperButton({
  shipItemId,
  shipperName,
  trackingNumber,
  size = "sm",
  className,
  onRated,
}: {
  shipItemId: number;
  shipperName?: string | null;
  trackingNumber?: string | null;
  size?: "sm" | "default";
  className?: string;
  onRated?: () => void;
}) {
  const { t } = useTranslation(["dashboard"]);
  const create = useCreateRating();
  const [open, setOpen] = useState(false);
  const [done, setDone] = useState(false);
  const [stars, setStars] = useState(0);
  const [tags, setTags] = useState<string[]>([]);
  const [comment, setComment] = useState("");
  const [error, setError] = useState<string | null>(null);

  const toggleTag = (tag: string) =>
    setTags((prev) => (prev.includes(tag) ? prev.filter((x) => x !== tag) : [...prev, tag]));

  const submit = () => {
    if (stars < 1) {
      setError(t("dashboard:ratings.pick_stars"));
      return;
    }
    setError(null);
    create.mutate(
      { ship_item_id: shipItemId, stars, tags, comment: comment.trim() || null },
      {
        onSuccess: () => {
          toast.success(t("dashboard:ratings.thanks"));
          setDone(true);
          setOpen(false);
          onRated?.();
        },
        onError: (e) => {
          if (isApiError(e) && e.code === "RATING_ALREADY_EXISTS") {
            toast.info(t("dashboard:ratings.already"));
            setDone(true);
            setOpen(false);
            onRated?.();
          } else if (isApiError(e) && e.code === "SHIP_ITEM_NOT_DELIVERED") {
            setError(t("dashboard:ratings.not_delivered"));
          } else setError(e.message);
        },
      },
    );
  };

  if (done) {
    return (
      <span className={cn("inline-flex items-center gap-1 text-xs font-medium text-emerald-700 dark:text-emerald-400", className)}>
        <Star className="h-3.5 w-3.5 fill-current" />
        {t("dashboard:ratings.rated")}
      </span>
    );
  }

  return (
    <>
      <Button size={size} variant="outline" className={cn("gap-1.5", className)} onClick={() => setOpen(true)}>
        <Star className="h-4 w-4 text-amber-500" />
        {t("dashboard:ratings.rate_shipper")}
      </Button>
      <Dialog open={open} onOpenChange={(o) => !create.isPending && setOpen(o)}>
        <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-md">
          <DialogHeader>
            <DialogTitle>{t("dashboard:ratings.dialog_title", { name: shipperName || t("dashboard:ratings.the_shipper") })}</DialogTitle>
            <DialogDescription>
              {trackingNumber
                ? t("dashboard:ratings.dialog_subtitle_tn", { tn: trackingNumber })
                : t("dashboard:ratings.dialog_subtitle")}
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <StarRatingInput value={stars} onChange={setStars} disabled={create.isPending} />
            <div>
              <p className="mb-2 text-xs font-medium">{t("dashboard:ratings.tags_label")}</p>
              <div className="flex flex-wrap gap-1.5">
                {SHIPPER_TAGS.map((tag) => {
                  const on = tags.includes(tag);
                  const negative = NEGATIVE_TAGS.has(tag);
                  return (
                    <button
                      key={tag}
                      type="button"
                      aria-pressed={on}
                      disabled={create.isPending}
                      onClick={() => toggleTag(tag)}
                      className={cn(
                        "rounded-full border px-3 py-1.5 text-xs transition-colors",
                        on
                          ? negative
                            ? "border-red-300 bg-red-50 text-red-800 dark:border-red-800 dark:bg-red-950/40 dark:text-red-200"
                            : "border-emerald-300 bg-emerald-50 text-emerald-800 dark:border-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-200"
                          : "border-border text-muted-foreground hover:bg-muted",
                      )}
                    >
                      {t(`dashboard:ratings.tags.${tag}`)}
                    </button>
                  );
                })}
              </div>
            </div>
            <div>
              <label htmlFor={`rate-comment-${shipItemId}`} className="mb-1 block text-xs font-medium">
                {t("dashboard:ratings.comment_label")}
              </label>
              <Textarea
                id={`rate-comment-${shipItemId}`}
                rows={3}
                maxLength={1000}
                value={comment}
                disabled={create.isPending}
                placeholder={t("dashboard:ratings.comment_ph")}
                onChange={(e) => setComment(e.target.value)}
              />
              <p className="mt-1 text-right text-[10px] text-muted-foreground">{comment.length}/1000</p>
            </div>
            {error && (
              <p className="text-xs text-destructive" role="alert">
                {error}
              </p>
            )}
          </div>
          <DialogFooter className="flex-col-reverse gap-2 sm:flex-row">
            <Button variant="outline" disabled={create.isPending} onClick={() => setOpen(false)}>
              {t("dashboard:ratings.cancel")}
            </Button>
            <Button onClick={submit} disabled={create.isPending} className="gap-2">
              {create.isPending && <Loader2 className="h-4 w-4 animate-spin" />}
              {t("dashboard:ratings.submit")}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
