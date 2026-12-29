# EDMO 360 — Campaign Planner

A complete React/TypeScript and FastAPI application for fictional Connected University's Marketing team. It includes persistent campaigns, server-side authorization, offline asset generation, compliance, launch gating and audit history.

## Stack

React 19, strict TypeScript, Vite, Tailwind v4, shadcn/ui, Lucide, TanStack Query, React Hook Form + Zod, Recharts. This Lovable workspace requires TanStack Start and file-based TanStack Router; React Router is deliberately not installed. Browser-only workspace rendering avoids cross-request demo state leakage.

## Setup in five commands or fewer

Windows PowerShell, from the repository root (Python 3.12 or 3.11 and Node.js required):

```powershell
.\scripts\setup.ps1
.\scripts\start-dev.ps1
```

The second command migrates the local SQLite database before starting both services. The frontend is at `http://localhost:8080` and the API at `http://localhost:8000`. To migrate manually, change into `backend` and run `python -m alembic upgrade head` before starting the API. Back up existing databases before upgrading.

Run `python -m pytest backend\tests -q`, `npm test`, `npx tsc --noEmit`, `npm run lint`, and `npm run build` for verification.

## Workspace and multi-tenancy

The application includes isolated workspaces, secure registration and workspace settings. Creating a workspace creates a Marketing owner account, an institution/workspace pair and an owner membership. Existing Marketing and Admissions accounts belong to the default Connected University workspace. Workspace membership is verified server-side for every protected campaign operation.

The Lovable preview runs on port 8080. Standard local Vite port follows your configuration. Exact types and endpoints: [docs/API_CONTRACT.md](docs/API_CONTRACT.md).

## Environment and demo mode

- `VITE_API_BASE_URL`: default `http://localhost:8000/api/v1`.
- `VITE_USE_MOCK_API=true`: isolated fictional demo adapter. Demo state persists in this browser under `edmo360-demo-v1`; sign in intentionally with a demo account. Remove that browser storage entry to reset demo data.
- `VITE_USE_MOCK_API=false`: real API only. Development defaults to demo mode if unset; production defaults to real mode if unset. No silent fallback on errors. You may deliberately publish a demo with explicit `true`, but it is NOT a production-connected backend.
- `.env.example` explicitly sets false. No keys or credentials are required by the frontend other than the user's session.
- `.env` files are ignored and are not shipped. The setup script copies `.env.example` to `.env.local` when possible. Set `VITE_USE_MOCK_API=true` only for an intentional isolated fictional demo.

Demo-only credentials: Marketing `marketing@example.edu` / `MarketingDemo123!`; Admissions `admissions@example.edu` / `AdmissionsDemo123!`. Admissions cannot access the campaign workspace. Browser demo roles are not secure and are never used in real API mode.

### Evaluator walkthrough

