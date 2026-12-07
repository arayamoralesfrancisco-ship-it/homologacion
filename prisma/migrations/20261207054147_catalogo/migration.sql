-- CreateEnum
CREATE TYPE "RequirementLevel" AS ENUM ('EMPRESA', 'TRABAJADOR', 'ASIGNACION', 'CONTRATO', 'FAENA');

-- CreateEnum
CREATE TYPE "RequirementType" AS ENUM ('LEGAL', 'CONTRACTUAL', 'INTERNO', 'REFERENCIA_ISO');

-- CreateEnum
CREATE TYPE "VersionStatus" AS ENUM ('BORRADOR', 'APROBADA', 'RETIRADA');

-- CreateTable
CREATE TABLE "import_runs" (
    "id" UUID NOT NULL,
    "file_name" TEXT NOT NULL,
    "sha256" TEXT NOT NULL,
    "actor_user_id" UUID,
    "raw_rows" JSONB NOT NULL,
    "summary" JSONB NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "import_runs_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "requirement_sources" (
    "id" UUID NOT NULL,
    "title" TEXT NOT NULL,
    "url" TEXT NOT NULL,
    "consulted_at" DATE,
    "import_run_id" UUID,
    "source_sheet" TEXT,
    "source_row" INTEGER,

    CONSTRAINT "requirement_sources_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "catalog_notes" (
    "id" UUID NOT NULL,
    "label" TEXT NOT NULL,
    "text" TEXT NOT NULL,
    "import_run_id" UUID NOT NULL,
    "source_sheet" TEXT NOT NULL,
    "source_row" INTEGER NOT NULL,

    CONSTRAINT "catalog_notes_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "requirements" (
    "id" UUID NOT NULL,
    "code" TEXT NOT NULL,
    "level" "RequirementLevel" NOT NULL,
    "types" "RequirementType"[],
    "category" TEXT NOT NULL,
    "owner_organization_id" UUID,
    "scope_contract_id" UUID,
    "scope_site_id" UUID,
    "source_sheet" TEXT,
    "source_row" INTEGER,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "requirements_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "requirement_versions" (
    "id" UUID NOT NULL,
    "requirement_id" UUID NOT NULL,
    "version" INTEGER NOT NULL,
    "status" "VersionStatus" NOT NULL DEFAULT 'BORRADOR',
    "original_text" TEXT NOT NULL,
    "explanatory_text" TEXT,
    "expected_evidence" TEXT,
    "legal_reference" TEXT,
    "original_applicability_text" TEXT,
    "original_row" JSONB,
    "rule" JSONB NOT NULL,
    "rule_explanation" TEXT NOT NULL,
    "needs_professional_review" BOOLEAN NOT NULL DEFAULT false,
    "review_note" TEXT,
    "criticality" TEXT,
    "valid_from" DATE NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "valid_to" DATE,
    "import_run_id" UUID,
    "created_by_user_id" UUID,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "requirement_versions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "requirement_links" (
    "from_id" UUID NOT NULL,
    "to_id" UUID NOT NULL,
    "kind" TEXT NOT NULL,

    CONSTRAINT "requirement_links_pkey" PRIMARY KEY ("from_id","to_id")
);

-- CreateTable
CREATE TABLE "applicability_parameters" (
    "key" TEXT NOT NULL,
    "label" TEXT NOT NULL,
    "value" INTEGER,
    "confirmed" BOOLEAN NOT NULL DEFAULT false,
    "source" TEXT,
    "confirmed_by_id" UUID,
    "confirmed_at" TIMESTAMP(3),

    CONSTRAINT "applicability_parameters_pkey" PRIMARY KEY ("key")
);

-- CreateTable
CREATE TABLE "checklist_templates" (
    "id" UUID NOT NULL,
    "code" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "level" "RequirementLevel" NOT NULL,
    "status_vocabulary" TEXT[],

    CONSTRAINT "checklist_templates_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "template_versions" (
    "id" UUID NOT NULL,
    "template_id" UUID NOT NULL,
    "version" INTEGER NOT NULL,
    "status" "VersionStatus" NOT NULL DEFAULT 'BORRADOR',
    "import_run_id" UUID,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "template_versions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "template_items" (
    "template_version_id" UUID NOT NULL,
    "requirement_version_id" UUID NOT NULL,
    "position" INTEGER NOT NULL,

    CONSTRAINT "template_items_pkey" PRIMARY KEY ("template_version_id","requirement_version_id")
);

-- CreateIndex
CREATE UNIQUE INDEX "import_runs_sha256_key" ON "import_runs"("sha256");

-- CreateIndex
CREATE UNIQUE INDEX "requirement_sources_url_key" ON "requirement_sources"("url");

-- CreateIndex
CREATE UNIQUE INDEX "catalog_notes_import_run_id_source_sheet_source_row_key" ON "catalog_notes"("import_run_id", "source_sheet", "source_row");

-- CreateIndex
CREATE INDEX "requirements_owner_organization_id_idx" ON "requirements"("owner_organization_id");

-- CreateIndex
CREATE UNIQUE INDEX "requirement_versions_requirement_id_version_key" ON "requirement_versions"("requirement_id", "version");

-- CreateIndex
CREATE UNIQUE INDEX "checklist_templates_code_key" ON "checklist_templates"("code");

-- CreateIndex
CREATE UNIQUE INDEX "template_versions_template_id_version_key" ON "template_versions"("template_id", "version");

-- CreateIndex
CREATE UNIQUE INDEX "template_items_template_version_id_position_key" ON "template_items"("template_version_id", "position");

