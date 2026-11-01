"use client";

import { useEffect, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { unwrap } from "@/app/modules/shipments/server/lib/action-error";
import { tripKeys } from "@/app/modules/shipments/server/hooks/use-trip";
import {
  telegramUploadsApi,
  type TelegramUploadReview,
  type TelegramUploadsParams,
} from "../api/telegram-uploads.api";

export const telegramUploadKeys = {
  all: ["telegram-uploads"] as const,
  list: (params: TelegramUploadsParams) => [...telegramUploadKeys.all, "list", params] as const,
};

export function useTelegramUploads(params: TelegramUploadsParams = {}) {
  return useQuery({
    queryKey: telegramUploadKeys.list(params),
    queryFn: async () =>
      unwrap(await telegramUploadsApi.list(params), "Failed to load Telegram uploads"),
    refetchInterval: 120_000,
  });
}

/** Number of POD photos from drivers waiting for review (for a badge). */
export function usePendingTelegramUploadsCount() {
  const query = useTelegramUploads({ status: "pending", per_page: 1 });
  return { count: query.data?.total ?? 0, isLoading: query.isLoading };
}

export function useReviewTelegramUpload() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, body }: { id: number; body: TelegramUploadReview }) =>
      unwrap(await telegramUploadsApi.review(id, body), "Failed to review upload"),
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: telegramUploadKeys.all });
      const shipItemId = data?.result?.ship_item_id;
      if (shipItemId) {
        queryClient.invalidateQueries({ queryKey: tripKeys.itemDocuments(shipItemId) });
      }
    },
  });
}

/**
 * Loads the proxied Telegram file as an object URL while `enabled`; revokes it afterwards.
 */
export function useTelegramUploadFile(id: number | null, enabled: boolean) {
  const query = useQuery({
    queryKey: [...telegramUploadKeys.all, "file", id],
    queryFn: async () => telegramUploadsApi.file(id as number),
    enabled: enabled && id != null,
    staleTime: 5 * 60_000,
    retry: false,
  });
  const [url, setUrl] = useState<string | null>(null);

  useEffect(() => {
    if (!query.data) {
      setUrl(null);
      return;
    }
    const objectUrl = URL.createObjectURL(query.data);
    setUrl(objectUrl);
    return () => URL.revokeObjectURL(objectUrl);
  }, [query.data]);

  return { url, blob: query.data, isLoading: query.isLoading, error: query.error };
}
