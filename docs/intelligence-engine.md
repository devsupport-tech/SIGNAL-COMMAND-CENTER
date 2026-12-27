# SIGNAL intelligence engine

## Initial sources
- DataForSEO organic SERPs, ranked keywords, competitor domains.
- Public ad libraries: Meta and Google. Store public creative metadata and source links, not inferred private spend or conversions.
- Business listings and permitted public business contact enrichment.

## Execution
Server-only adapter. Credentials supplied by Coolify or n8n secret storage. No browser exposure. Do not expose a paid query route until server-side authentication, tenant authorization, quotas, and audit logging are implemented.

## Storage model
Business workspace, tracked competitor, keyword, research run, source observation, campaign proposal, approval, conversion event. Every observation has source, observed_at, workspace_id and provenance. Separate estimated metrics from observed metrics.

## Cost controls
Default 10 SERP results or 20 Labs results per request. Add per-workspace daily budget, request deduplication and cache before scheduling. No automatic paid advertising activation.

## Acceptance
Mock API tests, real credential check, one explicitly approved live request, verify reported cost, verify tenant isolation, then enable dashboard research.
