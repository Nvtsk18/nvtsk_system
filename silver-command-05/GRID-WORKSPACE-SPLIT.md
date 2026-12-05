# Grid / Workspace · phase 1

Implemented navigation only; no database or production changes.
- Work (left): own Cases, Shards, finance, stock, teams and time.
- Grid (center): map and existing workspace-scoped feed. Map remains explicitly demo.
- Management (right): profile, workspace settings and team links.
- Silver Island: separate message shortcut.
- Existing IDs, handlers and permissions retained. No fake public application flow.

Phase 2 release gate (not implemented): public/minimal Case listings with explicit publish visibility independent of work state; draft private; applicant role and authorized individual/team/company representation; organizer approval; private viewed history, applications and active assignments; idempotent approval, capacity, account isolation and RLS; no private finance/stock/evidence disclosure; no production deployment before tests and approval. Existing workspace-scoped publication is not a public network.
