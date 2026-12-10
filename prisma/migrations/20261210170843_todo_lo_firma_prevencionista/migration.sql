-- Por ahora el equipo es un prevencionista de riesgos habilitado por la SEREMI: también firma
-- el Reglamento Interno (DL-02) y su comprobante de entrega (DL-03). Los ya entregados no cambian.
UPDATE "service_documents" SET "reviewer_role" = 'PREVENCIONISTA'
WHERE "code" IN ('DL-02', 'DL-03') AND "status" <> 'ENTREGADO' AND "reviewer_role" = 'ABOGADO';
