# oneUNOPS trial-balance expenditure source assessment

        **Assessment date:** 2026-08-22  
        **Package contract:** ONEUNOPS_EXP v1.1.0  
        **Evidence file SHA-256:** `ba2bf46e3afbf726fa97de9c2a2697937f91e8de55dee19669adaa39a6edb219`

        ## Decision

        The supplied CSV is material evidence for the expenditure pipeline, but it is **not production-loadable
        as supplied**. It is a 500-row, 10-column upstream extract that mixes delivery and fees and feeds the
        richer dashboard expenditure view. Production must obtain the missing source-native and query metadata
        below. The platform may use this file only for contract discovery and aggregate profiling; no operational
        row or supplier name is redistributed in this build package.

        Exact-row duplication is financially material: 30 excess rows
        across 6 signatures create a potential overstatement of USD
        72355.00 if the raw extract is summed without disposition controls.
        This is a source-query/contract issue to investigate, not permission to silently delete rows.

        ## Aggregate evidence profile

        | ID | Metric | Observed | Signal | Implementation implication |
        |---|---|---:|---|---|
        | TBP-001 | Source rows | 500 rows | Control | Require query-manifest row total; the standalone file alone cannot prove full-query completeness. |
| TBP-002 | Source columns | 10 columns | Control | Apply the versioned 10-column observed contract plus mandatory production additions. |
| TBP-003 | Raw amount total | 4960818.19 source amount | Critical | Never publish this total until duplicate disposition, scope, currency and query controls pass. |
| TBP-004 | Exact unique rows | 470 rows | Critical | The raw feed contains repeated byte-equivalent facts. |
| TBP-005 | Excess exact-duplicate rows | 30 rows | Critical | Quarantine duplicate groups; do not silently deduplicate without a source-native line key or signed source correction. |
| TBP-006 | Exact-duplicate signatures | 6 groups | Critical | Each group needs source-query investigation and explicit disposition. |
| TBP-007 | Potential duplicate inflation | 72355.00 source amount | Critical | The supplied extract would be overstated by this amount if every row were summed. |
| TBP-008 | Blank external PO project reference | 22 rows | High | Use invoice-derived candidates only for review; preserve unresolved/global rows in reconciliation. |
| TBP-009 | Blank PO reference with SGP token in invoice text | 9 rows | Review | Offer a candidate project reference with evidence; never auto-approve from free text. |
| TBP-010 | Negative amounts | 3 rows | High | Treat as credit/reversal candidates and require explicit classification/linkage. |
| TBP-011 | Rows with no SGP token in either reference field | 38 rows | Critical | Classify as fee/global/other/excluded through approved rules; token absence is not automatic exclusion. |
| TBP-012 | Amount with no SGP token in either reference field | 444224.55 source amount | Critical | Keep outside grant KPIs until scope classification is approved. |
| TBP-013 | Distinct purchase orders | 465 values | Control | Use for run diagnostics, not row identity. |
| TBP-014 | Distinct vouchers | 465 values | Control | Voucher is a header key and can contain several financial components. |
| TBP-015 | All PO line numbers equal 1 | Yes boolean | Critical | The supplied line number cannot identify ledger distributions. |
| TBP-016 | Transaction date supplied | No boolean | Critical | Production extract must include posting/accounting date for as-of reporting. |
| TBP-017 | Currency code supplied | No boolean | Critical | Production extract must state currency or carry a signed all-USD contract assertion. |
| TBP-018 | Source distribution line ID supplied | No boolean | Critical | Production extract must expose a stable distribution/ledger line key. |
| TBP-019 | Explicit delivery-versus-fee field supplied | No boolean | Critical | An approved classification mapping is mandatory because delivery and fees cannot share one KPI. |
| TBP-020 | File SHA-256 | ba2bf46e3afbf726fa97de9c2a2697937f91e8de55dee19669adaa39a6edb219 hash | Evidence | Bind this assessment to the exact supplied CSV. |

        ## Field-to-canonical contract

        | Source field | Status | Canonical target | Production requirement | QA rule |
        |---|---|---|---|---|
        | Purchase_Order | Observed | finance.expenditure_transaction.po_number | Yes | QA-FIN-017 |
