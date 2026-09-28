# Deployment guide

## Before deployment

This repository is safe for a local/SIH demonstration only until the deployment owner supplies an approved document store, OCR provider, payment/DBT provider, email/SMS delivery service, shared rate limiter, scheduled-worker platform, backup policy, privacy notice, and incident contact. The included adapters do not connect to government systems.

Use Node 20+, PostgreSQL 16+, and HTTPS. Generate `AUTH_SECRET` from a cryptographically secure source; it must be at least 32 characters and must never be committed. Set `NEXT_PUBLIC_APP_URL` to the final `https://` URL so session cookies are secure.

## Docker deployment

1. Copy `.env.production.example` to `.env.production` and replace every placeholder with a unique secret or approved hostname.
2. Build the image: `docker compose --env-file .env.production -f docker-compose.production.yml build`.
3. Run migrations once per release: `docker compose --env-file .env.production -f docker-compose.production.yml run --rm app npx prisma migrate deploy`.
4. Start services: `docker compose --env-file .env.production -f docker-compose.production.yml up -d`.
5. Put an HTTPS reverse proxy/load balancer in front of port 3000, then validate `/`, `/login`, and the role dashboards.

The production compose file does not publish PostgreSQL to the host. Back up the named volume or, preferably, use a managed private PostgreSQL service. Do not run `npm run db:seed` against production.

## Operational release checks

Run `npm run lint`, `npm run typecheck`, `npm test`, `npm run build`, and `npm run test:e2e` against a disposable database before release. Apply migrations through the audited release account. Confirm backups, restore testing, log retention, TLS renewal, error monitoring, and least-privilege database credentials.

## Environment variables

| Variable | Required | Purpose |
| --- | --- | --- |
| `DATABASE_URL` | Yes | PostgreSQL connection; use TLS and least-privilege credentials outside local Docker. |
| `AUTH_SECRET` | Yes | 32+ character signing key for sessions. Rotate by forcing active sessions to sign in again. |
| `NEXT_PUBLIC_APP_URL` | Yes | Public application origin; use an `https://` URL in production. |
| `NODE_ENV` | Yes | `production` for deployed service. |
