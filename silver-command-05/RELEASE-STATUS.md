# Silver Command 120 RC1 · 2026-11-29

Working branch `grid-mobile-adaptive`. Production baseline is v119 on Pages. Pilot release gate is open for testing only.

- Supabase project snpdrgwenzknbwkmgftl has 22 migrations, matching all repository version/name pairs. No production writes. Email enabled, Google provider disabled.
- At 24d5ef3, [NVTSK QA Lab](https://github.com/Nvtsk18/nvtsk_system/actions/runs/46303653155) reset an isolated local Supabase database. Four Auth API accounts completed the transaction path with a real uploaded WebP, private roster, repeated Case request, two approvals, one ledger credit, payment confirmation, learning and password re-login.
- Candidate fixes the remote CDN dependency, session-bound queue, mid-request close, scoped media recovery, role guards and mobile workspace. A browser without Web Locks only sends online. Mobile tabs use the existing map, workspace, Silver Island and scoped profile data.
- Locally passed four mandatory suites, legacy model, training maps and estimates. Chromium measured no horizontal overflow on public training maps and cloud login at 320/375/390/430/1440. Mobile and desktop reference images inspected. The design of authenticated pages needs a final check against the CI screenshots.
- Check this commit's NVTSK QA Lab (API + browser), Adaptive integration tests and both Silver Command browser jobs. No live OAuth login or multi-device field approval recorded. Do not merge until all applicable gates pass.
- Rollback for a future merge: revert the deployment merge on main, redeploy Pages, verify the previous revision and registration in a fresh and an already-controlled browser. Candidate adds migration 23 for retry-safe payments and scoped upload recovery. Keep it on the test stack until release approval. Its RPCs are backward compatible, so a frontend rollback can retain the migration. Preserve IndexedDB, sessions and pending queues.
