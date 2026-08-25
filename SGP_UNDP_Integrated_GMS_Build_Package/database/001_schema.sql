-- SGP UNDP integrated GMS reference schema
-- PostgreSQL 15+. Execute with a migration role, never the application role.
BEGIN;
CREATE EXTENSION IF NOT EXISTS pgcrypto;
CREATE EXTENSION IF NOT EXISTS citext;

CREATE SCHEMA IF NOT EXISTS reference;
CREATE SCHEMA IF NOT EXISTS security;
CREATE SCHEMA IF NOT EXISTS core;
CREATE SCHEMA IF NOT EXISTS allocation;
CREATE SCHEMA IF NOT EXISTS finance;
CREATE SCHEMA IF NOT EXISTS budget;
CREATE SCHEMA IF NOT EXISTS qa;
CREATE SCHEMA IF NOT EXISTS workflow;
CREATE SCHEMA IF NOT EXISTS transition;
CREATE SCHEMA IF NOT EXISTS integration;
CREATE SCHEMA IF NOT EXISTS reporting;
CREATE SCHEMA IF NOT EXISTS publication;
CREATE SCHEMA IF NOT EXISTS audit;

CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN NEW.updated_at = clock_timestamp(); RETURN NEW; END $$;

CREATE TABLE reference.region (
  region_id uuid PRIMARY KEY DEFAULT gen_random_uuid(), code citext NOT NULL UNIQUE,
  name text NOT NULL, active boolean NOT NULL DEFAULT true,
  valid_from date NOT NULL DEFAULT DATE '1900-01-01', valid_to date,
  created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now(),
  CHECK (valid_to IS NULL OR valid_to >= valid_from)
);
CREATE TABLE reference.country (
  country_id uuid PRIMARY KEY DEFAULT gen_random_uuid(), iso2 char(2), iso3 char(3), name text NOT NULL,
  region_id uuid REFERENCES reference.region(region_id), active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX country_iso2_unique_idx ON reference.country(iso2) WHERE iso2 IS NOT NULL;
CREATE UNIQUE INDEX country_iso3_unique_idx ON reference.country(iso3) WHERE iso3 IS NOT NULL;
CREATE TABLE reference.country_alias (
  country_alias_id uuid PRIMARY KEY DEFAULT gen_random_uuid(), source_system_code citext NOT NULL,
  alias citext NOT NULL, country_id uuid NOT NULL REFERENCES reference.country(country_id),
  valid_from date NOT NULL DEFAULT DATE '1900-01-01', valid_to date,
  created_at timestamptz NOT NULL DEFAULT now(), UNIQUE(source_system_code, alias, valid_from),
  CHECK (valid_to IS NULL OR valid_to >= valid_from)
);
CREATE TABLE reference.operational_phase (
  operational_phase_id uuid PRIMARY KEY DEFAULT gen_random_uuid(), code citext NOT NULL UNIQUE,
  name text NOT NULL, start_date date, end_date date, active boolean NOT NULL DEFAULT true,
  metadata jsonb NOT NULL DEFAULT '{}'::jsonb, CHECK (end_date IS NULL OR start_date IS NULL OR end_date >= start_date)
);
CREATE TABLE reference.funding_source (
  funding_source_id uuid PRIMARY KEY DEFAULT gen_random_uuid(), code citext NOT NULL UNIQUE,
  name text NOT NULL, fund_family text NOT NULL, is_gef boolean NOT NULL DEFAULT false,
  active boolean NOT NULL DEFAULT true, metadata jsonb NOT NULL DEFAULT '{}'::jsonb
);
CREATE TABLE reference.funding_source_alias (
  funding_source_alias_id uuid PRIMARY KEY DEFAULT gen_random_uuid(), source_system_code citext NOT NULL,
  alias citext NOT NULL, funding_source_id uuid NOT NULL REFERENCES reference.funding_source(funding_source_id),
  valid_from date NOT NULL DEFAULT DATE '1900-01-01', valid_to date,
  UNIQUE(source_system_code, alias, valid_from), CHECK (valid_to IS NULL OR valid_to >= valid_from)
);
CREATE TABLE reference.focal_area (
  focal_area_id uuid PRIMARY KEY DEFAULT gen_random_uuid(), code citext NOT NULL UNIQUE,
  name text NOT NULL, active boolean NOT NULL DEFAULT true, metadata jsonb NOT NULL DEFAULT '{}'::jsonb
);
CREATE TABLE reference.institution_type (
  institution_type_id uuid PRIMARY KEY DEFAULT gen_random_uuid(), code citext NOT NULL UNIQUE,
  name text NOT NULL, active boolean NOT NULL DEFAULT true
);
CREATE TABLE reference.cost_category (
  cost_category_id uuid PRIMARY KEY DEFAULT gen_random_uuid(), code citext NOT NULL UNIQUE,
  name text NOT NULL, category_group text NOT NULL CHECK (category_group IN ('PERSONNEL','NON_STAFF')),
  active boolean NOT NULL DEFAULT true, metadata jsonb NOT NULL DEFAULT '{}'::jsonb
);
CREATE TABLE reference.account_code (
  account_code_id uuid PRIMARY KEY DEFAULT gen_random_uuid(), code citext NOT NULL UNIQUE,
  name text NOT NULL, cost_category_id uuid REFERENCES reference.cost_category(cost_category_id),
  valid_from date NOT NULL DEFAULT DATE '1900-01-01', valid_to date,
  CHECK (valid_to IS NULL OR valid_to >= valid_from)
);
CREATE TABLE reference.expenditure_type (
  expenditure_type_id uuid PRIMARY KEY DEFAULT gen_random_uuid(), code citext NOT NULL UNIQUE,
  name text NOT NULL, report_group text NOT NULL,
  counts_as_grant_expenditure boolean NOT NULL DEFAULT false,
  counts_as_management_fee boolean NOT NULL DEFAULT false,
  active boolean NOT NULL DEFAULT true, metadata jsonb NOT NULL DEFAULT '{}'::jsonb,
  CHECK (report_group IN ('GRANT','FEE','OTHER','EXCLUDED','UNKNOWN')),
  CHECK (NOT (counts_as_grant_expenditure AND counts_as_management_fee))
);

CREATE TABLE security.app_user (
  user_id uuid PRIMARY KEY DEFAULT gen_random_uuid(), entra_object_id uuid NOT NULL UNIQUE,
  user_principal_name citext NOT NULL UNIQUE, display_name text NOT NULL, email citext,
  status text NOT NULL DEFAULT 'ACTIVE' CHECK (status IN ('ACTIVE','SUSPENDED','DISABLED')),
  last_login_at timestamptz, created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE security.role (
  role_id citext PRIMARY KEY, name text NOT NULL, description text NOT NULL, is_service_role boolean NOT NULL DEFAULT false
);

CREATE TABLE core.country_programme (
  country_programme_id uuid PRIMARY KEY DEFAULT gen_random_uuid(), programme_code citext NOT NULL UNIQUE,
  country_id uuid NOT NULL REFERENCES reference.country(country_id), programme_name text NOT NULL,
  operating_model text, active_from date, active_to date, active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now(),
  CHECK (active_to IS NULL OR active_from IS NULL OR active_to >= active_from)
);
CREATE TABLE security.user_role_scope (
  user_role_scope_id uuid PRIMARY KEY DEFAULT gen_random_uuid(), user_id uuid NOT NULL REFERENCES security.app_user(user_id),
  role_id citext NOT NULL REFERENCES security.role(role_id), scope_type text NOT NULL,
  scope_id uuid, effective_from timestamptz NOT NULL DEFAULT now(), effective_to timestamptz,
  approved_by uuid REFERENCES security.app_user(user_id), created_at timestamptz NOT NULL DEFAULT now(),
  CHECK (scope_type IN ('GLOBAL','REGION','COUNTRY_PROGRAMME','FUNDING_SOURCE')),
  CHECK ((scope_type='GLOBAL' AND scope_id IS NULL) OR (scope_type<>'GLOBAL' AND scope_id IS NOT NULL)),
  CHECK (effective_to IS NULL OR effective_to > effective_from),
  UNIQUE NULLS NOT DISTINCT (user_id, role_id, scope_type, scope_id, effective_from)
);
CREATE INDEX user_role_scope_active_idx ON security.user_role_scope(user_id, role_id, scope_type, scope_id)
  WHERE effective_to IS NULL;

CREATE TABLE core.grantee (
  grantee_id uuid PRIMARY KEY DEFAULT gen_random_uuid(), external_key citext,
  country_programme_id uuid NOT NULL REFERENCES core.country_programme(country_programme_id),
  legal_name text NOT NULL, normalized_name text GENERATED ALWAYS AS (lower(regexp_replace(legal_name,'[^a-zA-Z0-9]+','','g'))) STORED,
  institution_type_id uuid REFERENCES reference.institution_type(institution_type_id),
  registration_number text, email citext, phone text, address jsonb NOT NULL DEFAULT '{}'::jsonb,
  status text NOT NULL DEFAULT 'ACTIVE' CHECK (status IN ('ACTIVE','INACTIVE','MERGED')),
  merged_into_grantee_id uuid REFERENCES core.grantee(grantee_id), source_lineage jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX grantee_external_key_unique_idx ON core.grantee(external_key) WHERE external_key IS NOT NULL;
CREATE INDEX grantee_country_name_idx ON core.grantee(country_programme_id, normalized_name);

CREATE TABLE core.project (
  project_id uuid PRIMARY KEY DEFAULT gen_random_uuid(), project_number citext NOT NULL,
  normalized_project_number citext GENERATED ALWAYS AS (upper(regexp_replace(project_number,'[^A-Za-z0-9]+','','g'))) STORED,
  country_programme_id uuid NOT NULL REFERENCES core.country_programme(country_programme_id),
  current_revision_id uuid, current_workflow_state text NOT NULL DEFAULT 'DRAFT',
  operational_status text NOT NULL DEFAULT 'NOT_ACTIVE', legacy_source_key text,
  is_quarantined boolean NOT NULL DEFAULT false, quarantine_reason text,
  row_version bigint NOT NULL DEFAULT 1, created_at timestamptz NOT NULL DEFAULT now(),
  created_by uuid REFERENCES security.app_user(user_id), updated_at timestamptz NOT NULL DEFAULT now(),
  updated_by uuid REFERENCES security.app_user(user_id),
  CHECK (current_workflow_state IN ('DRAFT','SUBMITTED','QA_REVIEW','CHANGES_REQUESTED','APPROVED','SUPERSEDED','ARCHIVED')),
  CHECK (operational_status IN ('NOT_ACTIVE','UNDER_EXECUTION','ACTIVITIES_COMPLETE','FULLY_COMPLETED','TERMINATED'))
);
CREATE UNIQUE INDEX project_number_unique_idx ON core.project(normalized_project_number) WHERE NOT is_quarantined;
CREATE INDEX project_country_status_idx ON core.project(country_programme_id, operational_status);

CREATE TABLE core.project_revision (
  project_revision_id uuid PRIMARY KEY DEFAULT gen_random_uuid(), project_id uuid NOT NULL REFERENCES core.project(project_id),
  revision_number integer NOT NULL CHECK (revision_number > 0), title text NOT NULL,
  grantee_id uuid REFERENCES core.grantee(grantee_id), operational_phase_id uuid REFERENCES reference.operational_phase(operational_phase_id),
  funding_source_id uuid REFERENCES reference.funding_source(funding_source_id), project_type text NOT NULL,
  project_category text NOT NULL, grant_amount numeric(20,2) NOT NULL, grant_currency char(3) NOT NULL DEFAULT 'USD',
  grant_amount_usd numeric(20,2) NOT NULL, exchange_rate numeric(20,8), exchange_rate_date date,
  nsc_approval_date date, moa_signed_date date, start_date date, end_date date,
  record_state text NOT NULL, change_summary text, source_lineage jsonb NOT NULL DEFAULT '{}'::jsonb,
  submitted_at timestamptz, submitted_by uuid REFERENCES security.app_user(user_id),
  approved_at timestamptz, approved_by uuid REFERENCES security.app_user(user_id),
  created_at timestamptz NOT NULL DEFAULT now(), created_by uuid REFERENCES security.app_user(user_id),
  UNIQUE(project_id, revision_number), CHECK (grant_amount > 0), CHECK (grant_amount_usd > 0),
  CHECK (end_date IS NULL OR start_date IS NULL OR end_date >= start_date),
  CHECK (project_type IN ('PLANNING','FULL','OTHER')),
  CHECK (project_category IN ('REGULAR','STRATEGIC','OTHER')),
  CHECK (record_state IN ('DRAFT','SUBMITTED','QA_REVIEW','CHANGES_REQUESTED','APPROVED','SUPERSEDED','ARCHIVED')),
  CHECK (approved_by IS NULL OR submitted_by IS NULL OR approved_by <> submitted_by)
);
ALTER TABLE core.project ADD CONSTRAINT project_current_revision_fk
  FOREIGN KEY (current_revision_id) REFERENCES core.project_revision(project_revision_id) DEFERRABLE INITIALLY DEFERRED;
CREATE INDEX project_revision_project_idx ON core.project_revision(project_id, revision_number DESC);

CREATE TABLE core.project_focal_area (
  project_revision_id uuid NOT NULL REFERENCES core.project_revision(project_revision_id) ON DELETE CASCADE,
  focal_area_id uuid NOT NULL REFERENCES reference.focal_area(focal_area_id), is_primary boolean NOT NULL DEFAULT false,
  percentage numeric(5,2), PRIMARY KEY(project_revision_id, focal_area_id),
  CHECK (percentage IS NULL OR percentage BETWEEN 0 AND 100)
);
CREATE UNIQUE INDEX project_one_primary_focal_area_idx ON core.project_focal_area(project_revision_id) WHERE is_primary;
CREATE TABLE core.project_cofinancing (
  project_cofinancing_id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  project_revision_id uuid NOT NULL REFERENCES core.project_revision(project_revision_id) ON DELETE CASCADE,
  contribution_type text NOT NULL CHECK (contribution_type IN ('CASH','IN_KIND')),
  source_name text, amount numeric(20,2) NOT NULL CHECK (amount >= 0), currency char(3) NOT NULL,
  amount_usd numeric(20,2) NOT NULL CHECK (amount_usd >= 0), exchange_rate numeric(20,8), exchange_rate_date date,
  confirmed_zero boolean NOT NULL DEFAULT false,
  CHECK (NOT confirmed_zero OR amount = 0)
);
CREATE TABLE core.project_status_event (
  project_status_event_id uuid PRIMARY KEY DEFAULT gen_random_uuid(), project_id uuid NOT NULL REFERENCES core.project(project_id),
  from_status text, to_status text NOT NULL, effective_at timestamptz NOT NULL, reason text,
  changed_by uuid REFERENCES security.app_user(user_id), created_at timestamptz NOT NULL DEFAULT now(),
  CHECK (to_status IN ('NOT_ACTIVE','UNDER_EXECUTION','ACTIVITIES_COMPLETE','FULLY_COMPLETED','TERMINATED'))
);
CREATE TABLE core.project_document (
  project_document_id uuid PRIMARY KEY DEFAULT gen_random_uuid(), project_id uuid NOT NULL REFERENCES core.project(project_id),
  project_revision_id uuid REFERENCES core.project_revision(project_revision_id), document_type text NOT NULL,
  document_date date, storage_uri text NOT NULL, file_name text NOT NULL, mime_type text,
  checksum_sha256 char(64) NOT NULL, classification text NOT NULL DEFAULT 'INTERNAL', malware_scan_status text NOT NULL DEFAULT 'PENDING',
  uploaded_by uuid REFERENCES security.app_user(user_id), uploaded_at timestamptz NOT NULL DEFAULT now(),
  CHECK (classification IN ('PUBLIC','INTERNAL','CONFIDENTIAL','RESTRICTED')),
  CHECK (malware_scan_status IN ('PENDING','CLEAN','REJECTED','ERROR'))
);

CREATE TABLE allocation.funding_envelope (
  funding_envelope_id uuid PRIMARY KEY DEFAULT gen_random_uuid(), country_programme_id uuid REFERENCES core.country_programme(country_programme_id),
  operational_phase_id uuid NOT NULL REFERENCES reference.operational_phase(operational_phase_id),
  funding_source_id uuid NOT NULL REFERENCES reference.funding_source(funding_source_id),
  envelope_scope text NOT NULL DEFAULT 'COUNTRY', status text NOT NULL DEFAULT 'OPEN',
  created_at timestamptz NOT NULL DEFAULT now(), UNIQUE NULLS NOT DISTINCT(country_programme_id, operational_phase_id, funding_source_id),
  CHECK (envelope_scope IN ('COUNTRY','REGIONAL','GLOBAL')), CHECK (status IN ('OPEN','CLOSED','SUSPENDED'))
);
CREATE TABLE allocation.allocation_event (
  allocation_event_id uuid PRIMARY KEY DEFAULT gen_random_uuid(), funding_envelope_id uuid NOT NULL REFERENCES allocation.funding_envelope(funding_envelope_id),
  event_type text NOT NULL, amount_usd numeric(20,2) NOT NULL, effective_date date NOT NULL,
  decision_reference text NOT NULL, evidence_document_id uuid REFERENCES core.project_document(project_document_id),
  workflow_state text NOT NULL DEFAULT 'DRAFT', supersedes_event_id uuid REFERENCES allocation.allocation_event(allocation_event_id),
  submitted_by uuid REFERENCES security.app_user(user_id), submitted_at timestamptz,
  approved_by uuid REFERENCES security.app_user(user_id), approved_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(), created_by uuid REFERENCES security.app_user(user_id),
  CHECK (event_type IN ('TRANCHE','AMENDMENT','TRANSFER','REVERSAL','CLOSE_OUT')),
  CHECK (workflow_state IN ('DRAFT','PENDING_REVIEW','CHANGES_REQUESTED','APPROVED','SUPERSEDED','CANCELLED')),
  CHECK (approved_by IS NULL OR submitted_by IS NULL OR approved_by <> submitted_by)
);
CREATE TABLE allocation.adjustment_entry (
  adjustment_entry_id uuid PRIMARY KEY DEFAULT gen_random_uuid(), adjustment_batch_id uuid NOT NULL,
  funding_envelope_id uuid NOT NULL REFERENCES allocation.funding_envelope(funding_envelope_id),
  project_id uuid REFERENCES core.project(project_id), debit_usd numeric(20,2) NOT NULL DEFAULT 0,
  credit_usd numeric(20,2) NOT NULL DEFAULT 0, effective_date date NOT NULL, reason text NOT NULL,
  allocation_event_id uuid REFERENCES allocation.allocation_event(allocation_event_id), created_at timestamptz NOT NULL DEFAULT now(),
  CHECK (debit_usd >= 0 AND credit_usd >= 0), CHECK ((debit_usd = 0) <> (credit_usd = 0))
);
CREATE INDEX adjustment_batch_idx ON allocation.adjustment_entry(adjustment_batch_id);

CREATE TABLE integration.source_system (
  source_system_id uuid PRIMARY KEY DEFAULT gen_random_uuid(), code citext NOT NULL UNIQUE, name text NOT NULL,
  owner_role_id citext REFERENCES security.role(role_id), ingestion_mode text NOT NULL,
  freshness_sla_hours integer NOT NULL CHECK (freshness_sla_hours > 0), publication_critical boolean NOT NULL,
  active boolean NOT NULL DEFAULT true, contract_version text NOT NULL DEFAULT '1.0.0', config jsonb NOT NULL DEFAULT '{}'::jsonb
);
CREATE TABLE integration.source_snapshot (
  source_snapshot_id uuid PRIMARY KEY DEFAULT gen_random_uuid(), source_system_id uuid NOT NULL REFERENCES integration.source_system(source_system_id),
  source_reference text NOT NULL, reporting_at timestamptz NOT NULL, retrieved_at timestamptz NOT NULL DEFAULT now(),
  checksum_sha256 char(64) NOT NULL, file_size_bytes bigint, row_count bigint,
  query_manifest jsonb NOT NULL DEFAULT '{}'::jsonb, control_totals jsonb NOT NULL DEFAULT '{}'::jsonb,
  storage_uri text NOT NULL, classification text NOT NULL DEFAULT 'INTERNAL',
  created_by uuid REFERENCES security.app_user(user_id), UNIQUE(source_system_id, checksum_sha256)
);
CREATE TABLE integration.import_run (
  import_run_id uuid PRIMARY KEY DEFAULT gen_random_uuid(), source_snapshot_id uuid NOT NULL REFERENCES integration.source_snapshot(source_snapshot_id),
  status text NOT NULL DEFAULT 'RECEIVED', contract_version text NOT NULL, started_at timestamptz,
  completed_at timestamptz, source_row_count bigint NOT NULL DEFAULT 0, accepted_row_count bigint NOT NULL DEFAULT 0,
  quarantined_row_count bigint NOT NULL DEFAULT 0, duplicate_row_count bigint NOT NULL DEFAULT 0,
  ignored_row_count bigint NOT NULL DEFAULT 0, source_amount numeric(20,2), accepted_amount numeric(20,2),
  quarantined_amount numeric(20,2), duplicate_amount numeric(20,2), ignored_amount numeric(20,2),
  approved_by uuid REFERENCES security.app_user(user_id), approved_at timestamptz,
  correlation_id uuid NOT NULL DEFAULT gen_random_uuid(), error_summary jsonb NOT NULL DEFAULT '{}'::jsonb,
  CHECK (status IN ('RECEIVED','VALIDATING','FAILED','QUARANTINED','READY','APPLIED','RECONCILED','REJECTED')),
  CHECK (source_row_count >= 0 AND accepted_row_count >= 0 AND quarantined_row_count >= 0
         AND duplicate_row_count >= 0 AND ignored_row_count >= 0),
  CHECK (source_row_count = accepted_row_count + quarantined_row_count + duplicate_row_count + ignored_row_count
         OR status IN ('RECEIVED','VALIDATING','FAILED')),
  CHECK (source_amount IS NULL OR source_amount = coalesce(accepted_amount,0) + coalesce(quarantined_amount,0)
         + coalesce(duplicate_amount,0) + coalesce(ignored_amount,0))
);
CREATE TABLE integration.raw_record (
  raw_record_id uuid PRIMARY KEY DEFAULT gen_random_uuid(), import_run_id uuid NOT NULL REFERENCES integration.import_run(import_run_id) ON DELETE CASCADE,
  source_row_number bigint NOT NULL, source_record_key text, payload jsonb NOT NULL, payload_hash char(64) NOT NULL,
  duplicate_group_key text, disposition text NOT NULL DEFAULT 'PENDING', disposition_reason text,
  canonical_entity_type text, canonical_entity_id uuid,
  created_at timestamptz NOT NULL DEFAULT now(), UNIQUE(import_run_id, source_row_number),
  CHECK (disposition IN ('PENDING','ACCEPTED','QUARANTINED','DUPLICATE','IGNORED')),
  CHECK (disposition <> 'DUPLICATE' OR duplicate_group_key IS NOT NULL)
);
CREATE TABLE integration.import_error (
  import_error_id uuid PRIMARY KEY DEFAULT gen_random_uuid(), import_run_id uuid NOT NULL REFERENCES integration.import_run(import_run_id) ON DELETE CASCADE,
  raw_record_id uuid REFERENCES integration.raw_record(raw_record_id) ON DELETE CASCADE,
  error_code text NOT NULL, severity text NOT NULL, field_name text, message text NOT NULL, evidence jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now(), CHECK (severity IN ('INFO','WARNING','ERROR','BLOCKER'))
);

CREATE TABLE finance.commitment (
  commitment_id uuid PRIMARY KEY DEFAULT gen_random_uuid(), project_id uuid NOT NULL REFERENCES core.project(project_id),
  project_revision_id uuid NOT NULL REFERENCES core.project_revision(project_revision_id),
  funding_envelope_id uuid NOT NULL REFERENCES allocation.funding_envelope(funding_envelope_id),
  amount_usd numeric(20,2) NOT NULL CHECK (amount_usd > 0), effective_date date NOT NULL,
  status text NOT NULL DEFAULT 'ACTIVE', created_at timestamptz NOT NULL DEFAULT now(),
  CHECK (status IN ('ACTIVE','REVERSED','CANCELLED'))
);
CREATE TABLE finance.purchase_order (
  purchase_order_id uuid PRIMARY KEY DEFAULT gen_random_uuid(), source_system_id uuid NOT NULL REFERENCES integration.source_system(source_system_id),
  source_snapshot_id uuid NOT NULL REFERENCES integration.source_snapshot(source_snapshot_id), po_number citext NOT NULL,
  supplier_name text, country_programme_id uuid REFERENCES core.country_programme(country_programme_id), status text NOT NULL,
  valid_from_snapshot_at timestamptz NOT NULL, valid_to_snapshot_at timestamptz, source_payload jsonb NOT NULL DEFAULT '{}'::jsonb,
  UNIQUE(source_snapshot_id, po_number), CHECK (status IN ('OPEN','CLOSED','CANCELLED','UNKNOWN'))
);
CREATE TABLE finance.purchase_order_line (
  purchase_order_line_id uuid PRIMARY KEY DEFAULT gen_random_uuid(), purchase_order_id uuid NOT NULL REFERENCES finance.purchase_order(purchase_order_id),
  line_number text NOT NULL, external_project_reference text, original_amount numeric(20,2) NOT NULL,
  currency char(3) NOT NULL, original_amount_usd numeric(20,2), open_balance_usd numeric(20,2),
  scheduled_payment_date date, line_status text NOT NULL, source_payload jsonb NOT NULL DEFAULT '{}'::jsonb,
  UNIQUE(purchase_order_id, line_number), CHECK (line_status IN ('OPEN','CLOSED','CANCELLED','UNKNOWN'))
);
CREATE TABLE finance.expenditure_transaction (
  expenditure_transaction_id uuid PRIMARY KEY DEFAULT gen_random_uuid(), source_system_id uuid NOT NULL REFERENCES integration.source_system(source_system_id),
  source_snapshot_id uuid NOT NULL REFERENCES integration.source_snapshot(source_snapshot_id), source_transaction_id text NOT NULL,
  source_line_id text NOT NULL, voucher_number text NOT NULL, po_number text, po_line_number text,
  country_programme_id uuid REFERENCES core.country_programme(country_programme_id), supplier_name text,
  engagement_code text, account_code_id uuid REFERENCES reference.account_code(account_code_id),
  expenditure_type_id uuid NOT NULL REFERENCES reference.expenditure_type(expenditure_type_id),
  classification_method text NOT NULL, classification_rule_version text NOT NULL,
  amount numeric(20,2) NOT NULL, currency char(3) NOT NULL, amount_usd numeric(20,2) NOT NULL,
  fx_rate numeric(20,8), fx_rate_date date, transaction_date date NOT NULL, invoice_reference text,
  external_project_reference text, project_reference_source text NOT NULL,
  source_record_fingerprint char(64) NOT NULL,
  reversal_of_transaction_id uuid REFERENCES finance.expenditure_transaction(expenditure_transaction_id),
  source_payload jsonb NOT NULL DEFAULT '{}'::jsonb, UNIQUE(source_system_id, source_transaction_id, source_line_id),
  CHECK (classification_method IN ('SOURCE','MAPPING','REVIEWED_MANUAL')),
  CHECK (project_reference_source IN ('EXTERNAL_PO_REFERENCE','INVOICE_REFERENCE','MANUAL','NONE')),
  CHECK (currency = upper(currency)),
  CHECK ((currency='USD' AND (fx_rate IS NULL OR fx_rate=1)) OR
         (currency<>'USD' AND fx_rate IS NOT NULL AND fx_rate > 0 AND fx_rate_date IS NOT NULL))
);
CREATE TABLE finance.financial_match (
  financial_match_id uuid PRIMARY KEY DEFAULT gen_random_uuid(), source_entity_type text NOT NULL,
  source_entity_id uuid NOT NULL, project_id uuid NOT NULL REFERENCES core.project(project_id),
  match_method text NOT NULL, confidence numeric(5,4), decision text NOT NULL,
  decided_by uuid REFERENCES security.app_user(user_id), decided_at timestamptz, comment text,
  valid_from timestamptz NOT NULL DEFAULT now(), valid_to timestamptz,
  CHECK (source_entity_type IN ('PURCHASE_ORDER_LINE','EXPENDITURE_TRANSACTION')),
  CHECK (match_method IN ('EXACT_REFERENCE','MAPPING','SUGGESTED','MANUAL')),
  CHECK (decision IN ('PROPOSED','APPROVED','REJECTED','SUPERSEDED')),
  CHECK (confidence IS NULL OR confidence BETWEEN 0 AND 1)
);
CREATE UNIQUE INDEX financial_match_active_idx ON finance.financial_match(source_entity_type, source_entity_id)
  WHERE decision='APPROVED' AND valid_to IS NULL;
CREATE TABLE finance.reconciliation_period (
  reconciliation_period_id uuid PRIMARY KEY DEFAULT gen_random_uuid(), period_code citext NOT NULL UNIQUE,
  reporting_at timestamptz NOT NULL, status text NOT NULL DEFAULT 'WORKING', source_snapshot_ids uuid[] NOT NULL,
  control_totals jsonb NOT NULL DEFAULT '{}'::jsonb, variance_summary jsonb NOT NULL DEFAULT '{}'::jsonb,
  submitted_by uuid REFERENCES security.app_user(user_id), submitted_at timestamptz,
  published_by uuid REFERENCES security.app_user(user_id), published_at timestamptz,
  CHECK (status IN ('WORKING','PENDING_REVIEW','CHANGES_REQUESTED','PUBLISHED','SUPERSEDED')),
  CHECK (published_by IS NULL OR submitted_by IS NULL OR published_by <> submitted_by)
);

CREATE TABLE budget.budget_cycle (
  budget_cycle_id uuid PRIMARY KEY DEFAULT gen_random_uuid(), cycle_code citext NOT NULL UNIQUE,
  budget_year integer NOT NULL CHECK (budget_year BETWEEN 2000 AND 2200), opens_at timestamptz NOT NULL,
  submission_due_at timestamptz NOT NULL, closes_at timestamptz NOT NULL, policy_version text NOT NULL,
  workflow_policy jsonb NOT NULL DEFAULT '{}'::jsonb, status text NOT NULL DEFAULT 'DRAFT',
  CHECK (opens_at < submission_due_at AND submission_due_at <= closes_at),
  CHECK (status IN ('DRAFT','OPEN','REVIEW','CLOSED','ARCHIVED'))
);
CREATE TABLE budget.annual_work_plan (
  annual_work_plan_id uuid PRIMARY KEY DEFAULT gen_random_uuid(), budget_cycle_id uuid NOT NULL REFERENCES budget.budget_cycle(budget_cycle_id),
  country_programme_id uuid NOT NULL REFERENCES core.country_programme(country_programme_id), revision_number integer NOT NULL,
  plan_type text NOT NULL DEFAULT 'STANDARD', workflow_state text NOT NULL DEFAULT 'DRAFT', comments text,
  close_down_plan text, submitted_by uuid REFERENCES security.app_user(user_id), submitted_at timestamptz,
  approved_by uuid REFERENCES security.app_user(user_id), approved_at timestamptz,
  created_by uuid REFERENCES security.app_user(user_id), created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE(budget_cycle_id, country_programme_id, revision_number),
  CHECK (revision_number > 0), CHECK (plan_type IN ('STANDARD','CLOSE_DOWN')),
  CHECK (workflow_state IN ('DRAFT','SUBMITTED','ELIGIBILITY_REVIEW','REVISION_REQUESTED','UNOPS_CLEARED','CPMT_CLEARED','FINAL_APPROVAL','APPROVED','LOCKED','WITHDRAWN')),
  CHECK (approved_by IS NULL OR submitted_by IS NULL OR approved_by <> submitted_by)
);
CREATE TABLE budget.annual_work_plan_line (
  annual_work_plan_line_id uuid PRIMARY KEY DEFAULT gen_random_uuid(), annual_work_plan_id uuid NOT NULL REFERENCES budget.annual_work_plan(annual_work_plan_id) ON DELETE CASCADE,
  line_number integer NOT NULL, cost_category_id uuid NOT NULL REFERENCES reference.cost_category(cost_category_id),
  account_code_id uuid REFERENCES reference.account_code(account_code_id), activity text NOT NULL,
  description text, amount_usd numeric(20,2) NOT NULL CHECK (amount_usd >= 0), justification text,
  UNIQUE(annual_work_plan_id, line_number)
);
CREATE TABLE budget.annual_work_plan_line_funding (
  line_funding_id uuid PRIMARY KEY DEFAULT gen_random_uuid(), annual_work_plan_line_id uuid NOT NULL REFERENCES budget.annual_work_plan_line(annual_work_plan_line_id) ON DELETE CASCADE,
  funding_kind text NOT NULL, funding_source_id uuid REFERENCES reference.funding_source(funding_source_id),
  external_source_name text, amount_usd numeric(20,2) NOT NULL CHECK (amount_usd >= 0),
  CHECK (funding_kind IN ('SGP','COFINANCING')),
  CHECK ((funding_kind='SGP' AND funding_source_id IS NOT NULL) OR funding_kind='COFINANCING')
);
CREATE TABLE budget.budget_actual_mapping (
  budget_actual_mapping_id uuid PRIMARY KEY DEFAULT gen_random_uuid(), expenditure_transaction_id uuid NOT NULL REFERENCES finance.expenditure_transaction(expenditure_transaction_id),
  budget_cycle_id uuid NOT NULL REFERENCES budget.budget_cycle(budget_cycle_id),
  cost_category_id uuid NOT NULL REFERENCES reference.cost_category(cost_category_id), mapping_method text NOT NULL,
  decided_by uuid REFERENCES security.app_user(user_id), decided_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE(expenditure_transaction_id, budget_cycle_id)
);

CREATE TABLE qa.qa_rule (
  qa_rule_id citext PRIMARY KEY, name text NOT NULL, domain text NOT NULL, object_type text NOT NULL,
  owner_role_id citext REFERENCES security.role(role_id), created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE qa.qa_rule_version (
  qa_rule_version_id uuid PRIMARY KEY DEFAULT gen_random_uuid(), qa_rule_id citext NOT NULL REFERENCES qa.qa_rule(qa_rule_id),
  version integer NOT NULL CHECK (version > 0), provenance text NOT NULL, confidence text NOT NULL,
  severity text NOT NULL, blocking_stage text NOT NULL, evaluation_event text NOT NULL,
  condition_expression text NOT NULL, message_template text NOT NULL, implementation_notes text,
  auto_resolution text, confirmation_required boolean NOT NULL DEFAULT false, effective_from timestamptz,
  effective_to timestamptz, status text NOT NULL DEFAULT 'DRAFT', approved_by uuid REFERENCES security.app_user(user_id),
  approved_at timestamptz, UNIQUE(qa_rule_id, version),
  CHECK (severity IN ('Info','Warning','Error','Blocker','Critical')),
  CHECK (status IN ('DRAFT','IN_REVIEW','ACTIVE','RETIRED')),
  CHECK (effective_to IS NULL OR effective_from IS NULL OR effective_to > effective_from)
);
CREATE UNIQUE INDEX qa_rule_one_active_idx ON qa.qa_rule_version(qa_rule_id) WHERE status='ACTIVE' AND effective_to IS NULL;
CREATE TABLE qa.qa_issue (
  qa_issue_id uuid PRIMARY KEY DEFAULT gen_random_uuid(), qa_rule_version_id uuid NOT NULL REFERENCES qa.qa_rule_version(qa_rule_version_id),
  entity_type text NOT NULL, entity_id uuid NOT NULL, status text NOT NULL DEFAULT 'OPEN', severity text NOT NULL,
  owner_user_id uuid REFERENCES security.app_user(user_id), owner_role_id citext REFERENCES security.role(role_id),
  evidence jsonb NOT NULL DEFAULT '{}'::jsonb, first_detected_at timestamptz NOT NULL DEFAULT now(),
  last_detected_at timestamptz NOT NULL DEFAULT now(), due_at timestamptz, resolved_at timestamptz,
  waiver_expires_at timestamptz, row_version bigint NOT NULL DEFAULT 1,
  CHECK (status IN ('OPEN','ASSIGNED','IN_PROGRESS','RESOLUTION_PROPOSED','CLOSED','WAIVED','INVALIDATED'))
);
CREATE UNIQUE INDEX qa_issue_active_unique_idx ON qa.qa_issue(qa_rule_version_id, entity_type, entity_id)
  WHERE status IN ('OPEN','ASSIGNED','IN_PROGRESS','RESOLUTION_PROPOSED','WAIVED');
CREATE TABLE qa.qa_issue_event (
  qa_issue_event_id uuid PRIMARY KEY DEFAULT gen_random_uuid(), qa_issue_id uuid NOT NULL REFERENCES qa.qa_issue(qa_issue_id),
  event_type text NOT NULL, from_status text, to_status text, comment text, evidence jsonb NOT NULL DEFAULT '{}'::jsonb,
  actor_user_id uuid REFERENCES security.app_user(user_id), occurred_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE workflow.workflow_instance (
  workflow_instance_id uuid PRIMARY KEY DEFAULT gen_random_uuid(), workflow_code text NOT NULL,
  entity_type text NOT NULL, entity_id uuid NOT NULL, current_state text NOT NULL, row_version bigint NOT NULL DEFAULT 1,
  created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE(workflow_code, entity_type, entity_id)
);
CREATE TABLE workflow.workflow_event (
  workflow_event_id uuid PRIMARY KEY DEFAULT gen_random_uuid(), workflow_instance_id uuid NOT NULL REFERENCES workflow.workflow_instance(workflow_instance_id),
  from_state text, to_state text NOT NULL, action text NOT NULL, guard_results jsonb NOT NULL DEFAULT '{}'::jsonb,
  comment text, actor_user_id uuid REFERENCES security.app_user(user_id), correlation_id uuid NOT NULL,
  occurred_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE transition.rule_set (
  transition_rule_set_id uuid PRIMARY KEY DEFAULT gen_random_uuid(), code citext NOT NULL,
  version text NOT NULL, status text NOT NULL, definition jsonb NOT NULL, effective_from date, effective_to date,
  approved_by uuid REFERENCES security.app_user(user_id), approved_at timestamptz,
  UNIQUE(code, version), CHECK (status IN ('DRAFT','IN_REVIEW','ACTIVE','RETIRED'))
);
CREATE TABLE transition.assessment (
  assessment_id uuid PRIMARY KEY DEFAULT gen_random_uuid(), country_programme_id uuid NOT NULL REFERENCES core.country_programme(country_programme_id),
  transition_rule_set_id uuid NOT NULL REFERENCES transition.rule_set(transition_rule_set_id), assessment_date date NOT NULL,
  reporting_period_id uuid, status text NOT NULL DEFAULT 'DRAFT', total_score integer,
  input_complete boolean NOT NULL DEFAULT false, source_snapshot_ids uuid[] NOT NULL DEFAULT '{}', narrative text,
  created_by uuid REFERENCES security.app_user(user_id), created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE(country_programme_id, transition_rule_set_id, assessment_date),
  CHECK (status IN ('DRAFT','CALCULATED','REGIONAL_REVIEW','CPMT_REVIEW','FINAL_DECISION','PUBLISHED','SUPERSEDED')),
  CHECK (total_score IS NULL OR total_score BETWEEN 4 AND 12)
);
CREATE TABLE transition.assessment_component (
  assessment_component_id uuid PRIMARY KEY DEFAULT gen_random_uuid(), assessment_id uuid NOT NULL REFERENCES transition.assessment(assessment_id) ON DELETE CASCADE,
  component_code text NOT NULL, metric_name text NOT NULL, metric_numeric numeric(20,8), metric_date date,
  metric_text text, band text, score integer, source_lineage jsonb NOT NULL DEFAULT '{}'::jsonb,
  UNIQUE(assessment_id, component_code), CHECK (score IS NULL OR score BETWEEN 1 AND 3)
);
CREATE TABLE transition.decision (
  transition_decision_id uuid PRIMARY KEY DEFAULT gen_random_uuid(), assessment_id uuid NOT NULL UNIQUE REFERENCES transition.assessment(assessment_id),
  recommendation text, final_decision text NOT NULL, rationale text NOT NULL, override_reason text,
  effective_date date NOT NULL, decided_by uuid NOT NULL REFERENCES security.app_user(user_id), decided_at timestamptz NOT NULL DEFAULT now(),
  published_by uuid REFERENCES security.app_user(user_id), published_at timestamptz,
  CHECK (final_decision IN ('TRANSITION','CONDITIONAL_TRANSITION','CONTINUE','DEFER','OTHER'))
);

CREATE TABLE reporting.reporting_period (
  reporting_period_id uuid PRIMARY KEY DEFAULT gen_random_uuid(), period_code citext NOT NULL UNIQUE,
  as_of_at timestamptz NOT NULL, status text NOT NULL DEFAULT 'WORKING', source_snapshot_ids uuid[] NOT NULL,
  rule_versions jsonb NOT NULL DEFAULT '{}'::jsonb, parameters jsonb NOT NULL DEFAULT '{}'::jsonb,
  control_totals jsonb NOT NULL DEFAULT '{}'::jsonb, submitted_by uuid REFERENCES security.app_user(user_id),
  submitted_at timestamptz, published_by uuid REFERENCES security.app_user(user_id), published_at timestamptz,
  CHECK (status IN ('WORKING','PENDING_REVIEW','PUBLISHED','SUPERSEDED')),
  CHECK (published_by IS NULL OR submitted_by IS NULL OR published_by <> submitted_by)
);
ALTER TABLE transition.assessment ADD CONSTRAINT assessment_reporting_period_fk
  FOREIGN KEY (reporting_period_id) REFERENCES reporting.reporting_period(reporting_period_id);
CREATE TABLE reporting.projection_scenario (
  projection_scenario_id uuid PRIMARY KEY DEFAULT gen_random_uuid(), name text NOT NULL,
  base_reporting_period_id uuid NOT NULL REFERENCES reporting.reporting_period(reporting_period_id),
  version integer NOT NULL DEFAULT 1, status text NOT NULL DEFAULT 'DRAFT', assumptions jsonb NOT NULL,
  results jsonb NOT NULL DEFAULT '{}'::jsonb, created_by uuid REFERENCES security.app_user(user_id),
  created_at timestamptz NOT NULL DEFAULT now(), approved_by uuid REFERENCES security.app_user(user_id),
  approved_at timestamptz, UNIQUE(name, version), CHECK (status IN ('DRAFT','CALCULATED','APPROVED','ARCHIVED'))
);

CREATE TABLE audit.audit_event (
  audit_event_id uuid NOT NULL DEFAULT gen_random_uuid(), occurred_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  actor_user_id uuid, actor_type text NOT NULL, delegated_by_user_id uuid, action text NOT NULL,
  entity_type text NOT NULL, entity_id uuid, entity_revision text, before_hash char(64), after_hash char(64),
  changes jsonb NOT NULL DEFAULT '{}'::jsonb, correlation_id uuid NOT NULL, client_ip inet, user_agent text,
  source text NOT NULL DEFAULT 'API', PRIMARY KEY(audit_event_id, occurred_at)
) PARTITION BY RANGE (occurred_at);
CREATE TABLE audit.audit_event_default PARTITION OF audit.audit_event DEFAULT;
CREATE INDEX audit_event_entity_idx ON audit.audit_event(entity_type, entity_id, occurred_at DESC);
CREATE INDEX audit_event_actor_idx ON audit.audit_event(actor_user_id, occurred_at DESC);

CREATE TRIGGER region_updated BEFORE UPDATE ON reference.region FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
CREATE TRIGGER country_updated BEFORE UPDATE ON reference.country FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
CREATE TRIGGER user_updated BEFORE UPDATE ON security.app_user FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
CREATE TRIGGER country_programme_updated BEFORE UPDATE ON core.country_programme FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
CREATE TRIGGER grantee_updated BEFORE UPDATE ON core.grantee FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
CREATE TRIGGER project_updated BEFORE UPDATE ON core.project FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
CREATE TRIGGER workflow_updated BEFORE UPDATE ON workflow.workflow_instance FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE INDEX project_revision_phase_fund_idx ON core.project_revision(operational_phase_id, funding_source_id) WHERE record_state='APPROVED';
CREATE INDEX expenditure_date_idx ON finance.expenditure_transaction(transaction_date);
CREATE INDEX expenditure_external_ref_idx ON finance.expenditure_transaction(external_project_reference);
CREATE INDEX expenditure_voucher_idx ON finance.expenditure_transaction(voucher_number, source_line_id);
CREATE INDEX expenditure_type_country_idx ON finance.expenditure_transaction(expenditure_type_id, country_programme_id, transaction_date);
CREATE INDEX expenditure_fingerprint_idx ON finance.expenditure_transaction(source_record_fingerprint);
CREATE INDEX po_line_external_ref_idx ON finance.purchase_order_line(external_project_reference);
CREATE INDEX qa_issue_queue_idx ON qa.qa_issue(status, severity, owner_role_id, due_at);
CREATE INDEX raw_record_key_idx ON integration.raw_record(import_run_id, source_record_key);
CREATE INDEX raw_record_duplicate_idx ON integration.raw_record(import_run_id, duplicate_group_key) WHERE duplicate_group_key IS NOT NULL;
COMMIT;
