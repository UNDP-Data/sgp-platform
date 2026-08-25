# API contract

The gateway publishes this contract at `/api/v1`. Operation IDs are stable and used in telemetry and
authorization tests. Breaking semantics require a new major path; deprecation is announced at least one
supported release in advance. Version 1.1 adds the expenditure source key, type/currency/date lineage and
four-bucket import-control fields without changing the `/api/v1` base. Writes require an idempotency key and conditional updates use ETags.
OAuth scopes are coarse gateway permissions; business role and country/region scope are always resolved
server-side. Generate clients and contract tests from `openapi-v1.yaml`; do not hand-maintain divergent
frontend DTOs. ONEUNOPS_EXP uploads require a signed query manifest; the record-outcome endpoint exposes
Accepted, Quarantined, Duplicate and Ignored evidence without returning unredacted restricted fields.
