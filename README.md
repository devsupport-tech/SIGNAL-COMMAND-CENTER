# SIGNAL Command Center

Standalone multi-tenant market intelligence, lead generation and paid advertising platform. SIGNAL is also the AI chief of staff. Independent from STUDIO, with future coordination through CORA and business chiefs of staff.

## Product scope
- Executive dashboard and business workspace switching
- Market, competitor, advertising, SEO and audience intelligence
- Lead discovery, enrichment and qualification
- Property, construction and disaster market intelligence
- Google and Meta campaign management, approvals and budget controls
- Conversion tracking and revenue attribution
- Agent management and integration health

## Proposed architecture
Next.js and TypeScript dashboard, Supabase Auth and Postgres with tenant isolation, n8n workflows, Cloudflare API gateway, Coolify deployment, and future MCP access. Proposed host: signal.mjhcompanies.us.

## Initial milestones
1. Application scaffold, authentication and tenant-aware dashboard.
2. SIGNAL agent and integration configuration.
3. DataForSEO and competitor ad intelligence adapters.
4. Lead discovery and enrichment.
5. Google and Meta reporting, then approved campaign management.
6. Conversion and revenue reporting.
7. Chief-of-staff interoperability.

## Guardrails
Keep secrets server-side. Use licensed or permitted data sources. Do not infer exact competitor visitors or private campaign performance. Require explicit approval and enforce spending caps before paid campaign changes. Maintain tenant isolation and audit logs. Do not target individual disaster victims using incident records.

## Status
Project charter only. No live integrations, deployed dashboard, or active advertising campaigns yet.
