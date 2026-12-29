# EDMO 360 Architecture

```mermaid
flowchart LR
  Browser[React TanStack Start UI] -->|credentialed API requests| API[FastAPI]
  API --> Auth[JWT cookie sessions]
  Auth --> Tenant[Workspace membership authorization]
  Tenant --> Campaigns[Campaign services]
  Campaigns --> Compliance[Compliance engine]
  Campaigns --> Assets[Template generator]
  Campaigns --> Audit[Transactional audit logs]
  Campaigns --> DB[(SQLite local or PostgreSQL production)]
```

The frontend is the workflow and presentation layer. FastAPI remains authoritative for authentication, workspace membership, role checks, state transitions, budgets, approvals, launch gates and audit writes.

Each authenticated JWT identifies the active workspace. Campaign, asset, launch and audit database operations are filtered by the verified workspace and Marketing membership.
