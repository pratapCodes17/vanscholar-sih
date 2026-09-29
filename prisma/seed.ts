import {
  ApplicationStatus,
  AssignmentStage,
  AssignmentStatus,
  DeficiencyStatus,
  DocumentStatus,
  NotificationChannel,
  NotificationStatus,
  PaymentStatus,
  ProgressReportStatus,
  Role,
  RuleOperator,
  SchemeVersionStatus,
  SelectionOutcome,
  VerificationOutcome,
} from "@prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@prisma/client";
import { hash } from "bcryptjs";

const connectionString = process.env.DATABASE_URL;
if (!connectionString) throw new Error("DATABASE_URL must be configured before running the seed.");
const prisma = new PrismaClient({
  adapter: new PrismaPg({ connectionString }),
  // Neon can take longer than Prisma's default transaction window on a cold
  // serverless connection. The demo reset and seed are intentionally atomic.
  transactionOptions: { maxWait: 10_000, timeout: 60_000 },
});

async function resetDevelopmentData() {
  if (process.env.NODE_ENV === "production" && process.env.VANSCHOLAR_ALLOW_DEMO_SEED !== "true") {
    throw new Error("Refusing to reset production data without VANSCHOLAR_ALLOW_DEMO_SEED=true.");
  }

  await prisma.$transaction([
    prisma.auditLog.deleteMany(),
    prisma.assignmentException.deleteMany(),
    prisma.conflictOfInterest.deleteMany(),
    prisma.documentReviewFlag.deleteMany(),
    prisma.notification.deleteMany(),
    prisma.grievanceTicket.deleteMany(),
    prisma.renewalProgressReport.deleteMany(),
    prisma.paymentRecord.deleteMany(),
    prisma.selectionDecision.deleteMany(),
    prisma.officerAssignment.deleteMany(),
    prisma.officerAvailability.deleteMany(),
    prisma.deficiencyRequest.deleteMany(),
    prisma.documentVerificationResult.deleteMany(),
    prisma.uploadedDocument.deleteMany(),
    prisma.applicationStatusHistory.deleteMany(),
    prisma.application.deleteMany(),
    prisma.requiredDocument.deleteMany(),
    prisma.eligibilityRule.deleteMany(),
    prisma.selectionField.deleteMany(),
    prisma.schemeVersionApproval.deleteMany(),
    prisma.schemeWorkflowStage.deleteMany(),
    prisma.schemeVersion.deleteMany(),
    prisma.scholarshipScheme.deleteMany(),
    prisma.studentProfile.deleteMany(),
    prisma.institution.deleteMany(),
    prisma.passwordResetToken.deleteMany(),
    prisma.user.deleteMany(),
  ]);
}

