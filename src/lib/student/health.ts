import { ApplicationStatus, DeficiencyStatus, DocumentStatus } from "@prisma/client";

export type ApplicationHealth = "COMPLETE" | "ACTION_NEEDED" | "UNDER_REVIEW" | "DECISION_AVAILABLE";
export type AttentionReason = { kind: "DOCUMENT" | "DEFICIENCY" | "REVIEW"; title: string; detail: string };

type Input = { status: ApplicationStatus; requiredDocuments: Array<{ id: string; name: string; isMandatory: boolean }>; uploadedDocuments: Array<{ requiredDocumentId: string | null; status: DocumentStatus; originalFileName: string }>; deficiencies: Array<{ status: DeficiencyStatus; title: string; message: string }>; acceptedFlags: Array<{ code: string; field: string | null; message: string }> };

export function evaluateApplicationHealth(input: Input): { health: ApplicationHealth; reasons: AttentionReason[] } {
  if (([ApplicationStatus.SELECTED, ApplicationStatus.WAITLISTED, ApplicationStatus.REJECTED] as ApplicationStatus[]).includes(input.status)) return { health: "DECISION_AVAILABLE", reasons: [] };
  const reasons: AttentionReason[] = [];
  for (const required of input.requiredDocuments.filter((document) => document.isMandatory)) {
    const document = input.uploadedDocuments.find((uploaded) => uploaded.requiredDocumentId === required.id);
    if (!document) reasons.push({ kind: "DOCUMENT", title: `${required.name} is missing`, detail: "Upload this required document so the application can move forward." });
    else if (([DocumentStatus.EXPIRED, DocumentStatus.DEFICIENT, DocumentStatus.REJECTED] as DocumentStatus[]).includes(document.status)) reasons.push({ kind: "DOCUMENT", title: `${required.name} needs attention`, detail: document.status === DocumentStatus.EXPIRED ? "The uploaded document has expired. Upload a current version." : "An officer needs an updated or clearer version of this document." });
  }
  for (const deficiency of input.deficiencies.filter((item) => item.status === DeficiencyStatus.OPEN)) reasons.push({ kind: "DEFICIENCY", title: deficiency.title, detail: deficiency.message });
  for (const flag of input.acceptedFlags) reasons.push({ kind: "REVIEW", title: flag.field ? `${flag.field}: clarification requested` : "Document clarification requested", detail: flag.message });
  if (reasons.length) return { health: "ACTION_NEEDED", reasons };
  if (input.status === ApplicationStatus.DRAFT || input.status === ApplicationStatus.ACTIVE_FELLOWSHIP) return { health: "COMPLETE", reasons: [] };
  return { health: "UNDER_REVIEW", reasons: [] };
}
