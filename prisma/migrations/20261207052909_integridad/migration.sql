-- Reglas de integridad que Prisma no expresa por sí solo.

-- Una organización no puede ser mandante y contratista de sí misma.
ALTER TABLE "contractor_relationships"
  ADD CONSTRAINT "relationship_distinct_orgs" CHECK ("mandante_id" <> "contratista_id");

-- Una faena asociada a un contrato debe pertenecer a la mandante del contrato.
CREATE OR REPLACE FUNCTION check_contract_site_mandante() RETURNS trigger AS $$
BEGIN
  IF (SELECT mandante_id FROM contracts WHERE id = NEW.contract_id)
     IS DISTINCT FROM (SELECT mandante_id FROM sites WHERE id = NEW.site_id) THEN
    RAISE EXCEPTION 'La faena no pertenece a la mandante del contrato';
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;
CREATE TRIGGER contract_sites_same_mandante
  BEFORE INSERT OR UPDATE ON "contract_sites"
  FOR EACH ROW EXECUTE FUNCTION check_contract_site_mandante();

-- La auditoría solo admite agregar registros.
CREATE OR REPLACE FUNCTION audit_logs_append_only() RETURNS trigger AS $$
BEGIN
  RAISE EXCEPTION 'audit_logs es de solo inserción';
END;
$$ LANGUAGE plpgsql;
CREATE TRIGGER audit_logs_no_update
  BEFORE UPDATE OR DELETE ON "audit_logs"
  FOR EACH ROW EXECUTE FUNCTION audit_logs_append_only();
