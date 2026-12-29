# EDMO 360 — Campaign Planner

A complete React/TypeScript and FastAPI application for fictional Connected University's Marketing team. It includes persistent campaigns, server-side authorization, offline asset generation, compliance, launch gating and audit history.

## Stack

React 19, strict TypeScript, Vite, Tailwind v4, shadcn/ui, Lucide, TanStack Query, React Hook Form + Zod, Recharts. This Lovable workspace requires TanStack Start and file-based TanStack Router; React Router is deliberately not installed. Browser-only workspace rendering avoids cross-request demo state leakage.

## Setup in five commands or fewer

```sh
python -m pip install -r backend/requirements.txt
cd backend && python -m uvicorn app.main:app --reload
cd .. && npm install
npm run dev
npm test
```

For a reproducible Windows setup, use `scripts/setup.ps1`, `scripts/start-dev.ps1`, and `scripts/test-all.ps1`.

## Workspace and multi-tenancy

The application includes isolated workspaces, secure registration and workspace settings. Creating a workspace creates a Marketing owner account, an institution/workspace pair and an owner membership. Existing Marketing and Admissions accounts belong to the default Connected University workspace. Workspace membership is verified server-side for every protected campaign operation.

The Lovable preview runs on port 8080. Standard local Vite port follows your configuration. Exact types and endpoints: [docs/API_CONTRACT.md](docs/API_CONTRACT.md).

## Environment and demo mode

- `VITE_API_BASE_URL`: default `http://localhost:8000/api/v1`.
- `VITE_USE_MOCK_API=true`: isolated fictional demo adapter. Demo state persists in this browser under `edmo360-demo-v1`; sign in intentionally with a demo account. Remove that browser storage entry to reset demo data.
- `VITE_USE_MOCK_API=false`: real API only. Development defaults to demo mode if unset; production defaults to real mode if unset. No silent fallback on errors. You may deliberately publish a demo with explicit `true`, but it is NOT a production-connected backend.
- `.env.example` explicitly sets false. No keys or credentials are required by the frontend other than the user's session.
- This repository ships `.env` with `VITE_USE_MOCK_API=false` for production-style real-API verification. Set `VITE_USE_MOCK_API=true` only when intentionally publishing or testing the isolated fictional demo.

Demo-only credentials: Marketing `marketing@example.edu` / `MarketingDemo123!`; Admissions `admissions@example.edu` / `AdmissionsDemo123!`. Admissions cannot access the campaign workspace. Browser demo roles are not secure and are never used in real API mode.

Real API authentication uses an HttpOnly cookie; login and logout confirm the resulting session with the backend. For a cross-site frontend and backend, configure an exact CORS origin, `COOKIE_SECURE=true` and `COOKIE_SAMESITE=none`. Browsers that block third-party cookies may prevent sign-in; use a verified same-origin deployment or allow the cookie rather than disabling those protections. JWTs are stateless: logging out removes the browser cookie but does not revoke a previously copied token before it expires.

## Included screens / routes

- `/`: overview, calculated campaign metrics, status chart, recent activity, recent campaigns.
- `/campaigns`: searchable/status-filtered campaign table; filters in URL.
- `/campaigns/new`: validated event brief and save draft.
- `/campaigns/$id`: resumable state-gated five-step wizard: brief, strategy, assets, approvals, launch.
- `/creative-studio`: all generated asset sets, separate ad/landing-page/form editors, desktop/mobile previews.
- `/approvals`: compliance summaries, approval progress, explicit asset approvals.
- `/launch`: backend readiness checks, disabled launch until ready, explicit simulation confirmation, confirmed timestamp and asset references.
- `/audit`: campaign/action/date/search filters, audit records, campaign links.
- `/assistant`: optional backend brief parsing, missing fields, explicit draft creation. No fake demo AI.
- `/login`: professional sign-in, two demo autofill buttons.
- `/access-denied`: Admissions role restriction.
- Root not-found and retryable error handling; shared loading state, toasts, duplicate-submit disabled controls, mobile drawer/collapsible desktop sidebar.

Shared components: AppShell, PageHeading, StatusBadge, CampaignTable, Stepper, BriefForm, Strategy/ChannelIcon, AssetCard/AssetEditor, ComplianceReview, LaunchDetails, SelectControl, ConfirmDialog, EmptyState, WorkspaceLoading. Modules live in `src/features`, API in `src/services`, isolated mocks in `src/mocks`, rules/types in `src/features/rules.ts` and `src/types`.

## Connect FastAPI

1. Implement every mandatory endpoint and matching expanded responses in the API contract, including cookie sessions, server-side Marketing checks, compliance, transactional audit writes, and launch readiness. No Supabase/Firebase/Lovable Cloud is used.
2. Configure CORS for the exact local/preview/published frontend origin with credentials, and appropriate secure cookies/CSRF handling. Verify your cookie configuration on the published domain.
3. Set `VITE_API_BASE_URL` to your HTTPS FastAPI service address including `/api/v1` and `VITE_USE_MOCK_API=false`. A published browser's localhost is that visitor's own machine, not your development computer.
4. Restart your local development process after environment changes; rebuild/re-publish for production changes.
5. Test login/logout, Admissions 403, session expiry 401, create/save/reload, recommendations, explicit approvals, validation failures, edit/regeneration approval reset, readiness, simulated launch, audit. Confirm no demo records or fabricated analytics appear in real mode.

