# VanScholar

VanScholar is a full-stack scholarship and fellowship management platform built for **SIH26239: AI-Enabled Scholarship and Fellowship Management System for Scheduled Tribes**.

The product will give students a clear application journey while enabling verification teams and Ministry policy administrators to manage work securely, transparently, and efficiently.

## Technology

- Next.js 15, React 19, TypeScript, App Router
- Tailwind CSS
- PostgreSQL 16 and Prisma
- Zod validation
- Vitest and Playwright
- Docker Compose for local database infrastructure

## Local setup

1. Install Node.js 20 or later and Docker Desktop.
2. Copy `.env.example` to `.env`.
3. Install dependencies: `npm install`
4. Start PostgreSQL: `docker compose up -d` (VanScholar uses host port `5433`, avoiding any existing local PostgreSQL service on `5432`.)
5. Start the application: `npm run dev`
6. Open `http://localhost:3000`.

For the complete local SIH walkthrough, seed the known demonstration records with `npm run db:seed`, then open `http://localhost:3000/demo`.

> Docker Desktop is required for the local PostgreSQL container. If it is not installed yet, the web foundation can still run, but database-dependent modules cannot be tested.

## Checks

```bash
npm run lint
npm run typecheck
npm test
npm run build
npm run test:e2e
```

The first browser-test run needs Playwright Chromium installed in the project: in PowerShell run `$env:PLAYWRIGHT_BROWSERS_PATH='0'; npx playwright install chromium`.

## Database

The datasource and complete domain model are defined in [prisma/schema.prisma](prisma/schema.prisma). PostgreSQL is the system of record; Prisma migrations provide repeatable schema changes.

### Data model

```mermaid
erDiagram
    USER ||--o| STUDENT_PROFILE : owns
    STUDENT_PROFILE ||--o{ APPLICATION : submits
    SCHOLARSHIP_SCHEME ||--o{ SCHEME_VERSION : versions
    SCHEME_VERSION ||--o{ ELIGIBILITY_RULE : defines
    SCHEME_VERSION ||--o{ REQUIRED_DOCUMENT : requires
    SCHEME_VERSION ||--o{ SCHEME_WORKFLOW_STAGE : configures
    SCHEME_VERSION ||--o{ SELECTION_FIELD : configures
    SCHEME_VERSION ||--o{ SCHEME_VERSION_APPROVAL : governed_by
    USER ||--o{ SCHEME_VERSION_APPROVAL : records
    SCHEME_VERSION ||--o{ APPLICATION : governs_at_submission
    SCHOLARSHIP_SCHEME ||--o{ APPLICATION : receives
    INSTITUTION ||--o{ APPLICATION : hosts
    APPLICATION ||--o{ UPLOADED_DOCUMENT : contains
    UPLOADED_DOCUMENT ||--o{ DOCUMENT_VERIFICATION_RESULT : reviewed_as
    APPLICATION ||--o{ DOCUMENT_REVIEW_FLAG : has_review_flags
    UPLOADED_DOCUMENT ||--o{ DOCUMENT_REVIEW_FLAG : may_trigger
    DOCUMENT_VERIFICATION_RESULT ||--o{ DOCUMENT_REVIEW_FLAG : supports
    USER ||--o{ DOCUMENT_REVIEW_FLAG : officer_reviews
    APPLICATION ||--o{ DEFICIENCY_REQUEST : may_require
    APPLICATION ||--o{ OFFICER_ASSIGNMENT : routed_by
    USER ||--o{ OFFICER_ASSIGNMENT : receives
    APPLICATION ||--o{ CONFLICT_OF_INTEREST : excludes_officer
    APPLICATION ||--o{ ASSIGNMENT_EXCEPTION : requires_supervisor_attention
    APPLICATION ||--o{ APPLICATION_STATUS_HISTORY : tracks
    APPLICATION ||--o{ NOTIFICATION : triggers
    APPLICATION ||--o{ AUDIT_LOG : records
    APPLICATION ||--o| SELECTION_DECISION : receives
    APPLICATION ||--o{ PAYMENT_RECORD : pays
    APPLICATION ||--o{ RENEWAL_PROGRESS_REPORT : renews
    APPLICATION ||--o{ GRIEVANCE_TICKET : raises
```

