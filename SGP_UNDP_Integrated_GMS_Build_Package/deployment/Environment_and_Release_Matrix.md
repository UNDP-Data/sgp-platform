# Environment and release matrix

| Environment | Data | Identity | External writes | Purpose |
|---|---|---|---|---|
| Local | Synthetic only | Dev tenant/mock claims | Disabled | Developer feedback and unit/integration tests |
| Development | Synthetic only | Dev tenant | Sandbox only | Shared feature integration |
| Test | Synthetic; approved masked sample if essential | Test tenant | Sandbox | End-to-end, migration and QA automation |
| Staging | Production-like synthetic/approved masked | Pre-production tenant | Read-only source rehearsal | Release candidate, performance, security, restore |
| Production | Authorized operational data | UNDP Entra tenant | Approved integrations | Live service |

Promotion requires an immutable image digest, database migration set, OpenAPI diff, SBOM, test report,
vulnerability disposition, accessibility result, data-migration impact note, rollback/corrective plan and
named approver. Environment configuration comes from managed settings/Key Vault, not committed files.
