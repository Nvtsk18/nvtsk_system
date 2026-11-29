# NVTSK QA Lab
Workflow: .github/workflows/nvtsk-qa.yml
The database job uses only local Supabase on the GitHub runner. No production URL, credentials, or data are required.
Prerequisite: export reviewed schema-only migrations into supabase/migrations in dependency order, including storage bucket policies and triggers. Do not export user records or secrets. The workflow deliberately fails if migrations are absent.
The SQL test uses synthetic fixtures and rollback; it checks database metadata, not actual uploaded bytes. Add a separate Storage API test with local test accounts before release.
Release criteria: successful engine tests, SQL integration tests, real local Storage upload, two-account browser test, Grid tests. No automatic deployment.
