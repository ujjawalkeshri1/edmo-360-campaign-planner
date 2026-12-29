# EDMO 360 Data Model

```mermaid
erDiagram
  USER ||--o{ WORKSPACE_MEMBERSHIP : holds
  WORKSPACE ||--o{ WORKSPACE_MEMBERSHIP : contains
  WORKSPACE ||--o{ CAMPAIGN : owns
  USER ||--o{ CAMPAIGN : creates
  CAMPAIGN ||--o{ RECOMMENDATION : has
  CAMPAIGN ||--o{ ASSET : generates
  CAMPAIGN ||--o{ AUDIT_LOG : records
  CAMPAIGN ||--o| LAUNCH_RECORD : launches
  USER ||--o{ AUDIT_LOG : acts
```

- `users`: account identity and securely hashed password.
- `workspaces`: institution and workspace identity.
- `workspace_memberships`: tenant-scoped role and owner status.
- `campaigns`: event brief and server-controlled lifecycle state.
- `campaign_recommendations`: channel, audience, budget and estimates.
- `assets`: typed campaign content, versions and approval metadata.
- `audit_logs`: append-only authenticated workspace actions.
- `launch_records`: immutable simulated launch snapshots and idempotency keys.
