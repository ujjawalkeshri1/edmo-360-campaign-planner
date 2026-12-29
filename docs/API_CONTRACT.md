# EDMO 360 — FastAPI contract

All endpoints are relative to `VITE_API_BASE_URL`, default `http://localhost:8000/api/v1`. JSON uses snake_case. Identifiers are UUID strings; dates are ISO `YYYY-MM-DD`, timestamps ISO 8601 UTC, budgets numeric USD. The frontend sends `credentials: include`. Types are in `src/types/campaign.ts`; requests in `src/services/api.ts`.

## Workspace and registration endpoints

- `POST /auth/register`: transactional workspace, user and Marketing membership creation.
- `GET /auth/me`: authenticated user, active workspace and membership role.
- `GET /workspaces`: memberships visible to the authenticated user.
- `GET /workspaces/current`: active workspace and owner status.
- `PATCH /workspaces/current`: owner-only workspace name and institution updates.

Example registration:

```json
{
  "institution_name": "Example University",
  "workspace_name": "Example Marketing",
  "full_name": "Taylor Example",
  "email": "owner@example.edu",
  "password": "StrongPass123",
  "confirm_password": "StrongPass123"
}
```

Every campaign, asset, launch and audit response is scoped by the workspace in the authenticated JWT cookie. Campaign and asset identifiers from another workspace return 404; role mismatch returns 403.

## Authentication and security

Use an HttpOnly session cookie. FastAPI must validate the session and Marketing role on EVERY campaign, recommendation, asset, readiness, audit, and assistant endpoint. Frontend guards are presentation, not security. Configure CORS for the exact frontend origin, `allow_credentials=True`; never use wildcard origin with credentials. Cross-site published cookies need Secure/SameSite configuration appropriate to the backend domain and CSRF protection. Never trust a client-provided role or approval status.

- `POST /auth/login`: `{ "email": "marketing@example.edu", "password": "MarketingDemo123!" }` → User and session cookie.
- `GET /auth/me`: User, or 401 for no/expired session.
- `POST /auth/logout`: clears cookie, returns 204 or JSON null.

User: `{ id: UUID, name: string, email: string, role: "MARKETING" | "ADMISSIONS" }`.
Fictional demo accounts: `marketing@example.edu` / `MarketingDemo123!`, and `admissions@example.edu` / `AdmissionsDemo123!`. Production account provisioning is the backend's responsibility.

## Models

Brief:

```json
{
  "event_type": "Webinar",
  "program": "Online MBA",
  "event_title": "Discover your future: Online MBA",
  "event_date": "2027-01-14",
  "event_time": "17:00",
  "time_zone": "America/New_York",
  "target_audience": "Working professionals looking to advance their careers",
  "registration_goal": 200,
  "budget": 4000
}
```

Event types: Webinar, Open House, Information Session, Campus Tour, Application Workshop, Virtual Recruitment Event. Program strings support the prescribed programs and Other. Title ≥4 characters, audience ≥5 characters, positive budget, positive integer registration goal. Dates, time zones, supported fields, and sensible ranges must also be validated by FastAPI.

Campaign: all Brief fields plus `id`, `status`, `created_at`, `updated_at`, `launched_at: string | null`, `recommendations: Recommendation[]`, `assets: Asset[]`. This frontend's contract returns expanded Campaign objects from list, detail, and campaign mutation endpoints, enabling coherent dashboard and center metrics. If the backend uses compact list responses, adapt `getWorkspace` to hydrate details before switching on real mode.

Campaign statuses: DRAFT → RECOMMENDATIONS_READY → PLAN_APPROVED → ASSETS_DRAFTED → READY_TO_LAUNCH → LAUNCHED. Every mutation returns authoritative updated state. Content edits/regeneration before launch move READY_TO_LAUNCH back to ASSETS_DRAFTED if approval is invalidated. LAUNCHED is immutable.

Recommendation:

```json
{
  "channel": "Google Search",
  "target_audience": "Prospective MBA students",
  "reason": "Capture active searches for your program.",
  "cost_per_registration": 25,
  "allocated_budget": 1000,
  "selected": true
}
```

Exactly six recommendations: Meta Ads, LinkedIn Ads, Google Search, Retargeting, Organic Social, Email Marketing. Costs are positive backend assumptions. Allocations are nonnegative numeric USD. Estimates sum `floor(allocated_budget / cost_per_registration)` for selected channels only. No live performance metrics are claimed.

Asset:

```json
{
  "id": "00000000-0000-4000-8000-000000000010",
  "campaign_id": "00000000-0000-4000-8000-000000000001",
  "asset_type": "AD",
  "channel": "Google Search",
  "content": {
    "headline": "Explore our Online MBA",
    "description": "Meet our faculty at our next webinar.",
    "call_to_action": "Register now"
  },
  "status": "DRAFT",
  "version": 1,
  "updated_at": "2026-12-29T12:00:00Z",
  "compliance": [
    { "name": "Headline length", "passed": true, "message": "Use a headline of 1–30 characters." }
  ]
}
```

