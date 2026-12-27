# SIGNAL data foundation rollout

The independent Coolify-hosted Supabase instance is separate from STUDIO and CORA. The public HTTPS gateway is `https://supabase.signal.mjhcompanies.us`. Do not expose PostgreSQL or use a CORA Supabase credential for this database.

## Deployment gates
1. Inspect the existing dedicated database's public tables, confirm no `signal_*` conflicts, and verify a restorable backup. This file is a one-time bootstrap, not an automatically executed migration.
2. Validate `db/bootstrap.sql` and `db/verify.sql` in a disposable same-version Supabase instance using `psql -v ON_ERROR_STOP=1 -f ...`. Review the results, then approve the production change. Apply only to the dedicated SIGNAL database.
3. Provision business workspaces and membership rows after actual Supabase Auth users are verified. Do not seed invented users or grant all users portfolio access.
4. Create a dedicated SIGNAL credential in central n8n. Store secret values only in n8n Credentials or a protected server secret store. Do not paste service-role keys into chat or commit keys. For a backend integration with a broad service credential, limit callable workflows and check the business ID against an approved workspace registry. Prefer scoped per-business service identities for future integrations.
5. Configure dashboard browser authentication using a public/publishable key and user session. RLS controls business access. The service role stays server-side. Wire real workspace reads only after the membership check; the current workspace selector is visual only.
6. Keep campaign proposals separate from execution. An approved proposal is not permission to spend money; a separate audited dispatch workflow must check approval, budget and recipient. Never infer private third-party advertising metrics.
7. Test the API using an authorized service credential, an authenticated member and a non-member. Leave backup and SMTP configuration as separate work items until verified.

## Database contract
Eight tables cover businesses, memberships, integration state, market signals, company-level leads, campaign proposals, workflow runs and audit records. All tables enable RLS and revoke anonymous access. Authenticated clients have tenant-scoped reads only. All writes are backend-controlled; no public signup or automatic membership grant is assumed. Campaign execution is deliberately not implemented.

No provider secrets or individual disaster-victim targeting data belongs in these tables. Source provenance is required for research records.

## Verification
`db/verify.sql` is a staging-only rollback test with synthetic users. Check actual test results before marking the migration ready. The database bootstrap does not connect n8n or modify the dashboard.
