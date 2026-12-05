# Grid participation: next integration slice

The executable model and 17 checks define behavior only, without opening access to any workspace. It is not yet wired to the UI or database. Current grid_posts RLS is workspace-scoped.

- Public listing visibility separate from lifecycle. Draft always private. Visible paused/in-progress/closed listings read-only; open or late registration accept applications subject to capacity.
- One human acts for themselves, team or company; server verifies authority (team representation policy still needs explicit definition; a company currently maps to a workspace, not a separate legal-company record). Client booleans in the pure model must never be trusted by production.
- History tracks explicit listing opens, scoped to the current account, no hidden listing details leaked.
- Application state separate from membership and assignment: pending, approved, declined. Approved participation is not authorization to read the whole source workspace, does not automatically create a paid Shard and does not change Merit. Server assignment needs explicit role/case-scoped access.
- Server must enforce uniqueness and lock the role row on approval, revalidate organizer and representative authority, enforce capacity and permissions atomically. Capacity currently counts accepted representations, not headcount; team/company headcount model requires separate decision.
- Next: create minimal publication read model and account-scoped history/application endpoints, test two unrelated accounts in isolated database; integrate map detail panel and personal history; only then enable real participation UI.
