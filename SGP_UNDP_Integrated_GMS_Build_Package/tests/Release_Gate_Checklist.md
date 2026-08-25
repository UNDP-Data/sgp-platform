# Release gate checklist

- [ ] Requirement traceability has no missing or failed P0/P1 acceptance case.
- [ ] Every active QA rule passes positive, negative, re-evaluation and rule-version tests.
- [ ] Workflow role, guard, separation-of-duty, ETag and audit tests pass.
- [ ] Source row and signed-amount controls reconcile across Accepted, Quarantined, Duplicate and Ignored outcomes.
- [ ] ONEUNOPS_EXP has a signed query manifest, stable distribution key, currency/date fields and no publishable Unknown classification.
- [ ] Parallel-run KPI differences are resolved or signed by named owners.
- [ ] RLS/API cross-scope tests, dependency scan, SAST, DAST and penetration findings are accepted.
- [ ] WCAG 2.2 AA automated and manual tests pass with no critical/high defect.
- [ ] Load, queue, large-import and export performance targets pass.
- [ ] Backup restore and failed-deployment exercises meet RPO/RTO.
- [ ] Privacy, classification, retention and publication decisions are approved.
- [ ] Operations dashboards, alerts, runbooks, support rota and source owners are active.
- [ ] Training, cutover communications and read-only legacy archive are complete.