async function main() {
  await resetDevelopmentData();
  const passwordHash = await hash("VanScholarDemo!2026", 12);

  const [admin, supervisor, jharkhandOfficer, odishaOfficer, anjaliUser, tashiUser] = await Promise.all([
    prisma.user.create({ data: { email: "policy.admin@vanscholar.demo", passwordHash, role: Role.MINISTRY_POLICY_ADMIN, firstName: "Meera", lastName: "Ekka", phone: "9000000001", state: "Delhi" } }),
    prisma.user.create({ data: { email: "supervisor@vanscholar.demo", passwordHash, role: Role.SUPERVISOR, firstName: "Arun", lastName: "Tirkey", phone: "9000000002", state: "Jharkhand" } }),
    prisma.user.create({ data: { email: "officer.jh@vanscholar.demo", passwordHash, role: Role.VERIFICATION_OFFICER, firstName: "Kavita", lastName: "Munda", phone: "9000000003", state: "Jharkhand", district: "Ranchi" } }),
    prisma.user.create({ data: { email: "officer.od@vanscholar.demo", passwordHash, role: Role.VERIFICATION_OFFICER, firstName: "Sanjay", lastName: "Majhi", phone: "9000000004", state: "Odisha", district: "Mayurbhanj" } }),
    prisma.user.create({ data: { email: "anjali.student@vanscholar.demo", passwordHash, role: Role.STUDENT, firstName: "Anjali", lastName: "Soren", phone: "9000000011", state: "Jharkhand", district: "Ranchi" } }),
    prisma.user.create({ data: { email: "tashi.student@vanscholar.demo", passwordHash, role: Role.STUDENT, firstName: "Tashi", lastName: "Lepcha", phone: "9000000012", state: "Sikkim", district: "Gangtok" } }),
  ]);

  const [anjali, tashi] = await Promise.all([
    prisma.studentProfile.create({ data: { userId: anjaliUser.id, dateOfBirth: new Date("2001-06-15"), gender: "Female", tribalCommunity: "Santhal", stCertificateNumber: "JH-ST-2018-00482", annualFamilyIncome: "420000", preferredLanguage: "hi", addressLine1: "Harmu Housing Colony", city: "Ranchi", state: "Jharkhand", district: "Ranchi", postalCode: "834002", consentAt: new Date("2026-09-01") } }),
    prisma.studentProfile.create({ data: { userId: tashiUser.id, dateOfBirth: new Date("1999-02-10"), gender: "Female", tribalCommunity: "Lepcha", stCertificateNumber: "SK-ST-2015-00118", annualFamilyIncome: "380000", preferredLanguage: "en", addressLine1: "Development Area", city: "Gangtok", state: "Sikkim", district: "Gangtok", postalCode: "737101", consentAt: new Date("2026-09-01") } }),
  ]);

  const nfst = await prisma.scholarshipScheme.create({
    data: {
      code: "NFST",
      title: "National Fellowship for Scheduled Tribes",
      shortTitle: "NFST",
      description: "A fellowship supporting eligible Scheduled Tribe scholars undertaking advanced research in India.",
      category: "Research fellowship",
      versions: {
        create: {
          version: 1,
          status: SchemeVersionStatus.PUBLISHED,
          policyReference: "MoTA/NFST/2026/01",
          effectiveFrom: new Date("2026-04-01"),
          applicationOpenAt: new Date("2026-07-01"),
          applicationCloseAt: new Date("2026-10-31"),
          changeSummary: "Initial 2026 NFST policy.",
          approvedAt: new Date("2026-03-20"),
          publishedAt: new Date("2026-04-01"),
          createdById: admin.id,
          eligibilityRules: {
            create: [
              { ruleKey: "stCertificate", label: "Valid Scheduled Tribe certificate", operator: RuleOperator.EXISTS, value: true, errorMessage: "A valid ST certificate is required.", displayOrder: 1 },
              { ruleKey: "annualFamilyIncome", label: "Annual family income", operator: RuleOperator.LESS_THAN_OR_EQUAL, value: 600000, errorMessage: "Annual family income must not exceed ₹6 lakh.", displayOrder: 2 },
              { ruleKey: "researchAdmission", label: "Research programme admission", operator: RuleOperator.EXISTS, value: true, errorMessage: "Admission to an eligible research programme is required.", displayOrder: 3 },
            ],
          },
          requiredDocuments: {
            create: [
              { code: "ST_CERTIFICATE", name: "Scheduled Tribe certificate", isMandatory: true, acceptedMimeTypes: ["application/pdf", "image/jpeg", "image/png"], displayOrder: 1 },
              { code: "INCOME_CERTIFICATE", name: "Income certificate", isMandatory: true, maximumAgeDays: 365, acceptedMimeTypes: ["application/pdf", "image/jpeg", "image/png"], displayOrder: 2 },
              { code: "ADMISSION_LETTER", name: "Research admission letter", isMandatory: true, acceptedMimeTypes: ["application/pdf"], displayOrder: 3 },
              { code: "MARKSHEETS", name: "Postgraduate marksheets", isMandatory: true, acceptedMimeTypes: ["application/pdf"], displayOrder: 4 },
            ],
          },
          workflowStages: {
            create: [
              { stage: AssignmentStage.DOCUMENT_VERIFICATION, label: "Document verification", slaHours: 72, displayOrder: 1 },
              { stage: AssignmentStage.SENIOR_REVIEW, label: "Senior review", slaHours: 96, displayOrder: 2 },
              { stage: AssignmentStage.SELECTION_REVIEW, label: "Selection review", slaHours: 120, displayOrder: 3 },
            ],
          },
          selectionFields: {
            create: [
              { fieldKey: "researchProposalScore", label: "Research proposal score", type: "NUMBER", isRequired: true, displayOrder: 1 },
              { fieldKey: "interviewOutcome", label: "Committee interview outcome", type: "CHOICE", options: ["Recommended", "Reserve", "Not recommended"], isRequired: true, displayOrder: 2 },
            ],
          },
        },
      },
    },
    include: { versions: { include: { requiredDocuments: true } } },
  });

  const nos = await prisma.scholarshipScheme.create({
    data: {
      code: "NOS_ST",
      title: "National Overseas Scholarship for Scheduled Tribes",
      shortTitle: "NOS",
      description: "A scholarship supporting eligible Scheduled Tribe students pursuing approved higher education programmes abroad.",
      category: "Overseas scholarship",
      versions: {
        create: {
          version: 1,
          status: SchemeVersionStatus.PUBLISHED,
          policyReference: "MoTA/NOS/2026/01",
          effectiveFrom: new Date("2026-04-01"),
          applicationOpenAt: new Date("2026-06-15"),
          applicationCloseAt: new Date("2026-11-15"),
          changeSummary: "Initial 2026 National Overseas Scholarship policy.",
          approvedAt: new Date("2026-03-20"),
          publishedAt: new Date("2026-04-01"),
          createdById: admin.id,
          eligibilityRules: {
            create: [
              { ruleKey: "stCertificate", label: "Valid Scheduled Tribe certificate", operator: RuleOperator.EXISTS, value: true, errorMessage: "A valid ST certificate is required.", displayOrder: 1 },
              { ruleKey: "annualFamilyIncome", label: "Annual family income", operator: RuleOperator.LESS_THAN_OR_EQUAL, value: 800000, errorMessage: "Annual family income must not exceed ₹8 lakh.", displayOrder: 2 },
              { ruleKey: "foreignOffer", label: "Overseas university offer", operator: RuleOperator.EXISTS, value: true, errorMessage: "An offer from an approved overseas university is required.", displayOrder: 3 },
            ],
          },
          requiredDocuments: {
            create: [
              { code: "ST_CERTIFICATE", name: "Scheduled Tribe certificate", isMandatory: true, acceptedMimeTypes: ["application/pdf", "image/jpeg", "image/png"], displayOrder: 1 },
              { code: "INCOME_CERTIFICATE", name: "Income certificate", isMandatory: true, maximumAgeDays: 365, acceptedMimeTypes: ["application/pdf", "image/jpeg", "image/png"], displayOrder: 2 },
              { code: "UNIVERSITY_OFFER", name: "Foreign university offer letter", isMandatory: true, acceptedMimeTypes: ["application/pdf"], displayOrder: 3 },
              { code: "PASSPORT", name: "Passport", isMandatory: true, acceptedMimeTypes: ["application/pdf", "image/jpeg"], displayOrder: 4 },
            ],
          },
          workflowStages: {
            create: [
              { stage: AssignmentStage.DOCUMENT_VERIFICATION, label: "Document verification", slaHours: 72, displayOrder: 1 },
              { stage: AssignmentStage.SENIOR_REVIEW, label: "International eligibility review", slaHours: 120, displayOrder: 2 },
              { stage: AssignmentStage.SELECTION_REVIEW, label: "Overseas selection review", slaHours: 120, displayOrder: 3 },
            ],
          },
          selectionFields: {
            create: [
              { fieldKey: "universityOfferVerified", label: "Approved overseas offer verified", type: "BOOLEAN", isRequired: true, displayOrder: 1 },
              { fieldKey: "meritScore", label: "Merit committee score", type: "NUMBER", isRequired: true, displayOrder: 2 },
              { fieldKey: "panelNote", label: "Selection panel note", type: "TEXT", isRequired: false, displayOrder: 3 },
            ],
          },
        },
      },
    },
    include: { versions: { include: { requiredDocuments: true } } },
  });

  const [ranchiUniversity, cambridgeUniversity] = await Promise.all([
    prisma.institution.create({ data: { externalCode: "IN-JH-RU-001", name: "Ranchi University", type: "Public university", country: "India", state: "Jharkhand", city: "Ranchi", isApproved: true, approvedFrom: new Date("2020-01-01") } }),
    prisma.institution.create({ data: { externalCode: "UK-CAM-001", name: "University of Cambridge", type: "University", country: "United Kingdom", city: "Cambridge", isApproved: true, approvedFrom: new Date("2020-01-01") } }),
  ]);

  const nfstVersion = nfst.versions[0];
  const nosVersion = nos.versions[0];
  const nfstDocument = (code: string) => nfstVersion.requiredDocuments.find((document) => document.code === code)!;
  const nosDocument = (code: string) => nosVersion.requiredDocuments.find((document) => document.code === code)!;

  const anjaliApplication = await prisma.application.create({
    data: {
      applicationNumber: "VS-NFST-2026-0001",
      studentId: anjali.id,
      schemeId: nfst.id,
      schemeVersionId: nfstVersion.id,
      institutionId: ranchiUniversity.id,
      status: ApplicationStatus.DEFICIENCY_RAISED,
      currentStage: AssignmentStage.DOCUMENT_VERIFICATION,
      submittedAt: new Date("2026-09-08T10:30:00Z"),
      formData: { programme: "PhD in Tribal Studies", studyLevel: "Doctoral", proposedSupervisor: "Dr. N. Oraon" },
      eligibilitySnapshot: { preliminaryResult: "eligible", evaluatedAt: "2026-09-08T10:30:00Z" },
      submittedPolicySnapshot: { version: 1, incomeLimit: 600000, requiredDocuments: nfstVersion.requiredDocuments.map((document) => document.code) },
    },
  });

  const tashiApplication = await prisma.application.create({
    data: {
      applicationNumber: "VS-NOS-2026-0001",
      studentId: tashi.id,
      schemeId: nos.id,
      schemeVersionId: nosVersion.id,
      institutionId: cambridgeUniversity.id,
      status: ApplicationStatus.ACTIVE_FELLOWSHIP,
      currentStage: AssignmentStage.RENEWAL_REVIEW,
      submittedAt: new Date("2026-08-12T08:15:00Z"),
      formData: { programme: "MPhil in Education", studyLevel: "Postgraduate", country: "United Kingdom" },
      eligibilitySnapshot: { preliminaryResult: "eligible", evaluatedAt: "2026-08-12T08:15:00Z" },
      submittedPolicySnapshot: { version: 1, incomeLimit: 800000, requiredDocuments: nosVersion.requiredDocuments.map((document) => document.code) },
    },
  });

  const anjaliIncomeCertificate = await prisma.uploadedDocument.create({
    data: { applicationId: anjaliApplication.id, requiredDocumentId: nfstDocument("INCOME_CERTIFICATE").id, documentType: "INCOME_CERTIFICATE", originalFileName: "anjali-income-certificate.pdf", storageKey: "demo/anjali/income-certificate.pdf", contentType: "application/pdf", sizeBytes: 184000, checksum: "demo-anjali-income", status: DocumentStatus.EXPIRED, issuedAt: new Date("2024-06-01"), expiresAt: new Date("2025-06-01") },
  });
  const tashiOfferLetter = await prisma.uploadedDocument.create({
    data: { applicationId: tashiApplication.id, requiredDocumentId: nosDocument("UNIVERSITY_OFFER").id, documentType: "UNIVERSITY_OFFER", originalFileName: "tashi-cambridge-offer.pdf", storageKey: "demo/tashi/cambridge-offer.pdf", contentType: "application/pdf", sizeBytes: 231000, checksum: "demo-tashi-offer", status: DocumentStatus.VERIFIED, issuedAt: new Date("2026-05-16") },
  });

  await prisma.$transaction([
    prisma.documentVerificationResult.create({ data: { uploadedDocumentId: anjaliIncomeCertificate.id, verifierId: jharkhandOfficer.id, outcome: VerificationOutcome.FLAGGED, confidence: "0.9900", extractedData: { expiryDate: "2025-06-01" }, issues: [{ code: "DOCUMENT_EXPIRED", message: "Income certificate expired on 1 June 2025." }], reviewerNotes: "Please upload a current income certificate.", reviewedAt: new Date("2026-09-09T09:00:00Z") } }),
    prisma.documentVerificationResult.create({ data: { uploadedDocumentId: tashiOfferLetter.id, verifierId: odishaOfficer.id, outcome: VerificationOutcome.VERIFIED, confidence: "0.9800", extractedData: { institution: "University of Cambridge", programme: "MPhil in Education" }, issues: [], reviewedAt: new Date("2026-08-15T10:00:00Z") } }),
    prisma.deficiencyRequest.create({ data: { applicationId: anjaliApplication.id, createdById: jharkhandOfficer.id, title: "Current income certificate required", message: "The submitted income certificate has expired. Upload a certificate issued within the permitted period.", status: DeficiencyStatus.OPEN, dueAt: new Date("2026-10-05T23:59:59Z") } }),
    prisma.officerAssignment.create({ data: { applicationId: anjaliApplication.id, officerId: jharkhandOfficer.id, assignedById: supervisor.id, stage: AssignmentStage.DOCUMENT_VERIFICATION, status: AssignmentStatus.ACTIVE, reason: "Auto-assigned by NFST Jharkhand queue.", assignedAt: new Date("2026-09-09T09:00:00Z"), dueAt: new Date("2026-09-16T17:00:00Z") } }),
    prisma.officerAssignment.create({ data: { applicationId: tashiApplication.id, officerId: odishaOfficer.id, assignedById: supervisor.id, stage: AssignmentStage.RENEWAL_REVIEW, status: AssignmentStatus.COMPLETED, reason: "Demo completed review.", assignedAt: new Date("2026-08-16T10:00:00Z"), completedAt: new Date("2026-08-20T10:00:00Z") } }),
    prisma.officerAvailability.create({ data: { officerId: jharkhandOfficer.id, state: "Jharkhand", district: "Ranchi", schemeCode: "NFST", stage: AssignmentStage.DOCUMENT_VERIFICATION, capacity: 40 } }),
    prisma.officerAvailability.create({ data: { officerId: odishaOfficer.id, state: "Odisha", schemeCode: "NOS_ST", stage: AssignmentStage.DOCUMENT_VERIFICATION, capacity: 35 } }),
    prisma.applicationStatusHistory.createMany({ data: [
      { applicationId: anjaliApplication.id, toStatus: ApplicationStatus.SUBMITTED, changedById: anjaliUser.id, reason: "Application submitted" },
      { applicationId: anjaliApplication.id, fromStatus: ApplicationStatus.SUBMITTED, toStatus: ApplicationStatus.UNDER_VERIFICATION, changedById: jharkhandOfficer.id, reason: "Document verification started" },
      { applicationId: anjaliApplication.id, fromStatus: ApplicationStatus.UNDER_VERIFICATION, toStatus: ApplicationStatus.DEFICIENCY_RAISED, changedById: jharkhandOfficer.id, reason: "Income certificate expired" },
      { applicationId: tashiApplication.id, toStatus: ApplicationStatus.SUBMITTED, changedById: tashiUser.id, reason: "Application submitted" },
      { applicationId: tashiApplication.id, fromStatus: ApplicationStatus.SELECTED, toStatus: ApplicationStatus.PAYMENT_PROCESSING, changedById: supervisor.id, reason: "First payment initiated" },
      { applicationId: tashiApplication.id, fromStatus: ApplicationStatus.PAYMENT_PROCESSING, toStatus: ApplicationStatus.ACTIVE_FELLOWSHIP, changedById: supervisor.id, reason: "Fellowship activated" },
    ] }),
    prisma.selectionDecision.create({ data: { applicationId: tashiApplication.id, decidedById: supervisor.id, outcome: SelectionOutcome.SELECTED, meritRank: 14, score: "89.50", notes: "Selected after committee review.", selectionData: { universityOfferVerified: true, meritScore: 89.5, panelNote: "Strong academic record and confirmed offer." } } }),
    prisma.paymentRecord.create({ data: { applicationId: tashiApplication.id, installment: 1, amount: "1250000", currency: "INR", status: PaymentStatus.PAID, providerRef: "DEMO-DBT-0001", initiatedAt: new Date("2026-08-26T10:00:00Z"), paidAt: new Date("2026-09-01T10:00:00Z") } }),
    prisma.renewalProgressReport.create({ data: { applicationId: tashiApplication.id, academicYear: "2026-27", reportData: { term: "Michaelmas", status: "Enrolled", credits: 30 }, status: ProgressReportStatus.SUBMITTED, submittedAt: new Date("2026-09-20T10:00:00Z") } }),
    prisma.grievanceTicket.create({ data: { applicationId: anjaliApplication.id, assignedToId: supervisor.id, subject: "Clarification on certificate validity", description: "I need clarification on the accepted issue date for the income certificate.", priority: 2 } }),
    prisma.notification.createMany({ data: [
      { recipientId: anjaliUser.id, applicationId: anjaliApplication.id, channel: NotificationChannel.IN_APP, status: NotificationStatus.SENT, title: "Action needed on your NFST application", body: "Upload a current income certificate before 5 October 2026.", sentAt: new Date("2026-09-09T09:01:00Z") },
      { recipientId: tashiUser.id, applicationId: tashiApplication.id, channel: NotificationChannel.EMAIL, status: NotificationStatus.DELIVERED, title: "NOS payment processed", body: "Your first fellowship payment has been processed.", sentAt: new Date("2026-09-01T10:05:00Z") },
    ] }),
    prisma.auditLog.createMany({ data: [
      { actorId: admin.id, entityType: "SchemeVersion", entityId: nfstVersion.id, action: "SCHEME_VERSION.PUBLISHED", after: { version: 1, status: "PUBLISHED" } },
      { actorId: anjaliUser.id, applicationId: anjaliApplication.id, entityType: "Application", entityId: anjaliApplication.id, action: "APPLICATION.SUBMITTED", after: { status: "SUBMITTED", schemeVersionId: nfstVersion.id } },
      { actorId: jharkhandOfficer.id, applicationId: anjaliApplication.id, entityType: "Application", entityId: anjaliApplication.id, action: "APPLICATION.DEFICIENCY_RAISED", before: { status: "UNDER_VERIFICATION" }, after: { status: "DEFICIENCY_RAISED" }, metadata: { reason: "Income certificate expired" } },
      { actorId: supervisor.id, applicationId: tashiApplication.id, entityType: "SelectionDecision", entityId: tashiApplication.id, action: "SELECTION.SELECTED", after: { outcome: "SELECTED", meritRank: 14 } },
    ] }),
  ]);

  console.log("Seeded VanScholar development data: 6 users, 2 schemes, 2 applications.");
}

main()
  .catch((error: unknown) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
