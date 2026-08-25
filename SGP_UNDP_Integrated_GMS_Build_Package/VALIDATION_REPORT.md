# Validation report

Generated: 2026-08-22T11:56:36+00:00

This report validates structure, traceability, spreadsheet integrity, document rendering and synthetic control fixtures. A live PostgreSQL migration, security test, performance test, accessibility test and penetration test remain implementation release gates.

| Check | Result | Evidence |
|---|---|---|
| Required artifacts | PASS | 23 required files present |
| Structured file parsing | PASS | Parsed 13 JSON and 11 YAML files |
| Unique requirements | PASS | 95 unique requirement_id values |
| Unique qa_rules | PASS | 85 unique rule_id values |
| Unique ui_screens | PASS | 26 unique screen_id values |
| Unique kpi_definitions | PASS | 24 unique kpi_id values |
| Unique qa_test_cases | PASS | 170 unique test_case_id values |
| Entity data-dictionary coverage | PASS | All 54 entities have fields |
| Field-to-UI coverage | PASS | All 358 fields routed |
| QA rule test coverage | PASS | Positive/negative base tests cover 85 rules |
| Legacy workbook/source coverage | PASS | 41 supplied workbook sheets and linked extracts mapped |
| Supplied source inventory | PASS | All six supplied inputs inventoried with checksums and redistribution policy |
| Trial-balance observed contract | PASS | All 10 observed CSV columns are mapped |
| Trial-balance production additions | PASS | All seven mandatory/derived production additions are specified |
| Trial-balance aggregate evidence profile | PASS | 20 profiled controls match the supplied 500-row extract |
| OpenAPI contract | PASS | 35 paths, 41 unique operations, 184 local refs resolved |
| Versioned API coverage | PASS | OpenAPI v1 exposes 35 paths and 41 unique operations |
| SQL structure 001_schema.sql | PASS | 39,266 characters; balanced transaction and dollar quotes |
| SQL structure 002_security_and_rls.sql | PASS | 3,694 characters; balanced transaction and dollar quotes |
| SQL structure 003_reporting_views.sql | PASS | 8,367 characters; balanced transaction and dollar quotes |
| SQL structure 004_seed_reference_data.sql | PASS | 47,390 characters; balanced transaction and dollar quotes |
| SQL structure 005_integrity_functions.sql | PASS | 2,232 characters; balanced transaction and dollar quotes |
| SQL financial source control expenditure_type | PASS | Database scripts contain required control token: expenditure_type |
| SQL financial source control counts_as_grant_expenditure | PASS | Database scripts contain required control token: counts_as_grant_expenditure |
| SQL financial source control source_line_id | PASS | Database scripts contain required control token: source_line_id |
| SQL financial source control query_manifest | PASS | Database scripts contain required control token: query_manifest |
| SQL financial source control DUPLICATE | PASS | Database scripts contain required control token: DUPLICATE |
| Catalogue sheet inventory | PASS | 18 expected sheets |
| Catalogue formula scan | PASS | No formula error cells or error markers |
| Catalogue reconciled counts | PASS | Guide counts: [95, 85, 358, 358, 54, 41, 854, 24, 26, 41, 170, 6, 17, 20] |
| DOCX package | PASS | Valid OOXML archive; 286,780 bytes |
| DOCX figure alternative text | PASS | Both architecture figures have meaningful alternative text |
| Rendered master specification | PASS | Verified PDF contains 44 pages |
| Synthetic fixture adjustment_entries_synthetic.csv | PASS | 2 rows, all synthetic |
| Synthetic fixture allocations_synthetic.csv | PASS | 5 rows, all synthetic |
| Synthetic fixture annual_work_plan_lines_synthetic.csv | PASS | 4 rows, all synthetic |
| Synthetic fixture annual_work_plans_synthetic.csv | PASS | 1 rows, all synthetic |
| Synthetic fixture budget_cycles_synthetic.csv | PASS | 1 rows, all synthetic |
| Synthetic fixture country_programmes_synthetic.csv | PASS | 6 rows, all synthetic |
| Synthetic fixture expenditures_synthetic.csv | PASS | 4 rows, all synthetic |
| Synthetic fixture financial_matches_synthetic.csv | PASS | 4 rows, all synthetic |
| Synthetic fixture grantees_synthetic.csv | PASS | 7 rows, all synthetic |
| Synthetic fixture import_runs_synthetic.csv | PASS | 3 rows, all synthetic |
| Synthetic fixture oneunops_trial_balance_raw_synthetic.csv | PASS | 6 rows, all synthetic |
| Synthetic fixture project_documents_synthetic.csv | PASS | 2 rows, all synthetic |
| Synthetic fixture project_focal_areas_synthetic.csv | PASS | 8 rows, all synthetic |
| Synthetic fixture projects_synthetic.csv | PASS | 8 rows, all synthetic |
| Synthetic fixture purchase_orders_synthetic.csv | PASS | 4 rows, all synthetic |
| Synthetic fixture qa_issues_synthetic.csv | PASS | 3 rows, all synthetic |
| Synthetic fixture reporting_periods_synthetic.csv | PASS | 1 rows, all synthetic |
| Synthetic fixture source_snapshots_synthetic.csv | PASS | 3 rows, all synthetic |
| Synthetic fixture transition_assessments_synthetic.csv | PASS | 1 rows, all synthetic |
| Synthetic fixture transition_components_synthetic.csv | PASS | 4 rows, all synthetic |
| Synthetic fixture user_scope_assignments_synthetic.csv | PASS | 2 rows, all synthetic |
| Balanced adjustment fixture | PASS | Net debit minus credit = 0.00 |
| Import control fixtures | PASS | 3 import runs reconcile rows and signed amounts across accepted, quarantined, duplicate and ignored outcomes |
| oneUNOPS source contract ONEUNOPS_EXP | PASS | Versioned source contract contains: ONEUNOPS_EXP |
| oneUNOPS source contract 1.1.0 | PASS | Versioned source contract contains: 1.1.0 |
| oneUNOPS source contract accepted | PASS | Versioned source contract contains: accepted |
| oneUNOPS source contract quarantined | PASS | Versioned source contract contains: quarantined |
| oneUNOPS source contract duplicate | PASS | Versioned source contract contains: duplicate |
| oneUNOPS source contract ignored | PASS | Versioned source contract contains: ignored |
| oneUNOPS source contract query_manifest | PASS | Versioned source contract contains: query_manifest |
| Packaged validator | PASS | PACKAGE VALIDATION PASSED: 85 QA rules, 35 API paths |
