# Data model relationship overview

Numbered PostgreSQL migrations are authoritative. These diagrams show the principal relationships and
deliberately omit technical history/audit columns for readability.

## Projects, allocations and finance

```mermaid
erDiagram
  COUNTRY_PROGRAMME ||--o{ GRANTEE : registers
  COUNTRY_PROGRAMME ||--o{ PROJECT : owns
  PROJECT ||--o{ PROJECT_REVISION : versions
  GRANTEE ||--o{ PROJECT_REVISION : receives
  PROJECT_REVISION ||--o{ PROJECT_FOCAL_AREA : classifies
  FUNDING_ENVELOPE ||--o{ ALLOCATION_EVENT : changes
  PROJECT ||--o{ COMMITMENT : commits
  FUNDING_ENVELOPE ||--o{ COMMITMENT : funds
  PROJECT ||--o{ FINANCIAL_MATCH : reconciles
  EXPENDITURE_TYPE ||--o{ EXPENDITURE_TRANSACTION : classifies
  PURCHASE_ORDER_LINE ||--o{ FINANCIAL_MATCH : matched_by
  EXPENDITURE_TRANSACTION ||--o{ FINANCIAL_MATCH : matched_by
```

## COB/AWP, QA and workflow

```mermaid
erDiagram
  BUDGET_CYCLE ||--o{ ANNUAL_WORK_PLAN : contains
  COUNTRY_PROGRAMME ||--o{ ANNUAL_WORK_PLAN : submits
  ANNUAL_WORK_PLAN ||--o{ ANNUAL_WORK_PLAN_LINE : itemizes
  ANNUAL_WORK_PLAN_LINE ||--o{ LINE_FUNDING : finances
  QA_RULE ||--o{ QA_RULE_VERSION : versions
  QA_RULE_VERSION ||--o{ QA_ISSUE : detects
  QA_ISSUE ||--o{ QA_ISSUE_EVENT : records
  WORKFLOW_INSTANCE ||--o{ WORKFLOW_EVENT : records
```

## Integration, reporting and transition

```mermaid
erDiagram
  SOURCE_SYSTEM ||--o{ SOURCE_SNAPSHOT : produces
  SOURCE_SNAPSHOT ||--o{ IMPORT_RUN : processes
  IMPORT_RUN ||--o{ RAW_RECORD : contains
  IMPORT_RUN ||--o{ IMPORT_ERROR : reports
  REPORTING_PERIOD }o--o{ SOURCE_SNAPSHOT : binds
  REPORTING_PERIOD ||--o{ PROJECTION_SCENARIO : bases
  COUNTRY_PROGRAMME ||--o{ ASSESSMENT : assesses
  TRANSITION_RULE_SET ||--o{ ASSESSMENT : calculates
  ASSESSMENT ||--o{ ASSESSMENT_COMPONENT : explains
  ASSESSMENT ||--o| TRANSITION_DECISION : decides
```