| Purchase_Order_Line_No | Observed | finance.expenditure_transaction.po_line_number | Conditional | QA-FIN-017 |
| External_Purchase_Order_Reference | Observed | finance.expenditure_transaction.external_project_reference | Conditional | QA-FIN-021 |
| Supplier_Name | Observed | finance.expenditure_transaction.supplier_name | Yes | QA-FIN-022 |
| Engagement | Observed | finance.expenditure_transaction.engagement_code | Yes | QA-FIN-018; QA-FIN-022 |
| Voucher_No | Observed | finance.expenditure_transaction.voucher_number and source_transaction_id | Yes | QA-FIN-017 |
| External_Invoice_Reference | Observed | finance.expenditure_transaction.invoice_reference | Conditional | QA-FIN-021; QA-FIN-023 |
| Amount | Observed | finance.expenditure_transaction.amount plus amount_usd | Yes | QA-FIN-019; QA-FIN-023 |
| PO-Line CONCAT | Observed helper | integration.raw_record.payload only | No | QA-SYS-012 |
| PO-Amount CONCAT | Observed helper | integration.raw_record.payload only | No | QA-SYS-012 |
| Source_Distribution_Line_ID | Required addition | finance.expenditure_transaction.source_line_id | Yes | QA-FIN-017 |
| Transaction_Date | Required addition | finance.expenditure_transaction.transaction_date | Yes | QA-FIN-020 |
| Currency_Code | Required addition | finance.expenditure_transaction.currency | Yes | QA-FIN-019 |
| Expenditure_Type | Required addition or governed derivation | reference.expenditure_type and finance.expenditure_transaction.expenditure_type_id | Yes | QA-FIN-018; QA-FIN-022 |
| Country_or_Business_Unit | Required addition or governed derivation | finance.expenditure_transaction.country_programme_id | Conditional | QA-FIN-004; QA-FIN-022 |
| Account_or_Ledger_Code | Required addition | finance.expenditure_transaction.account_code_id | Conditional | QA-BUD-011; QA-FIN-018 |
| Query_Manifest | Required snapshot metadata | integration.source_snapshot.control_totals and source_reference | Yes | QA-SYS-011 |

        Detailed transformation and identity notes are in
        `catalogues/oneunops_trial_balance_field_mapping.csv` and the catalogue workbook.

        ## Required production extract additions

        1. A stable source distribution/ledger line ID paired with voucher/source transaction ID. Generated row
           ordinals, PO line `1`, `PO-Line CONCAT` and `PO-Amount CONCAT` are not identity.
        2. Posting/accounting date, ISO currency code, signed source amount, USD amount and FX rate/date when the
           source is not contractually all-USD.
        3. An explicit or reproducibly derived expenditure type: Grant delivery, Management fee, Other in scope,
           Excluded or Unknown. Unknown cannot enter a published period.
        4. Country/business-unit and account/ledger dimensions sufficient for authorization, scope, fee mapping
           and COB actuals. Engagement is preserved but its semantics require owner confirmation.
        5. A signed query manifest containing job/query ID, extraction time, filters/parameters, schema version,
           source row count, signed source amount and minimum/maximum posting date.

        ## Controlled ingestion behavior

        Raw rows are immutable and receive exactly one outcome: Accepted, Quarantined, Duplicate or Ignored.
        Duplicate grouping uses the stable source alternate key and a normalized-record fingerprint. Suspected
        duplicates remain visible with their signed amount impact. Applying a snapshot requires independent
        approval and both control identities:

        - `source_row_count = accepted + quarantined + duplicate + ignored row counts`
        - `source_amount = accepted + quarantined + duplicate + ignored signed amounts`

        Accepted amounts then reconcile into grant delivery, management fee, other in-scope and excluded
        classifications. Only grant delivery enters project disbursement KPIs; management fees have a separate
        KPI. Credits/reversals retain their negative sign and link to the original transaction when known.

        ## Production acceptance gate

        The ONEUNOPS_EXP contract can be activated only after the finance/source owners sign the stable line key,
        currency basis, classification mapping, scope filters, manifest/control fields and duplicate treatment.
        A test extract must pass QA-FIN-016 through QA-FIN-023, QA-SYS-011 and QA-SYS-012; reproduce source totals;
        and reconcile sampled rows to the richer dashboard/ledger evidence before parallel reporting begins.
