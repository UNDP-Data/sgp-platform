/** Review scenario contract. Executed results are recorded by Playwright, not inferred from this inventory. */
export const REVIEW_JOURNEYS = [
  {
    "id": "J01",
    "actors": [
      "amina",
      "admin",
      "combined"
    ],
    "records": [
      "KEN-001",
      "GEO-001",
      "ORG-NPL-002"
    ],
    "outcomes": [
      "Search by source ID and persist an allowed edit.",
      "Retain before/after audit and notification read state; deny another country.",
      "Create a Nepal project through a scoped editor assignment with the full country name and agreement ID preserved."
    ],
    "testFile": "rebuild/e2e/journeys.spec.ts",
    "testNames": [
      "J01 project search, permitted edit, reload and audit; cross-country denial"
    ]
  },
  {
    "id": "J02",
    "actors": [
      "amina",
      "regional-reviewer"
    ],
    "records": [
      "CALL-KEN-2026",
      "ORG-KEN-002"
    ],
    "outcomes": [
      "Create an assisted application preserving entrant and community contributor.",
      "Submit, record assigned review and authorized award; create exactly one linked project."
    ],
    "testFile": "rebuild/e2e/journeys.spec.ts",
    "testNames": [
      "J02 assisted application retains entrant and contributor through submission, review and award"
    ]
  },
  {
    "id": "J03",
    "actors": [
      "grantee",
      "admin"
    ],
    "records": [
      "APP-KEN-002"
    ],
    "outcomes": [
      "Save an incomplete draft and recover it after reopening the same SQLite store and session.",
      "Submission validation, contextual support creation and scoped resolution."
    ],
    "testFile": "rebuild/e2e/journeys.spec.ts",
    "testNames": [
      "J03 applicant saves incomplete draft and resumes with section navigation"
    ]
  },
  {
    "id": "J04",
    "actors": [
      "grantee",
      "grantee2",
      "reviewer"
    ],
    "records": [
      "KEN-001",
      "KEN-001-A2"
    ],
    "outcomes": [
      "Abort and retry the evidence upload with one stable ID and one stored asset.",
      "Submit permitted evidence; another grantee cannot download it."
    ],
    "testFile": "rebuild/e2e/journeys.spec.ts",
    "testNames": [
      "J04/J05 interrupted upload retries once and activity review returns then accepts"
    ]
  },
  {
    "id": "J05",
    "actors": [
      "grantee",
      "reviewer"
    ],
    "records": [
      "KEN-001-A2",
      "KEN-001-A3"
    ],
    "outcomes": [
      "Reviewer returns an update; grantee revises/resubmits; reviewer accepts the reviewed version.",
      "Explicit justification permits a no-file update without inventing evidence."
    ],
    "testFile": "rebuild/e2e/journeys.spec.ts",
    "testNames": [
      "J04/J05 interrupted upload retries once and activity review returns then accepts",
      "J05 reviewer accepts an explicitly justified no-file update and preserves reviewed version"
    ]
  },
  {
    "id": "J06",
    "actors": [
      "amina",
      "editor-no-approval"
    ],
    "records": [
      "KEN-001"
    ],
    "outcomes": [
      "Propose and approve a future date change; deny approval without authority.",
      "Original plan remains effective before the date; later reads apply it while historical report cutoff retains baseline."
    ],
    "testFile": "rebuild/e2e/journeys.spec.ts",
    "testNames": [
      "J06 governed plan change preserves baseline and applies only on its effective date"
    ]
  },
  {
    "id": "J07",
    "actors": [
      "amina"
    ],
    "records": [
      "KEN-001-I1"
    ],
    "outcomes": [
      "Save one dated measured observation with contributor and retain older observations.",
      "Prefill interim reports at earlier/later cutoffs and preserve submitted snapshot."
    ],
    "testFile": "rebuild/e2e/journeys.spec.ts",
    "testNames": [
      "J07 dated results prefill an interim snapshot without rewriting previous observations"
    ]
  },
  {
    "id": "J08",
    "actors": [
      "viewer"
    ],
    "records": [
      "GEO-001",
      "GEO-002",
      "GEO-003",
      "GEO-004",
      "GEO-005"
    ],
    "outcomes": [
      "Filter six-country portfolio by country and dates; inspect overdue source links.",
      "Export exactly five selected Georgia projects and deny editing."
    ],
    "testFile": "rebuild/e2e/journeys.spec.ts",
    "testNames": [
      "J08 regional country filter and export contain the same population"
    ]
  },
  {
    "id": "J09",
    "actors": [
      "amina"
    ],
    "records": [
      "KEN-001"
    ],
    "outcomes": [
      "Prepare, submit, explain missing values and approve a report.",
      "CSV bytes remain unchanged after a later source edit; XLSX contains valid workbook parts."
    ],
    "testFile": "rebuild/e2e/journeys.spec.ts",
    "testNames": [
      "J09 prepare, explain missing report values, approve and download frozen report"
    ]
  },
  {
    "id": "J10",
    "actors": [
      "amina"
    ],
    "records": [
      "KEN-001"
    ],
    "outcomes": [
      "Distinguish request, planned instalment and actual split payments.",
      "Match transactions and record discrepancy explanation without changing imported source ledger."
    ],
    "testFile": "rebuild/e2e/journeys.spec.ts",
    "testNames": [
      "J10 payment matching and discrepancy explanation leave source transactions unchanged"
    ]
  },
  {
    "id": "J11",
    "actors": [
      "nino"
    ],
    "records": [
      "GEO-002"
    ],
    "outcomes": [
      "Show fully paid project with outstanding technical requirements.",
      "Deny incomplete closure; record authorized closure and refuse ordinary edits afterwards."
    ],
    "testFile": "rebuild/e2e/journeys.spec.ts",
    "testNames": [
      "J11 final payment does not close a project; authorized closure preserves requirements"
    ]
  },
  {
    "id": "J12",
    "actors": [
      "amina"
    ],
    "records": [
      "ORG-KEN-ALIAS",
      "ORG-KEN-001",
      "KEN-001"
    ],
    "outcomes": [
      "Compare identity evidence and preview before confirming a mapping.",
      "Preserve source IDs/references; record a quality disposition; cancel a non-mutating batch preview."
    ],
    "testFile": "rebuild/e2e/journeys.spec.ts",
    "testNames": [
      "J12 steward reviews identity mappings, data exceptions and batch preview without automatic edits"
    ]
  },
  {
    "id": "J13",
    "actors": [
      "content",
      "amina"
    ],
    "records": [
      "ASSET-KEN-001",
      "REVIEW-ASSET-KEN-001-AGREEMENT",
      "REVIEW-ASSET-KEN-001-DIAGRAM",
      "REVIEW-ASSET-KEN-001-BUDGET",
      "REVIEW-ASSET-KEN-001-WORKBOOK",
      "REVIEW-ASSET-KEN-001-AUDIO",
      "REVIEW-ASSET-KEN-001-VIDEO",
      "REVIEW-ASSET-KEN-001-NOTES",
      "REVIEW-ASSET-KEN-001-VECTOR"
    ],
    "outcomes": [
      "Filter by metadata/date/availability and retain project context and credit.",
      "Render actual image/PDF/audio/video/text previews; download and hash PDF, PNG, CSV, XLSX, WAV, MP4, TXT and SVG originals; retrieve historic version; nominate existing material."
    ],
    "testFile": "rebuild/e2e/journeys.spec.ts",
    "testNames": [
      "J13 documents retain context, original and private versions"
    ]
  },
  {
    "id": "J14",
    "actors": [
      "content"
    ],
    "records": [
      "PUB-KEN-STORY-PUBLISHED"
    ],
    "outcomes": [
      "Prepare and release an approved projection through explicit transitions; review notifications open the exact publication.",
      "Exercise combined editorial/public filters and date sorting; unpublished versions stay private."
    ],
    "testFile": "rebuild/e2e/journeys.spec.ts",
    "testNames": [
      "J14 public release is explicit and reads only an approved projection"
    ]
  },
  {
    "id": "J15",
    "actors": [
      "admin",
      "revoked",
      "expired",
      "agency"
    ],
    "records": [
      "FJI-005",
      "KEN-001"
    ],
    "outcomes": [
      "Administrator grants broad viewing plus Kenya-only content editing; grant editing and cross-country content edits remain denied.",
      "Revocation affects an existing session; expired access is empty and another agency remains isolated."
    ],
    "testFile": "rebuild/e2e/journeys.spec.ts",
    "testNames": [
      "J15 administrator grants and revokes independently scoped roles without cross-scope editing"
    ]
  },
  {
    "id": "J16",
    "actors": [
      "it"
    ],
    "records": [
      "JOB-IMPORT"
    ],
    "outcomes": [
      "Retry a failed technical job and inspect incremented attempt/result.",
      "No grant records, source transaction payloads or protected files are exposed."
    ],
    "testFile": "rebuild/e2e/journeys.spec.ts",
    "testNames": [
      "J16 IT retries a failed financial job and sees fresh diagnostics without business payloads"
    ]
  },
  {
    "id": "J17",
    "actors": [
      "amina",
      "content"
    ],
    "records": [
      "KEN-001",
      "ASSET-KEN-001",
      "ASSET-MISSING"
    ],
    "outcomes": [
      "Select a file subset and download ZIP with readable data, originals and missing-file manifest.",
      "Reject cross-project selection and redact restricted files/finance for content-only export."
    ],
    "testFile": "rebuild/e2e/journeys.spec.ts",
    "testNames": [
      "J17 project package contains authorized files, manifest and explicit missing originals"
    ]
  },
  {
    "id": "J18",
    "actors": [
      "amina"
    ],
    "records": [
      "KEN-001"
    ],
    "outcomes": [
      "On a 390px viewport, record geolocation and evidence with network-interrupted upload recovery.",
      "Save/reload the visit and its linked file; no offline-sync claim."
    ],
    "testFile": "rebuild/e2e/journeys.spec.ts",
    "testNames": [
      "J18 mobile visit attaches evidence, records location and recovers an interrupted upload"
    ]
  },
  {
    "id": "J19",
    "actors": [
      "public visitor (no session)"
    ],
    "records": [
      "PUB-KEN-STORY-PUBLISHED",
      "PUB-KEN-PORTFOLIO",
      "REVIEW-ASSET-KEN-001-MINUTES"
    ],
    "outcomes": [
      "Search and open released content and fetch exact cleared asset versions without signing in.",
      "Deny private record/export/download URLs and keep public portfolio projection free of protected data."
    ],
    "testFile": "rebuild/e2e/journeys.spec.ts",
    "testNames": [
      "J19 public visitor reads only published snapshots and cleared media without signing in"
    ]
  },
  {
    "id": "J20",
    "actors": [
      "amina"
    ],
    "records": [
      "KEN-001",
      "GEO-001"
    ],
    "outcomes": [
      "Preserve the record ID across retired-route redirect.",
      "Deny unauthorized target and show explicit unavailable old workbench."
    ],
    "testFile": "rebuild/e2e/journeys.spec.ts",
    "testNames": [
      "J20 retired routes preserve record context and deny unknown records"
    ]
  },
  {
    "id": "J21",
    "actors": [
      "migration operator"
    ],
    "records": [
      "KEN-GRT-014",
      "SGP-KEN-GRT-014"
    ],
    "outcomes": [
      "Run isolated legacy rehearsal and reconcile one grant, three organizations, USD48000 and source IDs.",
      "Preserve original backup and explicit missing-field exceptions with repeatability/rollback record."
    ],
    "testFile": "rebuild/e2e/journeys.spec.ts",
    "testNames": [
      "J21 migration rehearsal reconciles a preserved source backup and a separate SQLite target"
    ]
  },
  {
    "id": "J22",
    "actors": [
      "amina"
    ],
    "records": [
      "KEN-001",
      "APP-KEN-002"
    ],
    "outcomes": [
      "Retain Core operation when AI/KLP requests fail, visit public knowledge and return.",
      "Check five main views with automated WCAG2A/AA rules and no page errors."
    ],
    "testFile": "rebuild/e2e/journeys.spec.ts",
    "testNames": [
      "J22 Core remains independent from retained KLP; main views meet accessibility checks"
    ]
  }
] as const;
