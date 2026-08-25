# Synthetic placeholder data

Every row in this directory is fabricated for design, development and QA. Names, identifiers,
amounts and dates do not represent a real grantee, grant or country programme. The fixtures include
both valid records and intentional failures so teams can verify validation, quarantine, workflow and
reconciliation behavior without copying operational data into development environments.

The `expected_rule_result` column in the project file identifies deliberate QA outcomes. Financial
rows include an unmatched project, a missing scheduled payment date and normal matched examples. The
raw trial-balance fixture includes delivery, fee, duplicate, credit/reversal and unclassified rows so
all four source dispositions and the expenditure-type separation can be tested.
Natural demo keys link the country, project, finance, source, budget, QA, transition and reporting files
into one coherent import scenario. The two text files stand in for document binaries and are not legal
records.