The `Application.schemeVersionId` and `Application.submittedPolicySnapshot` preserve the exact official policy used when a student submits. A later policy change creates a new `SchemeVersion`; it cannot alter a submitted application. This includes committee `SelectionField` definitions: an outcome always uses the fields from the submitted application's saved scheme version.

### Database commands

```bash
# Validate Prisma schema and generate the client
npm run db:validate
npx prisma generate

# With PostgreSQL running and .env configured
npm run db:migrate
npm run db:seed

# Development only: rebuild database then seed it
npm run db:reset
```

`db:seed` resets only development data by default. It compiles the seed script with TypeScript before executing it, then creates six demo users, two distinct schemes (NFST and NOS), institutions, policy versions, selection fields, rules, required documents, applications, documents, officer assignments, notifications, audit events, payment data, renewal data, and a grievance ticket. The hosted SIH demo database may be seeded only through an explicit, one-time `VANSCHOLAR_ALLOW_DEMO_SEED=true` deployment action.

### Authority and audit controls

- `MINISTRY_POLICY_ADMIN` is the only role intended to publish a `SchemeVersion`.
- Verification officers are assigned workflow cases but have no policy-rule write path.
- Policy versions are immutable after publication in the application layer; each application retains the version ID and snapshot used at submission.
- Sensitive workflow actions store actor, entity, action, before/after data, and metadata in `AuditLog`.

## Ministry Policy Admin Panel

The protected national workspace at `/admin` gives Ministry policy administrators a national workflow/backlog view and management screens for the scheme portfolio, institutions, officer coverage, and the read-only audit explorer. It intentionally has no route for verification officers to edit policy.

Each official scheme version follows a governed lifecycle:

```text
Draft → Review → Authorised → Published
```

Only a Draft can be edited. Review, authorisation, and publication are separate auditable actions; the server refuses publication unless the version has a recorded `AUTHORISED` approval. Publishing makes the new version available for new applications and retires the prior public version. It never changes `Application.schemeVersionId` or a submitted policy snapshot.

The policy builder includes eligibility-rule, required-document, application-deadline, workflow-stage, and SLA configuration. The version comparison view reports exact setting, rule, document, and stage changes. The seeded portfolio deliberately distinguishes **National Fellowship for Scheduled Tribes** (India-based research fellowship) from the **National Overseas Scholarship** (approved overseas higher education), with distinct benefits context, eligibility rules, documents, and workflow labels.

The audit explorer is read-only, supports action/entity/actor search, and offers a CSV export; the export itself is recorded in `AuditLog`. Officer coverage management writes the state, district, scheme, workflow-stage, capacity, and availability data used by the assignment engine.

## Authentication and access control

VanScholar uses a signed JWT session in an `HttpOnly`, `SameSite=Lax`, high-priority cookie. On an HTTPS production origin the cookie is also `Secure`. Passwords are hashed with bcrypt; plaintext passwords and reset tokens are never stored. Password-reset links are single-use, are stored only as SHA-256 hashes, and expire after 30 minutes. In development the reset request screen exposes the one-time link so the flow can be tested locally; production must deliver that link through an approved email provider.

Middleware prevents unauthenticated access to protected dashboard and data URLs. The server checks the role again on every protected page and data route. Application and document access is evaluated against the student owner, active officer assignment, supervisor's authorised state, or Ministry-wide role. Failed permission attempts and authentication events are recorded in `AuditLog`.

### Local development accounts only

After running `npm run db:seed`, use the following accounts only on your local database. All use the password `VanScholarDemo!2026`.