Asset types: AD, LANDING_PAGE, REGISTRATION_FORM. Statuses: DRAFT, APPROVED.

- AD content: `headline`, `description`, `call_to_action` strings. Google headline 1–30 characters, description 1–90.
- LANDING_PAGE content: `hero_title`, `subtitle`, `description`, `event_details`, `program_details`, `benefits` (newline-separated), `call_to_action`.
- REGISTRATION_FORM content: `first_name`, `last_name`, `email`, `program_interest`, `email_consent`, `consent_default` as `"true"`/`"false"` strings (content is a string map). Consent must be included with `email_consent: "true"`, `consent_default: "false"`; it is rendered unchecked. Preview does not collect data.
  ComplianceCheck: `{ name: string, passed: boolean, message: string }`. Backend must check all content fields for admission/outcome guarantees, Google limits, and email consent. The demo adapter's pattern checks are not a replacement for production validation.

AuditEvent: `{ id: UUID, timestamp: ISO timestamp, user: string, role: "MARKETING" | "ADMISSIONS", action: string, campaign_id: UUID, campaign: string, asset: string | null, details: string }`. Actions used: CREATED, EDITED, GENERATED, REGENERATED, PLAN_APPROVED, ASSET_APPROVED, LAUNCHED. Display unknown actions as readable text too. Backend writes audit records transactionally.

Readiness: `{ ready: boolean, checks: [{ label: string, passed: boolean }] }`. Verify approved plan, selected channels, budget, one approved ad per selected channel, approved landing page, approved form, valid compliance, and not already launched.

## Endpoint matrix

| Method | Path                                     | Request                                 | Success response                                               |
| ------ | ---------------------------------------- | --------------------------------------- | -------------------------------------------------------------- |
| GET    | /campaigns                               | none                                    | Campaign[]                                                     |
| POST   | /campaigns                               | Brief                                   | Campaign (201 or 200)                                          |
| GET    | /campaigns/{id}                          | none                                    | Campaign                                                       |
| PATCH  | /campaigns/{id}                          | Brief                                   | Campaign; brief changes allowed only in DRAFT                  |
| POST   | /campaigns/{id}/recommendations/generate | none                                    | Campaign with six recommendations                              |
| PATCH  | /campaigns/{id}/recommendations          | `{ recommendations: Recommendation[] }` | Campaign                                                       |
| POST   | /campaigns/{id}/approve-plan             | none                                    | Campaign; only after explicit user confirmation                |
| GET    | /campaigns/{id}/assets                   | none                                    | Asset[]                                                        |
| POST   | /campaigns/{id}/assets/generate          | none                                    | Campaign with draft assets                                     |
| PATCH  | /assets/{id}                             | `{ content: Record<string,string> }`    | Asset; increment version, reset to DRAFT, invalidate readiness |
| POST   | /assets/{id}/regenerate                  | none                                    | Asset; increment version and reset approval                    |
| POST   | /assets/{id}/validate                    | none                                    | Asset with current compliance checks                           |
| POST   | /assets/{id}/approve                     | none                                    | Asset APPROVED, or 422 with blocking violations                |
| GET    | /campaigns/{id}/readiness                | none                                    | Readiness                                                      |
| POST   | /campaigns/{id}/launch                   | none                                    | Campaign with LAUNCHED and launched_at; SIMULATED only         |
| GET    | /audit                                   | none                                    | AuditEvent[]                                                   |
| GET    | /campaigns/{id}/audit                    | none                                    | AuditEvent[]                                                   |
| POST   | /assistant/parse-brief                   | `{ message: string }`                   | `{ brief: Partial<Brief>, missing_fields: string[] }`          |

Campaign responses include `revision`; recommendation responses include `estimated_registrations`.
Plan and asset approvals require `{ "confirmed": true }`; asset approval also requires
`{ "expected_version": 1 }`. Launch requires `{ "confirmed": true, "expected_revision": 1,
"idempotency_key": "unique-client-key" }`.

List/audit filtering is currently client-side over the returned rows. The assistant is optional, backend-only, and never approves or launches. If returned fields are complete and valid, the user explicitly confirms before the frontend POSTs a draft.

## Errors

Use `{ "detail": "Human-readable reason" }`, `{ "message": "Human-readable reason" }`, or FastAPI `{ "detail": [{ "loc": ["body", "field"], "msg": "Validation message", "type": "..." }] }`.

- 400: invalid request.
- 401: absent/expired session; frontend returns to sign-in.
- 403: non-Marketing role; deny workspace.
- 404: campaign/asset not found.
- 409: workflow conflict, locked plan, launched content, duplicate launch.
- 422: invalid brief, budget overflow, blocking asset violation, incomplete launch checklist.
- 500/503: backend/generation unavailable; show error and allow retry, never simulate success.
- Network errors: clear connection message, never demo fallback.

On approval/launch, recheck state in one backend transaction and use appropriate concurrency control. The browser only shows success after the API responds successfully. Regeneration may be asynchronous in a future backend; this contract currently expects a completed draft response.
