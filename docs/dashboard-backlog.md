# Dashboard delivery backlog

Owner: SIGNAL. Deployment: GRID. Executive oversight: CORA.

- P0: verify existing shell and responsive navigation, business workspace selector, empty-state KPIs.
- P0: server-side authentication and tenant authorization before live data or paid queries.
- P0: integration health and DataForSEO research with quotas and audit records.
- P1: competitor watchlists, lead qualification, campaign proposals and approval gates.
- P1: activity feed, date filters, drilldowns, retry and partial failure states.
- P2: attribution, executive reporting, accessibility and regression tests.

Acceptance: each module must have tested loading, empty, error and success states. No invented live metrics. CI must pass before GRID deploys. No automatic ad spend. Keep STUDIO independent.
