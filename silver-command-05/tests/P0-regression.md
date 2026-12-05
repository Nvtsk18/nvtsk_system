# P0 API regression plan
Run only against isolated local Supabase with real authenticated test users and actual Storage uploads. Never use production credentials.

1. Create two workspaces with distinct owners and confirmed member accounts. Verify each owner cannot read or mutate the other workspace through company_dna, learning_history, team_list, assign_case_team and workspace_snapshot.
2. Create a team with one member. Assign a Case. Creating a Shard for another workspace member must fail. Creating one for the roster member must succeed.
3. Create a Case with an existing Shard outside the selected team. Assignment must fail.
4. Create two forecasts for the same Case, upload real evidence as assigned member, submit and accept via normal RPCs, confirm work logs. Confirm first forecast result; second must fail, including concurrent requests.
5. Forecast for a different team in same workspace must not produce a confirmed result.
6. Verify company Merit equals ledger sum even when member belongs to two teams.
7. Verify anonymous RPC calls fail. Verify revocation removes access.

Status: scenarios specified, not executed. Use disposable fixtures and actual API sessions.
