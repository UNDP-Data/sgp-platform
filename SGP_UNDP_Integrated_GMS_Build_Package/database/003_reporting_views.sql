BEGIN;
CREATE OR REPLACE VIEW reporting.v_project_financial_position AS
WITH exp AS (
  SELECT fm.project_id, sum(et.amount_usd) AS expenditure_usd
  FROM finance.expenditure_transaction et
  JOIN reference.expenditure_type xt ON xt.expenditure_type_id=et.expenditure_type_id
  JOIN finance.financial_match fm ON fm.source_entity_type='EXPENDITURE_TRANSACTION'
    AND fm.source_entity_id=et.expenditure_transaction_id AND fm.decision='APPROVED' AND fm.valid_to IS NULL
  WHERE xt.counts_as_grant_expenditure
  GROUP BY fm.project_id
), po AS (
  SELECT fm.project_id, sum(pol.open_balance_usd) AS open_po_usd,
         max(pol.scheduled_payment_date) AS latest_scheduled_payment_date
  FROM finance.purchase_order_line pol
  JOIN finance.financial_match fm ON fm.source_entity_type='PURCHASE_ORDER_LINE'
    AND fm.source_entity_id=pol.purchase_order_line_id AND fm.decision='APPROVED' AND fm.valid_to IS NULL
  WHERE pol.line_status='OPEN'
  GROUP BY fm.project_id
), comm AS (
  SELECT project_id, sum(amount_usd) FILTER (WHERE status='ACTIVE') AS commitment_usd
  FROM finance.commitment GROUP BY project_id
)
SELECT p.project_id, p.project_number, p.country_programme_id, p.operational_status,
       coalesce(comm.commitment_usd,0)::numeric(20,2) AS commitment_usd,
       coalesce(exp.expenditure_usd,0)::numeric(20,2) AS expenditure_usd,
       coalesce(po.open_po_usd,0)::numeric(20,2) AS open_po_usd,
       (coalesce(exp.expenditure_usd,0)+coalesce(po.open_po_usd,0))::numeric(20,2) AS projected_expenditure_usd,
       po.latest_scheduled_payment_date
FROM core.project p LEFT JOIN comm ON comm.project_id=p.project_id
LEFT JOIN exp ON exp.project_id=p.project_id LEFT JOIN po ON po.project_id=p.project_id
WHERE p.current_workflow_state='APPROVED' AND NOT p.is_quarantined;

CREATE OR REPLACE VIEW reporting.v_funding_envelope_position AS
WITH alloc AS (
  SELECT funding_envelope_id, sum(amount_usd) AS allocation_usd
  FROM allocation.allocation_event WHERE workflow_state='APPROVED' GROUP BY funding_envelope_id
), comm AS (
  SELECT funding_envelope_id, sum(amount_usd) AS commitment_usd
  FROM finance.commitment WHERE status='ACTIVE' GROUP BY funding_envelope_id
)
SELECT fe.funding_envelope_id, fe.country_programme_id, fe.operational_phase_id, fe.funding_source_id,
       coalesce(a.allocation_usd,0)::numeric(20,2) allocation_usd,
       coalesce(c.commitment_usd,0)::numeric(20,2) commitment_usd,
       (coalesce(a.allocation_usd,0)-coalesce(c.commitment_usd,0))::numeric(20,2) commitment_balance_usd,
       CASE WHEN coalesce(a.allocation_usd,0)=0 THEN NULL
            ELSE c.commitment_usd/a.allocation_usd END AS commitment_rate
FROM allocation.funding_envelope fe LEFT JOIN alloc a USING(funding_envelope_id)
LEFT JOIN comm c USING(funding_envelope_id);

CREATE OR REPLACE VIEW reporting.v_country_portfolio AS
WITH project_rollup AS (
  SELECT p.country_programme_id,
         count(*) FILTER (WHERE p.current_workflow_state='APPROVED') approved_project_count,
         count(*) FILTER (WHERE p.operational_status IN ('NOT_ACTIVE','UNDER_EXECUTION')
           AND p.current_workflow_state='APPROVED') active_project_count,
         max(pr.end_date) FILTER (WHERE p.operational_status IN ('NOT_ACTIVE','UNDER_EXECUTION')
           AND p.current_workflow_state='APPROVED') latest_project_end_date
  FROM core.project p LEFT JOIN core.project_revision pr ON pr.project_revision_id=p.current_revision_id
  WHERE NOT p.is_quarantined GROUP BY p.country_programme_id
), envelope_rollup AS (
  SELECT country_programme_id, sum(allocation_usd) allocation_usd, sum(commitment_usd) commitment_usd
  FROM reporting.v_funding_envelope_position WHERE country_programme_id IS NOT NULL GROUP BY country_programme_id
)
SELECT cp.country_programme_id, cp.programme_code, cp.programme_name, c.iso2, c.name country_name,
       r.code region_code, coalesce(pr.approved_project_count,0) approved_project_count,
       coalesce(pr.active_project_count,0) active_project_count, pr.latest_project_end_date,
       coalesce(er.allocation_usd,0)::numeric(20,2) allocation_usd,
       coalesce(er.commitment_usd,0)::numeric(20,2) commitment_usd
