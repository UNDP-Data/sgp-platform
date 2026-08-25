# Implementation handoff brief

Build a single UNDP SGP product with embedded operational GMS and publication/KLP views. Do not recreate
workbook tabs literally. Implement the screen catalogue as task-first modules backed by the versioned API
and governed PostgreSQL views. Preserve stable IDs from the catalogues in code, tests, telemetry and audit.

Use a modular monorepo or equivalent with `web`, `api`, `worker`, `database`, `contracts` and `tests` units.
Generate API types from OpenAPI. Apply migrations in CI. Implement authorization once in a policy layer and
again through RLS. Make workflow transitions transactional and ETag-protected. Implement imports as staged,
checksummed jobs with query manifests and Accepted, Quarantined, Duplicate or Ignored row/amount outcomes.
For ONEUNOPS_EXP, require voucher plus stable distribution key, posting date, currency/USD basis, governed
delivery/fee/other classification and visible duplicate impact. Never load `PO-Line CONCAT` or
`PO-Amount CONCAT` as identity. Implement QA rules as versioned strategies with deterministic evidence.

Release order: foundation/identity/reference/import framework; projects/grantees/QA; allocations/portfolio;
finance/reconciliation/reporting; COB/AWP; transition/projections/publication; workbook cutover. A release is
not complete without accessibility, telemetry, audit, migration and acceptance evidence.