No real advertising integrations, spend, student-data collection, or AI generation are performed by the frontend. Content, assumptions, and demo activity are fictional. The backend must supply real production generation. The mock compliance rules are illustrative, not complete production policy enforcement.

## GitHub

Repository: https://github.com/ujjawalkeshri1/edmo-360-campaign-planner

Verified branch: `main`

Verified final implementation commit: `1e77dd9f3eda885e427441d103f812373fdbe3c2`

The assignment PDFs are intentionally excluded from Git.

## Checks

Rule/API tests cover brief validation, floor-based selected-budget calculations, overflow, Google limits, prohibited guarantees, unchecked consent, Marketing-only access, approval rendering/reset, saved drafts, launch gating, duplicate launch, and HTTP/network error handling. See `src/test`. Browser verification and production-build results are recorded in `docs/VERIFICATION.md` after execution.

## Architecture

```mermaid
flowchart LR
  Browser[TanStack Start React UI] -->|Credentialed fetch| API[FastAPI]
  API --> DB[(SQLite local / PostgreSQL production)]
  API --> Compliance[Compliance service]
  API --> Generator[Offline template generator]
  API --> Audit[Transactional audit log]
```

The frontend is presentation and UX; FastAPI is authoritative for authentication, roles, state transitions, budgets, compliance, approvals and launch gates.

## Data model

```mermaid
erDiagram
  USER ||--o{ CAMPAIGN : creates
  CAMPAIGN ||--o{ RECOMMENDATION : has
  CAMPAIGN ||--o{ ASSET : generates
  CAMPAIGN ||--o{ AUDIT_LOG : records
  CAMPAIGN ||--o| LAUNCH_RECORD : launches
  USER ||--o{ AUDIT_LOG : acts
```

Core tables are `users`, `campaigns`, `campaign_recommendations`, `assets`, `audit_logs`, and `launch_records`. UUIDs, foreign keys, indexes, timezone-aware timestamps, decimal budgets and revision/version fields preserve durable workflow state.

## Campaign and compliance decisions

- Estimates use `floor(selected allocated budget / fixed fictional cost per registration)`.
- Organic and email allocations are illustrative execution or promotion costs, not media-spend claims.
- Shortfall warnings do not block approval.
- Google headlines are limited to 30 characters and descriptions to 90.
- Prohibited claims are blocked with deterministic phrase matching, documented as a prototype guardrail.
- Asset approval binds to the exact asset version.
- Launches are simulated and create no real advertising activity.

## Known limitations

- The optional LLM provider adapter is not implemented; template generation works fully offline.
- The original assignment PDF and HR/job PDF are stored locally under `assignment/` and are excluded from Git.
- Public Vercel/Render deployment requires hosting credentials and must replace the placeholder rewrite destination.
- Browser automation evidence was captured locally; no public deployed URL was verified.
- Registration forms are previews and do not collect real student data.
- The backend seeds publicly documented demo accounts even in production. Do not use it for real data until demo access and other production security controls are addressed.

## Render deployment verification

The Render backend startup runs Alembic before Uvicorn. The image sets the Python import path and forwards shutdown signals to Uvicorn; PostgreSQL URLs are normalized to the installed psycopg 3 driver. Migrations and startup were tested with an isolated SQLite database with foreign keys enforced, **not** against PostgreSQL or Neon. Docker was unavailable during verification.

The reported Render deployment `dep-dcprjq2jnfac73fle5p0` failed at the Alembic import step; a successful replacement deployment has not been verified. See [the verification report](docs/FINAL_VERIFICATION_REPORT.md) for current evidence and limitations.

A separate PostgreSQL migration test and confirmation of the existing Neon database's migration revision and backup remain necessary; do not change or reset that database for testing. In the Render service settings, verify `ENVIRONMENT=production`, a strong `JWT_SECRET`, exact `CORS_ORIGINS`, `COOKIE_SECURE=true`, and an appropriate `COOKIE_SAMESITE`; do not commit credentials. The blueprint may create a separate database and should not be applied blindly to the existing service.

After an authorized deployment, inspect the new deployment logs and migration result, then verify `https://edmo-360-backend.onrender.com/health` and `/docs`. Configure and rebuild the frontend with its real HTTPS API URL and `VITE_USE_MOCK_API=false`; the Vercel rewrite in this repository is still a placeholder. Verify authentication, cookies and the full workflow on the published frontend before calling the deployment complete.

## What to build next

- Implement a provider-backed LLM adapter with structured output and fallback disclosure.
- Add automated end-to-end Playwright tests to the repository CI pipeline.
- Add PostgreSQL migration and deployment smoke tests.
- Add refresh-token rotation and stricter per-route origin policies for multi-domain production.

## AI tool usage disclosure

- Lovable was used to generate and maintain the initial React/TypeScript application.
- GitHub Copilot was used to implement and verify the backend, frontend integration, tests and deployment artifacts.
- ChatGPT was not used in this repository implementation session.
