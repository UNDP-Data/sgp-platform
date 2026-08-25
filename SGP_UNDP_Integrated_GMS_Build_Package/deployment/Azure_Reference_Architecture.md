# Azure reference architecture

## Production topology

Front Door/WAF terminates the public endpoint and routes to the web application and API gateway. Entra ID
authenticates UNDP users. The web client uses authorization-code flow with PKCE. The API runs on managed
containers or App Service in at least two availability-zone instances. A separate worker deployment reads
Service Bus jobs for imports, QA evaluation, exports and notifications. PostgreSQL Flexible Server uses
private networking, zone-redundant high availability, encryption and point-in-time recovery. Blob Storage
retains documents, immutable source snapshots and generated exports. Key Vault stores secrets/certificates.
Application Insights/OpenTelemetry receives traces, metrics and redacted logs.

```mermaid
flowchart TB
  E["Entra ID"] --> F["Front Door and WAF"]
  F --> W["Web / embedded KLP"]
  F --> G["API gateway"]
  G --> A["GMS API"]
  A --> P[("PostgreSQL HA")]
  A --> S["Blob storage"]
  A --> Q["Service Bus"]
  Q --> J["Worker jobs"]
  J --> P
  J --> S
```

All data services use private endpoints. Network security groups allow only required east-west traffic.
Production administrators use privileged identity management and audited break-glass procedures. Managed
identities replace embedded keys. The publication projection is logically and permission isolated from
operational data even when delivered through the same API deployment.

## Scaling and resilience

API and workers scale independently. Queue length, p95 latency and database saturation drive autoscaling.
Imports stream to staging and do not hold large transactions during file parsing. Canonical apply remains
atomic per source partition/batch. Use read replicas or a reporting cache only after measuring; replicas
may not serve official reports until lag is below the defined threshold. Cross-region recovery is tested
annually and requires a documented data-residency decision.

## Delivery pipeline

Pull requests run formatting, lint, unit, contract, database migration, RLS, accessibility, dependency and
secret scans. Main builds immutable signed images and a software bill of materials. Staging deployment runs
smoke, migration, synthetic journey, performance and DAST tests. Production uses approval and canary/slot
deployment. A migration is forward-only; rollback uses application compatibility or a corrective migration.
