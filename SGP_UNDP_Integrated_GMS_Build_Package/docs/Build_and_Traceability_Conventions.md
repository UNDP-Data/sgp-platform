# Build and traceability conventions

Requirements use `FR-*` or `NFR-*`; screens use `UI-*`; rules use `QA-*`; KPIs use `KPI-*`; QA tests use
`TC-QA-*`. Source evidence metrics use `TBP-*`. User stories and pull requests cite all applicable IDs. API operations emit correlation IDs and
audit events that can be traced to workflow events. Database migrations are immutable and ordered.

Definition of done includes authorization, scope enforcement, validation, audit, accessibility, telemetry,
error handling, automated tests, data migration effect, documentation and rollback. A visual page that
calculates a KPI outside the governed database/API view is not complete.
