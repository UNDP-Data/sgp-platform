BEGIN;
CREATE OR REPLACE FUNCTION allocation.assert_adjustment_batch_balanced(p_batch_id uuid)
RETURNS void LANGUAGE plpgsql AS $$
DECLARE v_net numeric(20,2);
BEGIN
  SELECT coalesce(sum(debit_usd-credit_usd),0) INTO v_net
  FROM allocation.adjustment_entry WHERE adjustment_batch_id=p_batch_id;
  IF v_net <> 0 THEN RAISE EXCEPTION 'Adjustment batch % is not balanced; net %', p_batch_id, v_net
    USING ERRCODE='23514'; END IF;
END $$;

CREATE OR REPLACE FUNCTION integration.assert_import_controls(p_import_run_id uuid)
RETURNS void LANGUAGE plpgsql AS $$
DECLARE r integration.import_run%ROWTYPE;
BEGIN
  SELECT * INTO STRICT r FROM integration.import_run WHERE import_run_id=p_import_run_id FOR UPDATE;
  IF r.source_row_count <> r.accepted_row_count+r.quarantined_row_count+r.duplicate_row_count+r.ignored_row_count THEN
    RAISE EXCEPTION 'Import row control does not reconcile' USING ERRCODE='23514'; END IF;
  IF r.source_amount IS NOT NULL AND r.source_amount <> coalesce(r.accepted_amount,0)+coalesce(r.quarantined_amount,0)+coalesce(r.duplicate_amount,0)+coalesce(r.ignored_amount,0) THEN
    RAISE EXCEPTION 'Import amount control does not reconcile' USING ERRCODE='23514'; END IF;
  IF EXISTS (SELECT 1 FROM integration.raw_record WHERE import_run_id=p_import_run_id AND disposition='PENDING') THEN
    RAISE EXCEPTION 'Import contains undispositioned raw records' USING ERRCODE='23514'; END IF;
END $$;

CREATE OR REPLACE FUNCTION finance.assert_expenditure_snapshot_classified(p_source_snapshot_id uuid)
RETURNS void LANGUAGE plpgsql AS $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM finance.expenditure_transaction et
    JOIN reference.expenditure_type xt USING(expenditure_type_id)
    WHERE et.source_snapshot_id=p_source_snapshot_id AND xt.report_group='UNKNOWN'
  ) THEN
    RAISE EXCEPTION 'Expenditure snapshot contains Unknown accepted classifications' USING ERRCODE='23514';
  END IF;
END $$;

CREATE OR REPLACE FUNCTION audit.reject_mutation() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN RAISE EXCEPTION 'Audit events are append-only' USING ERRCODE='55000'; END $$;
CREATE TRIGGER audit_no_update BEFORE UPDATE OR DELETE ON audit.audit_event
  FOR EACH ROW EXECUTE FUNCTION audit.reject_mutation();
COMMIT;