1. Open the [deployed frontend](https://edmo-360-campaign-planner-tan.vercel.app/login). Select **Marketing team**, then **Sign in to workspace**; no personal credentials are required.
2. Create a fictional campaign, generate recommendations, select channels and approve the plan. Generate, edit and approve the assets, then explicitly confirm the simulated launch.
3. Review the launch and audit history. Sign out, select **Admissions advisor**, and sign in to see the access restriction.

Demo data is shared: use fictional information only. No advertisements or messages are actually sent.

Real API authentication uses an HttpOnly cookie; login and logout confirm the resulting session with the backend. The Vercel build uses the same-origin `/api/v1` rewrite configured in `vercel.json`; other builds use `VITE_API_BASE_URL`. For direct cross-site deployments, configure an exact CORS origin, `COOKIE_SECURE=true` and `COOKIE_SAMESITE=none`; browsers blocking third-party cookies can prevent sign-in. JWTs are stateless: logging out removes the browser cookie but does not revoke a previously copied token before it expires.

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

1. Use the included FastAPI service and the endpoints in the API contract. No Supabase/Firebase/Lovable Cloud is used.
2. Configure CORS for the exact local/preview/published frontend origin with credentials, and appropriate secure cookies/CSRF handling. Verify your cookie configuration on the published domain.
3. Set `VITE_API_BASE_URL` to your HTTPS FastAPI service address including `/api/v1` and `VITE_USE_MOCK_API=false`. A published browser's localhost is that visitor's own machine, not your development computer.
4. Restart your local development process after environment changes; rebuild/re-publish for production changes.
5. Test login/logout, Admissions 403, session expiry 401, create/save/reload, recommendations, explicit approvals, validation failures, edit/regeneration approval reset, readiness, simulated launch, audit. Confirm no demo records or fabricated analytics appear in real mode.

No real advertising integrations, spend, student-data collection, or AI generation are performed by the frontend. Content, assumptions, and demo activity are fictional. The backend must supply real production generation. The mock compliance rules are illustrative, not complete production policy enforcement.

## GitHub

Repository: https://github.com/ujjawalkeshri1/edmo-360-campaign-planner

Verified branch: `main`

The user reported that Render deployed commit `98af19f` and completed migration `20261229_0003`. Later event-time and claim corrections were observed in the live API. GitHub reported Vercel success for `49495cb`; fresh-browser tests verified the same-origin proxy. Render's active commit and logs were not independently accessible.

The assignment PDFs are intentionally excluded from Git.

## Checks

Rule/API tests cover brief validation, floor-based selected-budget calculations, overflow, Google limits, prohibited guarantees, unchecked consent, Marketing-only access, approval rendering/reset, saved drafts, event-time serialization, launch gating, duplicate launch, and HTTP/network error handling. The latest local verification found 78 backend and 59 frontend tests passing, TypeScript and build passing, and lint passing with seven Fast Refresh warnings. See [the final verification report](docs/FINAL_VERIFICATION_REPORT.md) for scope and limitations.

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
- Prohibited claims are checked with deterministic phrase matching. This prototype guardrail cannot recognize every paraphrase and requires human review.
- Asset approval binds to the exact asset version.
- Launches are simulated and create no real advertising activity.

## Known limitations

- The optional LLM provider adapter is not implemented; template generation works fully offline.
- The original assignment PDF and HR/job PDF are stored locally under `assignment/` and are excluded from Git.
- A synthetic production campaign completed a simulated launch and persisted on reload. After the event-time correction was pushed, the live API and UI showed the original local event time; see [the verification report](docs/FINAL_VERIFICATION_REPORT.md).
- The Vercel rewrite targets the configured Render backend; deploying this repository against another backend on Vercel requires updating that deployment-specific rewrite.
- Direct cross-site cookies may be blocked by browser privacy settings.
- Phrase-based compliance checks are not complete natural-language safety screening. Existing launch records created before the snapshot correction may not contain every asset reference.
- Registration forms are previews and do not collect real student data.
- The backend seeds publicly documented demo accounts even in production. Do not use it for real data until demo access and other production security controls are addressed.

## Render deployment verification

Render startup runs Alembic before Uvicorn; PostgreSQL URLs are normalized to psycopg 3. The audit-reference migration passed an upgrade and repeated upgrade on an isolated Neon PostgreSQL test branch, including a synthetic historical audit reference and foreign-key enforcement. A separate fresh PostgreSQL database also passed initialization and the API workflow. Docker was unavailable. The live health endpoint returned HTTP 200 after an initial 502 of unverified cause, but the latest Render deployment ID, revision, migration logs and settings were not independently accessible.

The user confirmed production was at `20261229_0002` before deployment, that a recovery option was available, and subsequently reported that migration `20261229_0003` completed. These statements were not independently verified through Render or the production database. Check `ENVIRONMENT=production`, a strong `JWT_SECRET`, exact `CORS_ORIGINS`, `COOKIE_SECURE=true`, and appropriate `COOKIE_SAMESITE` in Render without exposing values. Do not apply the blueprint blindly: it can provision a separate database.

Inspect Render and Vercel status and logs after deployments, and repeat health, API and authentication checks. See [the verification report](docs/FINAL_VERIFICATION_REPORT.md).

## What to build next

- Implement a provider-backed LLM adapter with structured output and fallback disclosure.
- Add automated end-to-end Playwright tests to the repository CI pipeline.
- Add PostgreSQL migration and deployment smoke tests.
- Add refresh-token rotation and stricter per-route origin policies for multi-domain production.

## AI tool usage disclosure

- Lovable was used to generate and maintain the initial React/TypeScript application.
- GitHub Copilot was used to implement and verify the backend, frontend integration, tests and deployment artifacts.
- ChatGPT was not used in this repository implementation session.