-- AddForeignKey
ALTER TABLE "requirement_sources" ADD CONSTRAINT "requirement_sources_import_run_id_fkey" FOREIGN KEY ("import_run_id") REFERENCES "import_runs"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "catalog_notes" ADD CONSTRAINT "catalog_notes_import_run_id_fkey" FOREIGN KEY ("import_run_id") REFERENCES "import_runs"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "requirements" ADD CONSTRAINT "requirements_owner_organization_id_fkey" FOREIGN KEY ("owner_organization_id") REFERENCES "organizations"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "requirements" ADD CONSTRAINT "requirements_scope_contract_id_fkey" FOREIGN KEY ("scope_contract_id") REFERENCES "contracts"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "requirements" ADD CONSTRAINT "requirements_scope_site_id_fkey" FOREIGN KEY ("scope_site_id") REFERENCES "sites"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "requirement_versions" ADD CONSTRAINT "requirement_versions_requirement_id_fkey" FOREIGN KEY ("requirement_id") REFERENCES "requirements"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "requirement_versions" ADD CONSTRAINT "requirement_versions_import_run_id_fkey" FOREIGN KEY ("import_run_id") REFERENCES "import_runs"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "requirement_links" ADD CONSTRAINT "requirement_links_from_id_fkey" FOREIGN KEY ("from_id") REFERENCES "requirements"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "requirement_links" ADD CONSTRAINT "requirement_links_to_id_fkey" FOREIGN KEY ("to_id") REFERENCES "requirements"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "template_versions" ADD CONSTRAINT "template_versions_template_id_fkey" FOREIGN KEY ("template_id") REFERENCES "checklist_templates"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "template_versions" ADD CONSTRAINT "template_versions_import_run_id_fkey" FOREIGN KEY ("import_run_id") REFERENCES "import_runs"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "template_items" ADD CONSTRAINT "template_items_template_version_id_fkey" FOREIGN KEY ("template_version_id") REFERENCES "template_versions"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "template_items" ADD CONSTRAINT "template_items_requirement_version_id_fkey" FOREIGN KEY ("requirement_version_id") REFERENCES "requirement_versions"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- ---------- Reglas de integridad del catálogo ----------

-- Código único en el catálogo maestro y único por mandante en requisitos propios.
CREATE UNIQUE INDEX "requirements_master_code_key" ON "requirements" ("code") WHERE "owner_organization_id" IS NULL;
CREATE UNIQUE INDEX "requirements_owner_code_key" ON "requirements" ("owner_organization_id", "code") WHERE "owner_organization_id" IS NOT NULL;

-- Un requisito limitado a un contrato o faena solo puede ser de la mandante dueña de ese contrato o faena.
CREATE OR REPLACE FUNCTION check_requirement_scope() RETURNS trigger AS $$
BEGIN
  IF (NEW.scope_contract_id IS NOT NULL OR NEW.scope_site_id IS NOT NULL) AND NEW.owner_organization_id IS NULL THEN
    RAISE EXCEPTION 'Un requisito del catálogo maestro no puede limitarse a un contrato o faena';
  END IF;
  IF NEW.scope_contract_id IS NOT NULL AND
     (SELECT mandante_id FROM contracts WHERE id = NEW.scope_contract_id) IS DISTINCT FROM NEW.owner_organization_id THEN
    RAISE EXCEPTION 'El contrato no pertenece a la mandante dueña del requisito';
  END IF;
  IF NEW.scope_site_id IS NOT NULL AND
     (SELECT mandante_id FROM sites WHERE id = NEW.scope_site_id) IS DISTINCT FROM NEW.owner_organization_id THEN
    RAISE EXCEPTION 'La faena no pertenece a la mandante dueña del requisito';
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;
CREATE TRIGGER requirements_scope_check
  BEFORE INSERT OR UPDATE ON "requirements"
  FOR EACH ROW EXECUTE FUNCTION check_requirement_scope();

-- Una versión aprobada no cambia su contenido (solo puede retirarse o cerrarse su vigencia).
CREATE OR REPLACE FUNCTION protect_approved_version() RETURNS trigger AS $$
BEGIN
  IF TG_OP = 'DELETE' THEN
    IF OLD.status <> 'BORRADOR' THEN
      RAISE EXCEPTION 'Una versión aprobada no se puede borrar';
    END IF;
    RETURN OLD;
  END IF;
  IF OLD.status <> 'BORRADOR' AND (
       NEW.original_text IS DISTINCT FROM OLD.original_text OR
       NEW.explanatory_text IS DISTINCT FROM OLD.explanatory_text OR
       NEW.expected_evidence IS DISTINCT FROM OLD.expected_evidence OR
       NEW.legal_reference IS DISTINCT FROM OLD.legal_reference OR
       NEW.original_applicability_text IS DISTINCT FROM OLD.original_applicability_text OR
       NEW.rule IS DISTINCT FROM OLD.rule OR
       NEW.rule_explanation IS DISTINCT FROM OLD.rule_explanation OR
       NEW.version IS DISTINCT FROM OLD.version OR
       NEW.requirement_id IS DISTINCT FROM OLD.requirement_id OR
       (OLD.status = 'RETIRADA' AND NEW.status <> 'RETIRADA')
     ) THEN
    RAISE EXCEPTION 'Una versión aprobada no se edita: crea una versión nueva';
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;
CREATE TRIGGER requirement_versions_protect
  BEFORE UPDATE OR DELETE ON "requirement_versions"
  FOR EACH ROW EXECUTE FUNCTION protect_approved_version();