| Role | Email |
| --- | --- |
| Student | `anjali.student@vanscholar.demo` |
| Verification officer | `officer.jh@vanscholar.demo` |
| Supervisor | `supervisor@vanscholar.demo` |
| Ministry policy admin | `policy.admin@vanscholar.demo` |
| Student (award/payment demo) | `tashi.student@vanscholar.demo` |

The login page also provides a development-only demo-account selector. It is disabled in production builds.

## SIH guided demonstration

After `npm run db:seed`, open [`/demo`](/demo) and use the local accounts above. The password for each is `VanScholarDemo!2026`. The page provides the precise nine-step story for the judges: scheme discovery; a missing/expired-document explanation; officer review and deficiency; student resubmission; accountable assignment; officer recommendation; Ministry policy, workload, audit, and analytics evidence; and the selected student’s decision/payment view.

The walkthrough uses only synthetic seeded people and documents. The local OCR and payment providers are labelled demo-only: they do not query government systems, make decisions, or initiate DBT payments.

## Student Panel

After signing in as a student, VanScholar opens `/student`, a mobile-first panel with:

- dashboard cards for applications, deadlines, notifications, and next actions;
- profile editing and persisted English/Hindi preference;
- Scheme Finder preliminary guidance, clearly separated from the officer's final verification;
- published scheme details, documents, dates, and workflow stages;
- an autosaving, multi-step draft application form;
- private PDF/JPG/PNG document upload, document checklist, status timeline, and submission;
- deficiency responses, notifications, and support/grievance tickets.

Student-facing translations live in [src/lib/i18n](src/lib/i18n), rather than being embedded in panel components. The seeded Anjali account starts in Hindi; use the English/हिंदी switch in the student header to change and persist the preference.

### Local upload storage

For local development, uploaded document bytes are written under the ignored `uploads/private/` directory. The Cloudflare deployment uses the private `vanscholar-private-documents` R2 binding instead; neither backend returns public object URLs. Access checks happen before document metadata is returned. The production implementation should add signed, short-lived downloads and an approved retention policy before handling real documents.

## Document processing and officer review

The document-processing module uses a provider adapter in [`src/lib/document-processing/adapters`](src/lib/document-processing/adapters). The current `local-demo-ocr` adapter accepts PDF and image metadata, reads simple labelled text from a local development upload when available, and otherwise simulates extraction from seeded-document metadata. Its output is explicitly labelled as local/demo only.

The analysis compares the application with extracted document fields for student name, date of birth, institution, annual family income, certificate number, and programme. It also flags missing required documents, expired documents, and basic checksum-based duplicate-document signals. Each run stores `DocumentVerificationResult` records and explainable `DocumentReviewFlag` evidence.

An assigned verification officer opens the **Compare documents** action from `/dashboard/officer`, runs the analysis, and must accept or dismiss each pending flag. Accepting a flag creates a plain-language student deficiency request and notification; dismissing it creates no student action. Both the analysis run and every officer decision are stored in `AuditLog`.

The local/demo adapter cannot query a government database and cannot approve, reject, select, or otherwise make an application decision. Flags are only attention signals; authorised officers remain responsible for every final decision. A production deployment must replace the demo adapter with an approved OCR/integration provider, retain the same provider interface, and complete privacy, retention, and security reviews before handling real documents.

## Verification Officer and Supervisor workflow

The Verification Officer dashboard provides a searchable, filterable assigned-case queue with workload, urgent/overdue SLA, pending-document, and completed-case summaries. Each officer case includes the applicant profile, application values, applicable versioned scheme rules, documents and OCR/AI data, document comparison, communication/deficiency history, status history, and audit timeline. Officers can start verification, raise a plain-language deficiency, make a non-final recommendation, escalate, and record a reasoned manual override. Rejection recommendations, escalations, and overrides require a reason. Officers can also declare a conflict of interest, which removes the active assignment and asks the assignment engine to find another eligible officer.

