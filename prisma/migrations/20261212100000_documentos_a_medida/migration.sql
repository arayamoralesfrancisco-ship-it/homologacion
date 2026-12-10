-- Documentos fuera del catálogo (lista de homologación o a medida): no tienen requisito de origen.
ALTER TABLE "service_documents" ALTER COLUMN "requirement_version_id" DROP NOT NULL;
