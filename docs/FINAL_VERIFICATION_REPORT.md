# Final Verification Report

Verification date: 2026-12-29

## Verdict: ready for submission

An end-to-end synthetic campaign reached simulated launch in production, and the isolated PostgreSQL migration checks passed. Fresh Chrome contexts verified both demo roles and the same-origin proxy with third-party cookies explicitly blocked. The live API enforced the new normalized-claim checks. This is assignment-prototype readiness, not a production-security certification; no rule-based matcher can detect every possible misleading claim.

## Requirement coverage

PASS applies only to the evidence stated. PARTIAL means an aspect remains unverified or limited; this table does not certify every possible input or interface control.

| Area | Status | Evidence |
| --- | --- | --- |
| Brief and saved campaign | PASS | Production synthetic campaign was created and persisted on reload. After the event-time correction, the API and Launch Center showed the original 17:00 America/New_York. |
| Channel planning | PASS | Production generated six strategies, allocated $1,500 to Google Search, displayed 50 estimated registrations and explicitly approved the plan. |
| Creative generation | PASS | Production generated an ad, landing page and form; local generation also succeeded without an API key. |
| Edits, regeneration and approvals | PASS | Production regeneration replaced an approved ad with a draft. Backend and isolated PostgreSQL tests cover edit and plan-change invalidation with foreign keys enforced. |
| Length and consent checks | PASS | Backend tests cover 30/31 and 90/91 boundaries, Unicode, missing and preselected consent; frontend tests cover matching boundaries. Production approval without consent returned 422. |
| Prohibited promises | PASS (tested cases) | Server approval and launch checks enforce normalized claim rules, tested with direct API requests and representative admission and outcome variants, including negations. Live approval rejected a normalized claim and accepted a disclaimer. Phrase matching cannot recognize every paraphrase. |
| Launch gating and simulation | PASS | Production rejected an unapproved launch with 422, required explicit confirmation, completed a simulated launch and rejected a different-key duplicate with 409. No real ads were launched. |
| Marketing and Admissions roles | PASS | Production Marketing login reached the dashboard; Admissions saw the restricted page, and direct campaign, audit and launch requests returned 403. |
| Audit records | PASS | Sixteen production synthetic-campaign records contained actor, timestamp and action. Tests retain asset references after plan changes. |
| Persistence | PASS | Production launch persisted on reload, as required; local SQLite persistence also survived a backend restart. Production persistence after a backend restart was not independently verified. |
| Offline generation | PASS | A local real API generated assets with the template provider and no external API key. |
| Test coverage | PASS | 78 backend and 59 frontend tests passed locally, including authorization, compliance and launch gates. |
| Documentation | PASS (content inspected) | README includes two setup commands, architecture, data model, decisions, limitations, AI usage, future work and evaluator walkthrough. The complete setup scripts were not executed end to end. |
| Live deployment | PASS (behavior) | Public frontend, health and docs returned HTTP 200. GitHub reported Vercel success, and the current proxy and claim behavior were observed live. Render's exact active commit and logs were not independently available. |
| Submission | PENDING USER | Both demo accounts were accessible in fresh contexts. The user must submit the repository and deployed prototype links; no submission was sent. |
| External LLM provider | NOT APPLICABLE | Optional adapter is not implemented. |
| Conversational workflow | PARTIAL | Optional parser exists; a complete conversational workflow was not verified. |

These are grouped categories, not a guarantee that every mandatory control or browser path was exercised.

## Issues reproduced and corrected

1. Claim checking previously allowed a denial elsewhere to suppress a separate prohibited claim. Matching is now per claim, including claims split across fields. It remains a limited phrase matcher requiring human review.
2. Plan changes caused foreign-key failures when deleting assets with audit references or recommendations before assets. Migration `20261229_0003` preserves historical asset identifiers; dependent deletion ordering and regression tests were corrected.
3. Landing-page and form launch references shared a snapshot key. New snapshots use asset IDs; historical snapshots were not rewritten and may be incomplete.
4. Client and server character counts differed for supplementary Unicode characters. Tested counters now use matching code-point counts.
5. Preselected consent was rejected but omitted from compliance failures; the response now reports it.
6. The Windows startup script invoked Alembic from the wrong directory; the corrected invocation reached head on an isolated SQLite database.
7. An example brief and backend fixture used a fixed near-term date; both now choose a future date.
8. PostgreSQL returned a timezone-aware event as UTC, and the API paired its UTC clock time with the campaign's local timezone. The correction converts aware timestamps to the campaign timezone while retaining SQLite's naive wall time. Winter, summer, date rollover and naive timestamps passed regression tests; the live API and Launch Center subsequently showed the original local time.
9. Approval accepted the claims "Admission is certain" and "Employment is certain". Local backend and frontend checks now reject these tested claims, and the live API returned 422 for approval of each.
10. Fresh Chrome with explicit third-party-cookie restrictions blocked authentication cookies. The Vercel build now uses a same-origin API rewrite, verified live with those restrictions enabled.
11. Claim checking now normalizes Unicode compatibility characters, invisible separators and hyphens, and handles additional promise wording and negated disclaimers. Direct-API tests also check that supplied compliance data cannot override server checks, and launch rechecks previously approved content.

## Automated verification