On submission, the assignment engine uses the application's scheme, student state/district, workflow stage, matching officer availability, leave status, capacity, active workload, and conflict declarations. It assigns the eligible officer with the fewest active cases, records the decision in `AuditLog`, sets an SLA due date, and notifies the officer. If no officer is eligible, it creates an `AssignmentException` for the regional supervisor instead of silently assigning a case.

The regional Supervisor dashboard shows team workload, officer capacity, overdue SLA work, unassigned exceptions, and officer escalations. Reassignment requires a reason and revalidates eligibility in the server-side API. The local SLA monitor can be run repeatedly to create exactly one open escalation per overdue assignment. In production, the same `scanOverdueAssignments` service should also be invoked by a protected scheduled worker.

## Post-verification lifecycle

The Supervisor's regional **Selection committee queue** at `/dashboard/supervisor/selection` accepts only officer-recommended cases. A decision can be kept **Under Review** or recorded as **Selected**, **Waitlisted**, or **Rejected**. Required committee fields are configured by a Ministry policy administrator per scheme version; the server validates them again before storing the decision, status history, notification, and audit event. Rejections require a clear recorded reason.

The **Payments and renewal decisions** workspace at `/dashboard/supervisor/lifecycle` has a deliberately replaceable `local-demo-payment` provider. It supports `Initiated`, `Processing`, `Paid`, `Failed`, and `On Hold` records with guarded transitions and audit history. Every affected screen states that no live government or DBT integration is enabled; a “Paid” state here is only a local demonstration result.

Students see only their own outcome, payment records, progress reports, and grievances in **Awards & renewal**. They may submit a progress report only during an active fellowship or renewal period. An assigned verification officer reviews it as **Approved**, **Changes Requested**, or **Rejected**; a regional supervisor then issues the final renewal decision. Important actions generate both an in-app notification and an `AuditLog` record.

Students create support/grievance tickets from the existing Support page. Their regional supervisor can start review, respond, resolve, or escalate the ticket from `/dashboard/supervisor/grievances`. Escalation raises priority and preserves the response trail for the student.

## Analytics and operational insights

The Ministry workspace at `/admin/analytics` provides privacy-safe aggregated operational data: application distributions by scheme, state, district, course level, and status; assignment processing-time trends; workload and SLA performance; top deficiency reasons; draft-to-submission funnel; selection outcomes; and payment status/delay metrics. Filters cover scheme, region, status, and application creation dates. The filtered CSV export contains metric totals and dimensions only—never student names, application numbers, contact details, documents, or extracted document data—and is recorded in `AuditLog`.

An officer's `/dashboard/officer/analytics` page is scoped to their own assignment workload and includes active/overdue queue counts, completed work, average verification time, SLA performance, and workflow-stage/completion trends. It never exposes another officer’s or student’s private data.

Students receive a plain-language application health indicator on their application list and detail screen: **Complete**, **Action needed**, **Under review**, or **Decision available**. The attention explanation is generated from concrete required-document state, officer-created deficiency requests, and officer-accepted document review evidence. It intentionally does not show AI risk scores or use AI to make eligibility, verification, or outcome decisions.

## Production readiness and documentation

Server/API boundaries validate input with Zod or strict multipart validation. Protected actions check both session role and record-level access; unauthorised document metadata cannot be read through a guessed ID. Sensitive writes are audited, upload type/size/signature checks are enforced, login and sensitive writes are rate-limited, and error pages avoid exposing stack traces. Middleware also sets CSP, frame, content-type, referrer, and browser-permission headers.

The included production Docker file and [`docker-compose.production.yml`](docker-compose.production.yml) are a deployable starting point. Follow [the deployment guide](docs/DEPLOYMENT.md), [security policy](SECURITY.md), and [API documentation](docs/API.md). The GitHub Actions workflow runs database migration/seed, lint, type check, unit/integration tests, production build, and Playwright browser tests.

Before accepting real applications, replace the local file storage, OCR, payment/DBT, email/SMS, in-memory rate limiting, and manual/scheduled operations with approved managed services. Complete a government privacy, data-retention, accessibility, security, backup/recovery, and incident-response review.
