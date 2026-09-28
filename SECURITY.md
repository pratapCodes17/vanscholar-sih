# Security policy

## Reporting a vulnerability

Do not file a public issue containing personal data, credentials, document URLs, or a reproducible security exploit. For an SIH/local deployment, report the issue privately to the project maintainer with the affected route, impact, and safe reproduction steps. A production department must publish an official security contact and response SLA before accepting live applications.

## Current controls

- Server-side role and ownership checks protect every application, document, workflow, policy, payment, and grievance action.
- Sessions are signed JWTs in `HttpOnly`, `SameSite=Lax`, high-priority cookies. Production HTTPS makes the cookie `Secure`.
- Passwords are bcrypt hashes. Reset tokens are SHA-256 hashes, expire in 30 minutes, and are single-use.
- Login and state-changing API requests are rate limited. The bundled limiter is in-memory, so a multi-instance production deployment must use a shared rate-limit store.
- Uploads accept only PDF/JPEG/PNG, enforce a 5 MB maximum and inspect file signatures. Files use random private storage keys and document metadata routes require authorisation.
- Security response headers include CSP, frame denial, `nosniff`, referrer policy, and restrictive browser permissions.
- Sensitive actions create audit records. The local OCR and payment adapters are explicitly demo-only and cannot make decisions or access government systems.

## Production checklist

Use HTTPS, a managed PostgreSQL backup plan, private object storage with short-lived signed download URLs, a shared rate limiter, secret management, malware scanning, monitoring, and a formal privacy/retention review. Run dependency and security scanning in the organisation's CI before each release. Do not use supplied demo accounts or local `uploads/private` storage for real applicants.
