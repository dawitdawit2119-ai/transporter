"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { driverKeys } from "../query-keys";
import { driverDocumentSchema } from "@/lib/zod/driver/driver-document.schema";
import type { DriverDocument } from "../types";
import { authFetch, toApiError, tokenStorage } from "@/lib/api-client";
import { appendDeclaredFields } from "@/components/verification/api";
import i18n from "@/i18n";

const API_BASE = process.env.NEXT_PUBLIC_API_URL!;

function getAuthHeaders(): Record<string, string> {
  const token = tokenStorage.getAccessToken();
  return {
    "Accept-Language": i18n.language || "en",
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
  };
}

type UpdateInput = {
  documentId: number;
  document_type?: DriverDocument["document_type"];
  file?: File;
  /** Contract §2 declared fields (sent as one JSON multipart field). */
  declared_fields?: Record<string, unknown>;
};

export function useUpdateDriverDocument(driverId: number) {
  const qc = useQueryClient();

  return useMutation<DriverDocument, unknown, UpdateInput>({
    mutationFn: async ({ documentId, document_type, file, declared_fields }) => {
      const formData = new FormData();

      if (document_type) formData.append("document_type", document_type);
      if (file) formData.append("file", file);
      appendDeclaredFields(formData, declared_fields);

      const res = await authFetch(
        `${API_BASE}/driver/${driverId}/documents/${documentId}`,
        {
          method: "PATCH",
          headers: getAuthHeaders(),
          credentials: "include",
          body: formData,
        },
      );

      if (!res.ok) throw await toApiError(res);

      const body = (await res.json()) as Record<string, unknown>;
      const doc =
        body && typeof body === "object" && body.result && typeof body.result === "object"
          ? body.result
          : body;
      return driverDocumentSchema.parse(doc);
    },

    onSuccess: (updatedDoc) => {
      qc.invalidateQueries({ queryKey: driverKeys.documents(driverId) });
      qc.setQueryData(
        driverKeys.documents(driverId),
        (old: DriverDocument[] = []) =>
          old.map((doc) => (doc.id === updatedDoc.id ? updatedDoc : doc)),
      );
    },
  });
}