| Check | Result |
| --- | --- |
| Backend suite | 78 passed, 0 failed; 132 warnings. |
| Frontend suite | 59 passed in 4 files, 0 failed. |
| TypeScript | Passed. |
| Lint | 0 errors; 7 Fast Refresh warnings in reusable component/provider modules. One warning was eliminated by moving a shared helper; remaining exports were retained to preserve their APIs. |
| Production build | Passed. |
| npm audit | 0 vulnerabilities reported at the audit. |
| pip-audit of backend requirements | No known vulnerabilities reported at the audit. |
| Docker build/container imports | NOT TESTED: Docker unavailable. |
| SQLite migrations | Fresh upgrade through `20261229_0003`, upgrade with existing audit data, foreign-key checks and guarded downgrade tested on isolated databases. |
| PostgreSQL/Neon migrations | PASS on isolated test branch: verified the branch identity from PostgreSQL, upgraded `0002` to `0003` and repeated the upgrade, preserved synthetic audit references and original user/workspace data, and enforced the asset foreign key. Fresh initialization and API integration also passed in a separate disposable database. |

The test branch initially contained no campaign, asset or audit rows, so a synthetic historical asset and audit were inserted to test the backfill. The fresh database exercised registration, planning, approval and invalidation, compliance, consent, launch, duplicate prevention, audit preservation and workspace isolation; it was removed after success. An earlier failed-harness database remains on the test branch. The corrected test request passed; no production database was reset or truncated.

## Browser and API verification

### Local isolated database, real API

- Marketing login, six strategy options, planning, generation, three approvals and a confirmed simulated launch passed.
- Pre-approval launch returned 422; a different-key duplicate returned 409. Audit records contained actor, timestamp and action.
- Launch survived reload and backend restart. A separate workspace received 404 for another workspace's campaign, audit and asset.
- Every UI control was not individually exercised.

### Public deployment

- Frontend, backend `/health` and `/docs` returned HTTP 200. One earlier health request returned 502 before a subsequent 200; its cause was not verified.
- A synthetic workspace registered and completed campaign creation, strategy generation, budget allocation, plan approval, creative generation and simulated launch. Reload retained the launch and the dashboard showed one launched campaign.
- Prohibited admission text and missing consent each blocked approval with 422. Regeneration invalidated an approved ad. Unapproved launch returned 422, and a different-key duplicate returned 409.
- After the certainty-claim correction was pushed, a second synthetic workspace and draft campaign were created; approval of both "Admission is certain" and "Employment is certain" returned 422. The synthetic user was logged out and temporary session storage cleared.
- Sixteen audit records included actor, timestamp and action. A second synthetic workspace had no campaigns and received 404 for the first workspace's campaign and audit.
- Marketing demo login and logout, Admissions restriction and direct API 403s, synthetic logout, `/auth/me` 401, protected-route redirect and synthetic login again passed.
- The event created for 17:00 America/New_York was returned as 22:00 on the previously deployed backend. After the correction was pushed, the live API returned 17:00 and the Launch Center displayed 17:00 America/New_York.
- After that check, synthetic logout redirected to login, `/auth/me` returned 401 and the temporary browser session-storage credentials were removed.
- Before the proxy correction, fresh isolated Chrome contexts successfully logged in and out as Marketing and showed the Admissions restriction. With Chrome's explicit third-party-cookie restriction enabled, sign-in failed and Chrome reported `UserPreferences` as the blocked-cookie reason. Every route and every possible browser-back/session-expiry case were not fully tested.
- After deployment, fresh Chrome contexts both with and without explicit third-party-cookie blocking passed Marketing login, refresh and logout, Admissions login and logout, and a direct Admissions campaigns request returned 403. Login requests used the frontend origin; the session cookie was first-party, Secure and HttpOnly.
- A new synthetic draft tested the live API directly: normalized `ＧＵＡＲＡＮＴＥＥＤ-admission` was rejected with 422 even when the approval request supplied forged compliance data; `We cannot guarantee admission.` was accepted. The synthetic user was logged out and temporary session storage cleared.

## Deployment and security

- GitHub `main` contains the verified migration and earlier corrections through `98af19f`; the user reported Render live at that commit and migration `0003` completed. Render deployment ID and logs were not independently accessible.
- Time-zone correction `db7696e` was pushed after its local tests; GitHub reported Vercel success, and the corrected behavior was observed in the live backend and frontend. This behavior does not independently identify the active Render commit.
- Compliance correction `7f94ae7` passed the full local suites; GitHub reported Vercel success and the live backend rejected both newly tested certainty claims. Render's exact active commit and logs were not independently available.
- GitHub reported Vercel success for `49495cb`; the deployed same-origin authentication and normalized-claim behavior were verified as described above. Render's exact active commit and logs were not independently accessible.
- The user confirmed the production revision was `20261229_0002` before deployment and that a recovery option was available. Its details were not independently inspected.
- The tracked-file/history check found no assignment PDFs; the local assignment directory remains ignored. A local scan of reachable blobs found no matches for selected common credential patterns; this is not a guarantee that every possible secret was detected.
- Public demo credentials are seeded in production. Do not use the installation for real private data without changing that policy and hardening the service.
- Logout removes the browser cookie but does not revoke a previously copied JWT before expiry. Authentication throttling is process-local. The Vercel same-origin proxy was verified live.
- No paid resources were created during verification. Hosting settings and production environment variable values were not independently inspected.

## Required next actions

1. Optionally confirm the latest Render deployment's commit and logs when dashboard access is available.
2. Use human review for claims; deterministic matching cannot guarantee detection of every prohibited paraphrase. Docker execution and complete setup-script execution were not verified.
3. Verify evaluator access, then submit the GitHub repository and deployed prototype links as required by the assignment. The user must submit them; no submission was made automatically.
