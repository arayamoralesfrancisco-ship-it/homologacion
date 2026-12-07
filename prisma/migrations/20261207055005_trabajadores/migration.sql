-- CreateEnum
CREATE TYPE "WorkerLink" AS ENUM ('CONTRATO_TRABAJO', 'HONORARIOS', 'OTRO');

-- CreateEnum
CREATE TYPE "AssignmentStatus" AS ENUM ('ACTIVA', 'FINALIZADA');

-- CreateEnum
CREATE TYPE "ChecklistKind" AS ENUM ('INGRESO_TRABAJADOR', 'LIBRO_EMPRESA');

-- CreateEnum
CREATE TYPE "Applicability" AS ENUM ('APLICA', 'NO_APLICA', 'REVISION');

-- CreateTable
CREATE TABLE "company_profiles" (
    "organization_id" UUID NOT NULL,
    "economic_activity" TEXT,
    "contact_name" TEXT,
    "contact_email" TEXT,
    "contact_phone" TEXT,
    "dotacion" INTEGER,
    "tiene_trabajadores" BOOLEAN,
    "tiene_trabajadores_dependientes" BOOLEAN,
    "entrega_epp" BOOLEAN,
    "usa_sustancias_quimicas" BOOLEAN,
    "tiene_exposiciones" BOOLEAN,
    "agentes_riesgo" TEXT[],
    "agentes_riesgo_declarados" BOOLEAN NOT NULL DEFAULT false,
    "cargos_requieren_licencias" BOOLEAN,
    "tareas_con_procedimiento" BOOLEAN,
    "updated_by_id" UUID,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "company_profiles_pkey" PRIMARY KEY ("organization_id")
);

-- CreateTable
CREATE TABLE "workers" (
    "id" UUID NOT NULL,
    "employer_id" UUID NOT NULL,
    "rut" TEXT NOT NULL,
    "first_name" TEXT NOT NULL,
    "last_name" TEXT NOT NULL,
    "position" TEXT NOT NULL,
    "link" "WorkerLink" NOT NULL,
    "active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "workers_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "worker_assignments" (
    "id" UUID NOT NULL,
    "worker_id" UUID NOT NULL,
    "contract_id" UUID NOT NULL,
    "site_id" UUID,
    "task_description" TEXT,
    "status" "AssignmentStatus" NOT NULL DEFAULT 'ACTIVA',
    "start_date" DATE,
    "end_date" DATE,
    "requiere_epp" BOOLEAN,
    "opera_equipos_o_vehiculos" BOOLEAN,
    "tareas_criticas" TEXT[],
    "tareas_criticas_declaradas" BOOLEAN NOT NULL DEFAULT false,
    "requiere_aptitud_especial" BOOLEAN,
    "created_by_id" UUID,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "worker_assignments_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "checklists" (
    "id" UUID NOT NULL,
    "kind" "ChecklistKind" NOT NULL,
    "organization_id" UUID NOT NULL,
    "assignment_id" UUID,
    "template_version_id" UUID NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "evaluated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "checklists_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "checklist_items" (
    "id" UUID NOT NULL,
    "checklist_id" UUID NOT NULL,
    "requirement_version_id" UUID NOT NULL,
    "position" INTEGER NOT NULL,
    "origin" TEXT NOT NULL,
    "computed_applicability" "Applicability" NOT NULL,
    "computed_explanation" TEXT NOT NULL,
    "manual_applicability" "Applicability",
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "checklist_items_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "applicability_decisions" (
    "id" UUID NOT NULL,
    "item_id" UUID NOT NULL,
    "outcome" "Applicability",
    "reason" TEXT NOT NULL,
    "supporting_note" TEXT,
    "decided_by_id" UUID NOT NULL,
    "organization_id" UUID NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "applicability_decisions_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "workers_employer_id_rut_key" ON "workers"("employer_id", "rut");

-- CreateIndex
CREATE INDEX "worker_assignments_worker_id_idx" ON "worker_assignments"("worker_id");

-- CreateIndex
CREATE INDEX "worker_assignments_contract_id_idx" ON "worker_assignments"("contract_id");

-- CreateIndex
CREATE UNIQUE INDEX "checklists_assignment_id_key" ON "checklists"("assignment_id");

-- CreateIndex
CREATE INDEX "checklists_organization_id_idx" ON "checklists"("organization_id");

-- CreateIndex
CREATE UNIQUE INDEX "checklist_items_checklist_id_requirement_version_id_key" ON "checklist_items"("checklist_id", "requirement_version_id");

-- CreateIndex
CREATE INDEX "applicability_decisions_item_id_created_at_idx" ON "applicability_decisions"("item_id", "created_at");

-- AddForeignKey
ALTER TABLE "company_profiles" ADD CONSTRAINT "company_profiles_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "organizations"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "workers" ADD CONSTRAINT "workers_employer_id_fkey" FOREIGN KEY ("employer_id") REFERENCES "organizations"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "worker_assignments" ADD CONSTRAINT "worker_assignments_worker_id_fkey" FOREIGN KEY ("worker_id") REFERENCES "workers"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "worker_assignments" ADD CONSTRAINT "worker_assignments_contract_id_fkey" FOREIGN KEY ("contract_id") REFERENCES "contracts"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "worker_assignments" ADD CONSTRAINT "worker_assignments_site_id_fkey" FOREIGN KEY ("site_id") REFERENCES "sites"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "checklists" ADD CONSTRAINT "checklists_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "organizations"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "checklists" ADD CONSTRAINT "checklists_assignment_id_fkey" FOREIGN KEY ("assignment_id") REFERENCES "worker_assignments"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "checklists" ADD CONSTRAINT "checklists_template_version_id_fkey" FOREIGN KEY ("template_version_id") REFERENCES "template_versions"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "checklist_items" ADD CONSTRAINT "checklist_items_checklist_id_fkey" FOREIGN KEY ("checklist_id") REFERENCES "checklists"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "checklist_items" ADD CONSTRAINT "checklist_items_requirement_version_id_fkey" FOREIGN KEY ("requirement_version_id") REFERENCES "requirement_versions"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "applicability_decisions" ADD CONSTRAINT "applicability_decisions_item_id_fkey" FOREIGN KEY ("item_id") REFERENCES "checklist_items"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- ---------- Reglas de integridad: trabajadores y asignaciones ----------

-- Un trabajador solo puede asignarse a contratos de su empleador, y a faenas de ese contrato.
CREATE OR REPLACE FUNCTION check_assignment_consistency() RETURNS trigger AS $$
BEGIN
  IF (SELECT employer_id FROM workers WHERE id = NEW.worker_id)
     IS DISTINCT FROM (SELECT contratista_id FROM contracts WHERE id = NEW.contract_id) THEN
    RAISE EXCEPTION 'El trabajador no pertenece a la contratista del contrato';
  END IF;
  IF NEW.site_id IS NOT NULL AND NOT EXISTS (
       SELECT 1 FROM contract_sites WHERE contract_id = NEW.contract_id AND site_id = NEW.site_id) THEN
    RAISE EXCEPTION 'La faena no pertenece al contrato';
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;
CREATE TRIGGER worker_assignments_consistency
  BEFORE INSERT OR UPDATE ON "worker_assignments"
  FOR EACH ROW EXECUTE FUNCTION check_assignment_consistency();

-- El historial de decisiones de aplicabilidad solo admite agregar.
CREATE TRIGGER applicability_decisions_no_update
  BEFORE UPDATE OR DELETE ON "applicability_decisions"
  FOR EACH ROW EXECUTE FUNCTION audit_logs_append_only();
