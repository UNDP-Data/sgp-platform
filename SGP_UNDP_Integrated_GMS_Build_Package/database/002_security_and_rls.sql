-- Execute after 001_schema.sql. API transactions set app.user_id and app.api_scopes locally.
BEGIN;
CREATE OR REPLACE FUNCTION security.current_user_id() RETURNS uuid
LANGUAGE sql STABLE AS $$ SELECT nullif(current_setting('app.user_id', true), '')::uuid $$;

CREATE OR REPLACE FUNCTION security.has_scope(p_role citext, p_scope_type text, p_scope_id uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = security, public AS $$
  SELECT EXISTS (
    SELECT 1 FROM security.user_role_scope urs
    WHERE urs.user_id = security.current_user_id() AND urs.role_id = p_role
      AND urs.effective_from <= now() AND (urs.effective_to IS NULL OR urs.effective_to > now())
      AND (urs.scope_type='GLOBAL' OR (urs.scope_type=p_scope_type AND urs.scope_id=p_scope_id))
  )
$$;

CREATE OR REPLACE FUNCTION security.can_view_country_programme(p_programme_id uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = security, core, reference, public AS $$
  SELECT EXISTS (
    SELECT 1 FROM security.user_role_scope urs
    JOIN core.country_programme cp ON cp.country_programme_id=p_programme_id
    JOIN reference.country c ON c.country_id=cp.country_id
    WHERE urs.user_id=security.current_user_id()
      AND urs.effective_from <= now() AND (urs.effective_to IS NULL OR urs.effective_to > now())
      AND (urs.scope_type='GLOBAL'
           OR (urs.scope_type='COUNTRY_PROGRAMME' AND urs.scope_id=cp.country_programme_id)
           OR (urs.scope_type='REGION' AND urs.scope_id=c.region_id))
  )
$$;

REVOKE ALL ON FUNCTION security.current_user_id() FROM PUBLIC;
REVOKE ALL ON FUNCTION security.has_scope(citext,text,uuid) FROM PUBLIC;
REVOKE ALL ON FUNCTION security.can_view_country_programme(uuid) FROM PUBLIC;

ALTER TABLE core.country_programme ENABLE ROW LEVEL SECURITY;
ALTER TABLE core.grantee ENABLE ROW LEVEL SECURITY;
ALTER TABLE core.project ENABLE ROW LEVEL SECURITY;
ALTER TABLE allocation.funding_envelope ENABLE ROW LEVEL SECURITY;
ALTER TABLE allocation.allocation_event ENABLE ROW LEVEL SECURITY;

CREATE POLICY country_programme_select ON core.country_programme FOR SELECT
  USING (security.can_view_country_programme(country_programme_id));
CREATE POLICY grantee_select ON core.grantee FOR SELECT
  USING (security.can_view_country_programme(country_programme_id));
CREATE POLICY project_select ON core.project FOR SELECT
  USING (security.can_view_country_programme(country_programme_id));
CREATE POLICY envelope_select ON allocation.funding_envelope FOR SELECT
  USING (country_programme_id IS NULL OR security.can_view_country_programme(country_programme_id));
CREATE POLICY allocation_event_select ON allocation.allocation_event FOR SELECT
  USING (EXISTS (SELECT 1 FROM allocation.funding_envelope fe
                WHERE fe.funding_envelope_id=allocation_event.funding_envelope_id
                  AND (fe.country_programme_id IS NULL OR security.can_view_country_programme(fe.country_programme_id))));

-- Writes are deliberately narrower and checked again in the service authorization layer.
CREATE POLICY project_country_editor_insert ON core.project FOR INSERT
  WITH CHECK (security.has_scope('country_editor','COUNTRY_PROGRAMME',country_programme_id)
              OR security.has_scope('cpmt_data_admin','GLOBAL',NULL));
CREATE POLICY project_country_editor_update ON core.project FOR UPDATE
  USING (security.has_scope('country_editor','COUNTRY_PROGRAMME',country_programme_id)
         OR security.has_scope('cpmt_data_admin','GLOBAL',NULL))
  WITH CHECK (security.has_scope('country_editor','COUNTRY_PROGRAMME',country_programme_id)
              OR security.has_scope('cpmt_data_admin','GLOBAL',NULL));
COMMIT;
