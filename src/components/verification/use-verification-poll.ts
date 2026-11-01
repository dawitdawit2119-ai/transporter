"use client";

import { useEffect, useRef } from "react";
import {
  useQuery,
  useQueryClient,
  type QueryKey,
} from "@tanstack/react-query";
import { fetchSubjectVerification } from "./api";
import {
  verificationChecksPending,
  type VerificationSubjectType,
  type VerificationSummary,
} from "./types";

/** Backoff between polls; the sum is ~30 s, after which we stop. */
const POLL_DELAYS_MS = [2000, 3000, 5000, 8000, 12000];

interface UseVerificationPollOptions {
  subjectType: VerificationSubjectType;
  subjectId: number | string | null | undefined;
  /** Summary returned by the upload response (may be missing on old backends). */
  initial?: VerificationSummary | null;
  /** Changes on every upload so a re-upload of the same subject polls afresh. */
  nonce?: string | number;
  enabled?: boolean;
  /** Queries to refresh once the checks have run (e.g. the document list). */
  invalidateKeys?: QueryKey[];
}

/**
 * After an upload: if the checks haven't run yet, poll
 * GET /verifications/subject/{type}/{id} with backoff for ~30 s.
 */
export function useVerificationPoll({
  subjectType,
  subjectId,
  initial,
  nonce,
  enabled = true,
  invalidateKeys,
}: UseVerificationPollOptions) {
  const queryClient = useQueryClient();
  const initialPending = verificationChecksPending(initial);
  const shouldPoll = enabled && subjectId != null && initialPending;

  const queryKey = ["verification-subject", subjectType, subjectId, nonce];
  const query = useQuery({
    queryKey,
    queryFn: () => fetchSubjectVerification(subjectType, subjectId!),
    enabled: shouldPoll,
    retry: false,
    staleTime: 0,
    gcTime: 60_000,
    refetchOnWindowFocus: false,
    refetchInterval: (q) => {
      if (q.state.status === "error") return false;
      const data = q.state.data;
      if (data === null) return false; // no record / endpoint not available
      if (data && !verificationChecksPending(data)) return false;
      const attempt = q.state.dataUpdateCount; // ≥ 1 after the first fetch
      return attempt >= 1 && attempt <= POLL_DELAYS_MS.length
        ? POLL_DELAYS_MS[attempt - 1]
        : false;
    },
  });

  const polled = query.data ?? null;
  const verification = polled ?? initial ?? null;
  const pending = verificationChecksPending(verification);
  // The fetch count lives on the cached query state, not on the observer result.
  const fetchCount = queryClient.getQueryState(queryKey)?.dataUpdateCount ?? 0;
  const exhausted =
    query.isError ||
    query.data === null ||
    fetchCount > POLL_DELAYS_MS.length;
  const isPolling = shouldPoll && pending && !exhausted;
  const timedOut = shouldPoll && pending && exhausted;

  // Refresh lists once (when the checks finished during polling).
  const invalidated = useRef(false);
  const keysJson = JSON.stringify(invalidateKeys ?? []);
  useEffect(() => {
    invalidated.current = false;
  }, [nonce]);
  useEffect(() => {
    if (!shouldPoll || pending || !polled || invalidated.current) return;
    invalidated.current = true;
    for (const key of JSON.parse(keysJson) as QueryKey[]) {
      queryClient.invalidateQueries({ queryKey: key });
    }
  }, [shouldPoll, pending, polled, keysJson, queryClient]);

  return { verification, isPolling, timedOut };
}
