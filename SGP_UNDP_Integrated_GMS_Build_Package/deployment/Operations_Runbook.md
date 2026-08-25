# Operations runbook

## Daily checks

Verify API/error/latency SLOs, queue age, PostgreSQL storage/connections/replication, backup status, source
freshness, query manifests, Accepted/Quarantined/Duplicate/Ignored row and amount identities, duplicate
impact, unknown expenditure classifications, reconciliation variances, expiring certificates
and failed notifications. Alerts link to correlation IDs and a specific runbook action.

## Source failure

Acknowledge the alert; identify the last good snapshot; stop dependent publication; preserve the failed
payload and error evidence; contact the named source owner; rerun only after checking idempotency; compare
controls with the previous successful run; and record incident resolution. Never substitute last-known data
without displaying its age and obtaining the report owner's decision.

## Database recovery

Declare incident and write freeze, capture recovery target, restore to an isolated server, validate schema,
row/control totals and audit continuity, have business/finance owners validate, then perform controlled
traffic switch. Run quarterly restore exercises and document achieved RPO/RTO.

## Security incident

Follow UNDP incident procedures; preserve evidence; revoke tokens/service credentials; restrict affected
endpoints; identify accessed entities from audit logs; engage data protection; patch and rotate; validate
clean deployment; and perform post-incident review. Do not put sensitive payloads in ticket comments.

## Failed deployment

Stop rollout, retain logs and release manifest, route traffic to the previous compatible slot, and apply a
corrective migration if the database changed. Never run destructive ad-hoc SQL to imitate rollback.
