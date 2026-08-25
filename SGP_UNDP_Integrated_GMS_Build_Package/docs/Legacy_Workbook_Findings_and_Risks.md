# Legacy workbook findings and replacement controls

## Evidence reviewed

The principal artifact is the SGP OP7 dashboard snapshot, with allocation, historical allocation and
consolidated COB/AWP workbooks and the supplied oneUNOPS trial-balance expenditure CSV as supporting
references. The operational DB workbook supplied in the
attachment set is truncated/corrupt as a standalone file; however, the dashboard contains a populated
imported DB snapshot and its QA outputs. Exact legacy behavior is recorded only where the snapshot gives
direct evidence. Formula intent inferred from outputs is marked **Legacy reconstructed** and requires
confirmation.

## Material risks found

- A fixed imported helper range omitted 317 project rows across five countries, representing about
  USD 4.602 million of OP7 commitments in the available snapshot.
- Extreme Brazil grant values passed into reporting even though amount QA flagged them; validation did
  not quarantine invalid monetary facts.
- The PO-count/date feed was broken. `AVERAGEA` then converted a missing comparator into a reduced count,
  creating a plausible but incorrect transition input.
- The PO-detail sheet contains 11,988 `#REF!` formulas in the provided export.
- Twenty project-number values are duplicated, producing 26 rows beyond the unique count.
- External links and Google Sheets functions mean the downloaded XLSX files are evidence snapshots, not
  a reliable executable system in desktop Excel.
- Recodings, fund exclusions, thresholds and mapping logic are distributed across hidden/helper sheets.
- OP8 values already occur in source data even though the dashboard is titled OP7.
- The 500-row oneUNOPS trial-balance extract has 30 excess byte-equivalent duplicate rows across six
  signatures. Summing the raw rows would add USD 72,355.00 versus one copy of each exact signature.
- The expenditure extract title explicitly states Delivery + Fees, but the 10 supplied columns do not
  classify delivery, fees, other or excluded lines. Thirty-eight rows totaling USD 444,224.55 contain no
  SGP token in either external reference; token absence alone does not prove that a row is out of scope.
- The extract omits a source-native distribution/ledger line key, posting date, currency, country/business
  unit, account/ledger code and query manifest. All 500 PO-line values equal `1`, so voucher + PO line does
  not establish transaction grain. Three negative rows require explicit credit/reversal treatment.

## Replacement controls

Source contracts have no fixed range; every raw row receives Accepted, Quarantined, Duplicate or Ignored
disposition, with row and signed-amount controls across all four buckets. Invalid amounts, ambiguous source
keys and duplicate groups block official aggregation. Grant delivery and management fees use separate
governed classifications and KPIs. The production expenditure contract requires a stable distribution
key, posting date, currency basis, scope/account dimensions and reproducible query manifest. Missing source data remains NULL
with a source-health incident. Canonical active-project counts are not averaged with PO counts. QA issues
have owners and workflow. Reporting periods store source snapshots, rule versions and parameters. The
`legacy_coverage_matrix.csv` contains 41 sheet/function mappings and the `qa_rules`
catalogue contains 85 controlled rules.

## Safe use of extracted reference files

Reference CSVs in this package contain aggregate controlled-value candidates and mapping placeholders,
not the operational project-level source data. For example, the extracted candidate catalogue contains
119 country-programme rows that still require canonical code and
country mapping before migration. These files are working inputs, not approved master data.
