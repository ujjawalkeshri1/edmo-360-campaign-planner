# EDMO 360 Review Guide

## Architecture

- `src/` is the TanStack Start React frontend.
- `src/services/api.ts` owns HTTP integration and session credentials.
- `src/features/rules.ts` contains frontend workflow mirrors; server validation remains authoritative.
- `backend/app/main.py` exposes the FastAPI routes.
- `backend/app/models.py` defines SQLAlchemy persistence.
- `backend/app/security.py` provides password hashing, JWT cookie sessions and role dependencies.
- `backend/app/compliance.py` owns Google limits and prohibited claim checks.
- `backend/app/generators.py` contains the offline template generator and optional provider extension point.

## Workflow

Campaigns move from DRAFT through recommendations, explicit plan approval, asset generation, asset approvals and READY_TO_LAUNCH to simulated LAUNCHED. Edits increment revisions or asset versions and invalidate dependent approvals.

## Data model

Users, campaigns, recommendations, assets, audit logs and launch records are persisted with UUID keys and foreign-key relationships. SQLite is used locally; production should use PostgreSQL through `DATABASE_URL`.

## Security

Marketing users are the only role that may use campaign APIs. The JWT is stored in an HttpOnly cookie. State-changing requests reject origins outside the configured CORS allowlist. Approval and launch requests require explicit confirmation; launch also requires revision and idempotency-key checks.

## Testing

Run `python -m pytest backend/tests -q`, `npm test`, `npx tsc --noEmit`, `npm run lint`, and `npm run build`.
