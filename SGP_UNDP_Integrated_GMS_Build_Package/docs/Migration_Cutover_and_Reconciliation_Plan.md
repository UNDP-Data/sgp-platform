# Migration, cutover and reconciliation plan

## Workstreams

1. Governance: name data owners, approve mappings and define sign-off tolerances.
2. Extraction: preserve source files, checksums, export dates, workbook versions and connection metadata.
3. Standardization: map countries, phases, funds, statuses, focal areas, categories and institutions.
4. Identity: resolve duplicate project numbers and grantees using a signed exception register.
5. Finance: match source keys, reconcile control totals and retain unmatched items as visible exceptions.
6. Workflow: seed opening approved revisions and historical events without inventing approvals.
7. Verification: parallel reporting, sampling, owner sign-off and restore rehearsal.

## Reconciliation levels

Reconcile source row count, distinct source key count, Accepted, Quarantined, Duplicate and Ignored counts,
their signed amounts and canonical amount. The identity
`source = accepted + quarantined + duplicate + ignored` must hold for rows and amounts. For expenditure,
also reconcile Accepted amount into grant delivery, management fee, other in scope and excluded/unknown
classification buckets. Repeat by country, phase, funding source, status, project type and period.
Differences are registered with owner, explanation, materiality and decision; they are never hidden in a
balancing spreadsheet adjustment.

## Parallel run and exit

Run two complete reporting cycles. Compare all 24 governed KPIs and sampled project/transaction drill-downs.
Resolve or approve each variance. Exit requires business, finance, data, security and operations signatures.
Freeze legacy workbook writes, capture a final checksum, run the delta, open the first published period and
switch identity/navigation. Hypercare has daily control review and a documented rollback decision point.
