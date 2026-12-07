-- CreateEnum
CREATE TYPE "EvidenceVersionStatus" AS ENUM ('VIGENTE', 'REEMPLAZADA', 'RETIRADA');

-- AlterTable
ALTER TABLE "contractor_relationships" ADD COLUMN     "shares_company_book" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "shares_company_book_at" TIMESTAMP(3);

-- CreateTable
CREATE TABLE "evidence_documents" (
    "id" UUID NOT NULL,
    "organization_id" UUID NOT NULL,
    "checklist_item_id" UUID NOT NULL,
    "created_by_id" UUID NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "evidence_documents_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "evidence_versions" (
    "id" UUID NOT NULL,
    "document_id" UUID NOT NULL,
    "version" INTEGER NOT NULL,
    "status" "EvidenceVersionStatus" NOT NULL DEFAULT 'VIGENTE',
    "storage_key" TEXT NOT NULL,
    "file_name" TEXT NOT NULL,
    "mime_type" TEXT NOT NULL,
    "size_bytes" INTEGER NOT NULL,
    "sha256" TEXT NOT NULL,
    "issued_at" DATE,
    "expires_at" DATE,
    "note" TEXT,
    "uploaded_by_id" UUID NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "retired_at" TIMESTAMP(3),
    "retired_by_id" UUID,
    "retire_reason" TEXT,

    CONSTRAINT "evidence_versions_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "evidence_documents_checklist_item_id_key" ON "evidence_documents"("checklist_item_id");

-- CreateIndex
CREATE INDEX "evidence_documents_organization_id_idx" ON "evidence_documents"("organization_id");

-- CreateIndex
CREATE UNIQUE INDEX "evidence_versions_storage_key_key" ON "evidence_versions"("storage_key");

-- CreateIndex
CREATE INDEX "evidence_versions_expires_at_idx" ON "evidence_versions"("expires_at");

-- CreateIndex
CREATE UNIQUE INDEX "evidence_versions_document_id_version_key" ON "evidence_versions"("document_id", "version");

-- AddForeignKey
ALTER TABLE "evidence_documents" ADD CONSTRAINT "evidence_documents_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "organizations"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "evidence_documents" ADD CONSTRAINT "evidence_documents_checklist_item_id_fkey" FOREIGN KEY ("checklist_item_id") REFERENCES "checklist_items"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "evidence_versions" ADD CONSTRAINT "evidence_versions_document_id_fkey" FOREIGN KEY ("document_id") REFERENCES "evidence_documents"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- El contenido de una versión de documento no cambia ni se borra; solo su estado y datos de retiro.
CREATE OR REPLACE FUNCTION protect_evidence_version() RETURNS trigger AS $$
BEGIN
  IF TG_OP = 'DELETE' THEN
    RAISE EXCEPTION 'Las versiones de documentos no se borran; se retiran';
  END IF;
  IF NEW.storage_key IS DISTINCT FROM OLD.storage_key OR NEW.sha256 IS DISTINCT FROM OLD.sha256 OR
     NEW.file_name IS DISTINCT FROM OLD.file_name OR NEW.size_bytes IS DISTINCT FROM OLD.size_bytes OR
     NEW.mime_type IS DISTINCT FROM OLD.mime_type OR NEW.document_id IS DISTINCT FROM OLD.document_id OR
     NEW.version IS DISTINCT FROM OLD.version OR NEW.uploaded_by_id IS DISTINCT FROM OLD.uploaded_by_id OR
     NEW.created_at IS DISTINCT FROM OLD.created_at THEN
    RAISE EXCEPTION 'El contenido de una versión de documento no se modifica';
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;
CREATE TRIGGER evidence_versions_protect
  BEFORE UPDATE OR DELETE ON "evidence_versions"
  FOR EACH ROW EXECUTE FUNCTION protect_evidence_version();
