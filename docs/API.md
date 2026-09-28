# API documentation

All JSON request bodies are validated at their route boundary with Zod schemas. Protected routes also validate the signed session and the requested role/record ownership on the server. Error responses use an HTTP status and a plain-language `error` message; middleware-originated authentication, authorisation, expiry, and rate-limit responses use `{ "error": { "code", "message" } }`. Clients must not expose server error objects to end users.

## Authentication

| Method and route | Input | Result |
| --- | --- | --- |
| `POST /api/auth/login` | `{ email, password }` | Sets the secure session cookie and returns role redirect. |
| `POST /api/auth/logout` | None | Clears the session and audits logout. |
| `POST /api/auth/password-reset/request` | `{ email }` | Returns a non-enumerating response; development may return a local reset URL. |
| `POST /api/auth/password-reset/confirm` | `{ token, password }` | Changes password using a single-use, expiring token. |
| `GET /api/auth/session` | None | Returns the current safe session or unauthenticated response. |

`POST /api/auth/demo-login` exists only outside production and is for local seeded accounts.

## Student APIs

The `/api/student/*` routes require `STUDENT` and scope data to the current owner. Key operations are `POST /api/student/applications` (start draft), `PATCH /api/student/applications/:id` (autosave), `POST /api/student/applications/:id/documents` (private upload), `POST /api/student/applications/:id/submit`, `POST /api/student/deficiencies/:id/respond`, `POST /api/student/progress-reports`, and `POST /api/student/tickets`.

Uploads use `multipart/form-data` with `requiredDocumentId` and `file`. Only PDF/JPEG/PNG files up to 5 MB with matching content signatures are accepted. Document metadata is read from `GET /api/documents/:id` only after server-side record access checks; production downloads should be implemented through authorised short-lived object-store URLs.

## Officer, supervisor, and Ministry APIs

| Prefix | Authorised role | Examples |
| --- | --- | --- |
| `/api/officer/*` | Assigned `VERIFICATION_OFFICER` | Workflow recommendation, document analysis/flag review, availability, conflicts, progress report review. |
| `/api/supervisor/*` | Regional `SUPERVISOR` | Reassignment, SLA scanning, selection decision, payment/renewal/grievance transitions. |
| `/api/admin/*` | `MINISTRY_POLICY_ADMIN` | Schemes, version drafts/review/authorisation/publication, assignment coverage, institution registry, aggregate analytics, audit exports. |

Policy version write routes never grant access to officers. Publishing requires an authorised policy action and never alters a submitted application’s saved version/snapshot. CSV analytics exports are aggregate-only and are audit logged.

## Status codes and safety

- `200`/`201`: operation completed.
- `400`/`422`: input or workflow validation failed; show the provided plain-language message.
- `401`: session is missing or expired.
- `403`: role or record ownership denied.
- `404`: no accessible resource.
- `409`: valid request conflicts with current workflow state.
- `429`: retry after the `Retry-After` header.

No endpoint may use AI/OCR output to make a final verification, selection, rejection, or payment decision. Those transitions are permission-controlled, audited human actions.
