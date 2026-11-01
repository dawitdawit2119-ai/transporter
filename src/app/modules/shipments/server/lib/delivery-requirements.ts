import {
  ShipItemDocumentTypeEnum,
  type Container,
  type ShipItemDocument,
} from "@/types/ship";

/**
 * Documents required before a trip can be marked delivered — mirrors
 * `delivery_requirements()` in platform-backend src/services/ship_item_lifecycle.py:
 *   1. a container interchange document for every returning container (container level)
 *   2. proof of delivery (trip level, i.e. no container)
 *   3. proof of delivery of documents (trip level)
 * Only non-deleted, approved documents count (transporter uploads are approved on upload).
 */
export interface DeliveryRequirement {
  key: string;
  documentType: ShipItemDocumentTypeEnum;
  containerId: number | null;
  containerNumber?: string;
  fulfilled: boolean;
  document?: ShipItemDocument;
}

function isUsable(doc: ShipItemDocument): boolean {
  if (doc.deleted) return false;
  const status = String(doc.status ?? "approved").toLowerCase();
  return status === "approved";
}

export function buildDeliveryRequirements(
  containers: Container[],
  documents: ShipItemDocument[],
): DeliveryRequirement[] {
  const usable = documents
    .filter(isUsable)
    .sort((a, b) => b.id - a.id); // newest first, like the backend

  const find = (type: ShipItemDocumentTypeEnum, containerId: number | null) =>
    usable.find(
      (d) => d.document_type === type && (d.container_id ?? null) === containerId,
    );

  const reqs: DeliveryRequirement[] = [];
  containers
    .filter((c) => c.is_returning)
    .forEach((c) => {
      const doc = find(ShipItemDocumentTypeEnum.CONTAINER_INTERCHANGE_DOCUMENT, c.id);
      reqs.push({
        key: `interchange-${c.id}`,
        documentType: ShipItemDocumentTypeEnum.CONTAINER_INTERCHANGE_DOCUMENT,
        containerId: c.id,
        containerNumber: c.container_number,
        fulfilled: !!doc,
        document: doc,
      });
    });

  [
    ShipItemDocumentTypeEnum.PROOF_OF_DELIVERY,
    ShipItemDocumentTypeEnum.PROOF_OF_DELIVERY_OF_DOCUMENT,
  ].forEach((type) => {
    const doc = find(type, null);
    reqs.push({ key: type, documentType: type, containerId: null, fulfilled: !!doc, document: doc });
  });

  return reqs;
}

/** Translation key (trips namespace) of a delivery document type. */
export function documentTypeLabelKey(type: string): string {
  switch (type) {
    case ShipItemDocumentTypeEnum.PROOF_OF_DELIVERY:
      return "trips:checklist.pod";
    case ShipItemDocumentTypeEnum.PROOF_OF_DELIVERY_OF_DOCUMENT:
      return "trips:checklist.pod_of_document";
    case ShipItemDocumentTypeEnum.CONTAINER_INTERCHANGE_DOCUMENT:
      return "trips:checklist.interchange";
    default:
      return type;
  }
}
