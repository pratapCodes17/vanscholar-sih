import type { ApplicationStatus, DocumentStatus } from "@prisma/client";

export const studentApplicationStages: Array<{ key: ApplicationStatus; title: string }> = [
  { key: "DRAFT", title: "Draft" },
  { key: "SUBMITTED", title: "Submitted" },
  { key: "UNDER_VERIFICATION", title: "Verification" },
  { key: "DEFICIENCY_RAISED", title: "Deficiency Raised" },
  { key: "RESUBMITTED", title: "Resubmitted" },
  { key: "UNDER_REVIEW", title: "Review" },
  { key: "SELECTED", title: "Selected / Rejected" },
  { key: "PAYMENT_PROCESSING", title: "Payment / Renewal" },
];

export function checklistState(status: DocumentStatus | undefined) {
  if (!status) return "missing" as const;
  if (status === "EXPIRED") return "expired" as const;
  if (status === "DEFICIENT" || status === "REJECTED") return "attention" as const;
  return "uploaded" as const;
}

export function canEditStudentApplication(status: ApplicationStatus) {
  return status === "DRAFT";
}

export function canUploadStudentDocuments(status: ApplicationStatus) {
  return status === "DRAFT" || status === "DEFICIENCY_RAISED" || status === "RESUBMITTED";
}