FROM core.country_programme cp JOIN reference.country c USING(country_id)
LEFT JOIN reference.region r USING(region_id)
LEFT JOIN project_rollup pr USING(country_programme_id)
LEFT JOIN envelope_rollup er USING(country_programme_id);

CREATE OR REPLACE VIEW reporting.v_qa_queue_summary AS
SELECT entity_type, severity, status, owner_role_id, count(*) issue_count,
       min(first_detected_at) oldest_issue_at, count(*) FILTER (WHERE due_at < now()) overdue_count
FROM qa.qa_issue WHERE status IN ('OPEN','ASSIGNED','IN_PROGRESS','RESOLUTION_PROPOSED','WAIVED')
GROUP BY entity_type, severity, status, owner_role_id;

CREATE OR REPLACE VIEW reporting.v_awp_totals AS
SELECT awp.annual_work_plan_id, awp.country_programme_id, bc.budget_year,
       sum(l.amount_usd)::numeric(20,2) total_with_staff_usd,
       sum(l.amount_usd) FILTER (WHERE cc.category_group='NON_STAFF')::numeric(20,2) total_without_staff_usd
FROM budget.annual_work_plan awp JOIN budget.budget_cycle bc USING(budget_cycle_id)
JOIN budget.annual_work_plan_line l USING(annual_work_plan_id)
JOIN reference.cost_category cc USING(cost_category_id)
WHERE awp.workflow_state IN ('APPROVED','LOCKED')
GROUP BY awp.annual_work_plan_id, awp.country_programme_id, bc.budget_year;

CREATE OR REPLACE VIEW reporting.v_expenditure_control_by_snapshot AS
WITH classified AS (
  SELECT et.source_snapshot_id,
         sum(et.amount_usd) FILTER (WHERE xt.counts_as_grant_expenditure) AS grant_delivery_amount,
         sum(et.amount_usd) FILTER (WHERE xt.counts_as_management_fee) AS management_fee_amount,
         sum(et.amount_usd) FILTER (WHERE xt.report_group='OTHER') AS other_in_scope_amount,
         sum(et.amount_usd) FILTER (WHERE xt.report_group='EXCLUDED') AS excluded_amount,
         sum(et.amount_usd) FILTER (WHERE xt.report_group='UNKNOWN') AS unknown_amount
  FROM finance.expenditure_transaction et
  JOIN reference.expenditure_type xt USING(expenditure_type_id)
  GROUP BY et.source_snapshot_id
)
SELECT ir.import_run_id, ir.source_snapshot_id, ir.status, ir.contract_version,
       ir.source_row_count, ir.accepted_row_count, ir.quarantined_row_count,
       ir.duplicate_row_count, ir.ignored_row_count,
       ir.source_amount, ir.accepted_amount, ir.quarantined_amount,
       ir.duplicate_amount, ir.ignored_amount,
       (ir.source_row_count-ir.accepted_row_count-ir.quarantined_row_count-ir.duplicate_row_count-ir.ignored_row_count) AS row_control_variance,
       (ir.source_amount-coalesce(ir.accepted_amount,0)-coalesce(ir.quarantined_amount,0)-coalesce(ir.duplicate_amount,0)-coalesce(ir.ignored_amount,0))::numeric(20,2) AS amount_control_variance,
       coalesce(c.grant_delivery_amount,0)::numeric(20,2) AS grant_delivery_amount,
       coalesce(c.management_fee_amount,0)::numeric(20,2) AS management_fee_amount,
       coalesce(c.other_in_scope_amount,0)::numeric(20,2) AS other_in_scope_amount,
       coalesce(c.excluded_amount,0)::numeric(20,2) AS excluded_amount,
       coalesce(c.unknown_amount,0)::numeric(20,2) AS unknown_amount,
       (coalesce(ir.accepted_amount,0)-coalesce(c.grant_delivery_amount,0)-coalesce(c.management_fee_amount,0)
        -coalesce(c.other_in_scope_amount,0)-coalesce(c.excluded_amount,0)-coalesce(c.unknown_amount,0))::numeric(20,2) AS accepted_classification_variance
FROM integration.import_run ir
LEFT JOIN classified c USING(source_snapshot_id);

CREATE OR REPLACE VIEW publication.v_approved_project AS
SELECT p.project_id, p.project_number, cp.programme_code, c.name country_name, r.name region_name,
       pr.title, op.code operational_phase, fs.code funding_source, p.operational_status,
       pr.grant_amount_usd, pr.start_date, pr.end_date
FROM core.project p JOIN core.project_revision pr ON pr.project_revision_id=p.current_revision_id
JOIN core.country_programme cp USING(country_programme_id) JOIN reference.country c USING(country_id)
LEFT JOIN reference.region r USING(region_id) LEFT JOIN reference.operational_phase op USING(operational_phase_id)
LEFT JOIN reference.funding_source fs USING(funding_source_id)
WHERE p.current_workflow_state='APPROVED' AND NOT p.is_quarantined
  AND coalesce((pr.source_lineage->>'publication_approved')::boolean,false);
COMMIT;
