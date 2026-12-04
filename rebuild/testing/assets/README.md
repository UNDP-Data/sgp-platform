# Synthetic review originals

All material in this folder was authored for the local review dataset. It contains no real signatures, participant records, field photographs or field recordings. The diagrams and synthesized audio/video are original illustrative material.

`manifest.json` records each asset's project, classification, consent, publication status, original filename, MIME type, byte length and SHA-256 checksum. `attachReviewAssets()` checks those originals before returning the files for transactional storage.

The package adds 42 asset records: 40 with available originals, one missing-original scenario and one link to the retained local templates page. Available originals comprise 42 file versions:

| Format | Versions |
| --- | ---: |
| PDF agreements, report templates and committee minutes | 17 |
| CSV budgets | 6 |
| Plain-text visit notes | 6 |
| PNG illustrations | 6 |
| Linked SVG originals | 2 |
| XLSX budgets with formulas | 2 |
| WAV synthetic audio cues | 2 |
| MP4 illustrative video with audio | 1 |

The new file versions total 664,219 bytes. The module also returns the four unchanged baseline text originals, bringing its complete storage payload to 46 files. Additional SVG files retain the editable source for all six PNG illustrations.

The Kenya agreement has three distinct PDF versions. CSV and XLSX planned totals match their parent project grant amounts. Report PDFs are explicitly illustrative templates; their example figures are not the project's frozen reporting observations. The Kenya and Georgia published stories link to the exact approved PNG version. Restricted minutes, pending consent/rights, missing originals and external references remain separate cases.

Verification: all 17 PDF pages were parsed, rendered and visually reviewed. Both XLSX budgets were recalculated, tested with changed quantities, rendered and inspected. The MP4 was checked as a four-second H.264/AAC file; WAV files contain four seconds of PCM audio. `review-assets.test.ts` checks checksums, original preservation, version uniqueness, PDF structure, workbook formulas and totals, CSV arithmetic, PNG decompression, SVG safety, audio/video containers, record links and frozen publication assets.
