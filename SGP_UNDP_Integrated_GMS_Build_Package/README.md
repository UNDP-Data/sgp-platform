# SGP UNDP integrated GMS build specification package

Version 1.1.0, snapshot 2026-08-22. This is the implementation-ready replacement contract
for the linked workbook system: product behavior, UI catalogue, PostgreSQL model, workflow policies,
versioned API, QA catalogue, migration controls, deployment model, test traceability and safe synthetic
fixtures.

## Start here

1. Read `docs/SGP_UNDP_GMS_Master_Specification.docx`, PDF or the matching Markdown.
2. Review `catalogues/SGP_UNDP_GMS_Rules_and_Spec_Catalogue.xlsx`, especially Guide, QA Rules,
   Requirements and Owner Decisions.
3. Read `docs/OneUNOPS_Trial_Balance_Expenditure_Source_Assessment.md` and approve the v1.1 source contract.
4. Approve rows marked `confirmation_required` and complete reference mappings.
5. Validate the database and API contracts in an isolated environment.
6. Deliver releases using the acceptance matrix and release gates.

## What this package is

It is a complete build specification and executable reference contract. SQL, YAML, JSON and CSV files can
seed engineering work and automated tests. It is not a deployed production application and contains no
operational credentials or copied project-level source database. The supplied operational inputs are not
redistributed; their hashes, structures and aggregate profiles support traceability. Placeholder rows are synthetic.

## Normative precedence

Approved policy decisions override candidate defaults. For data structure, numbered SQL migrations govern.
For API behavior, OpenAPI governs. For controlled state, approved workflow YAML governs. For QA, the active
database rule version governs; the catalogue is its review source. Ambiguities are resolved in the owner
decision register and recorded as a versioned architecture/policy decision.
