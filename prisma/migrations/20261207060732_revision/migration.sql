-- CreateEnum
CREATE TYPE "ReviewOutcome" AS ENUM ('APROBADO', 'OBSERVADO', 'RECHAZADO');

-- CreateEnum
CREATE TYPE "HabilitationScope" AS ENUM ('ASIGNACION', 'EMPRESA');

-- CreateEnum
CREATE TYPE "HabilitationOutcome" AS ENUM ('HABILITADO', 'NO_HABILITADO');

-- CreateTable
CREATE TABLE "evidence_reviews" (
    "id" UUID NOT NULL,
    "version_id" UUID NOT NULL,
    "mandante_id" UUID NOT NULL,
    "outcome" "ReviewOutcome" NOT NULL,
    "comment" TEXT,
    "reviewer_id" UUID NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "evidence_reviews_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "habilitation_decisions" (
    "id" UUID NOT NULL,
    "scope" "HabilitationScope" NOT NULL,
    "assignment_id" UUID,
    "relationship_id" UUID,
    "mandante_id" UUID NOT NULL,
    "outcome" "HabilitationOutcome" NOT NULL,
    "reason" TEXT NOT NULL,
    "snapshot" JSONB NOT NULL,
    "decided_by_id" UUID NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "habilitation_decisions_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "evidence_reviews_version_id_mandante_id_created_at_idx" ON "evidence_reviews"("version_id", "mandante_id", "created_at");

-- CreateIndex
CREATE INDEX "evidence_reviews_mandante_id_idx" ON "evidence_reviews"("mandante_id");

-- CreateIndex
CREATE INDEX "habilitation_decisions_assignment_id_created_at_idx" ON "habilitation_decisions"("assignment_id", "created_at");

-- CreateIndex
CREATE INDEX "habilitation_decisions_relationship_id_created_at_idx" ON "habilitation_decisions"("relationship_id", "created_at");

-- AddForeignKey
ALTER TABLE "evidence_reviews" ADD CONSTRAINT "evidence_reviews_version_id_fkey" FOREIGN KEY ("version_id") REFERENCES "evidence_versions"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "evidence_reviews" ADD CONSTRAINT "evidence_reviews_mandante_id_fkey" FOREIGN KEY ("mandante_id") REFERENCES "organizations"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "habilitation_decisions" ADD CONSTRAINT "habilitation_decisions_assignment_id_fkey" FOREIGN KEY ("assignment_id") REFERENCES "worker_assignments"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "habilitation_decisions" ADD CONSTRAINT "habilitation_decisions_relationship_id_fkey" FOREIGN KEY ("relationship_id") REFERENCES "contractor_relationships"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "habilitation_decisions" ADD CONSTRAINT "habilitation_decisions_mandante_id_fkey" FOREIGN KEY ("mandante_id") REFERENCES "organizations"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- ============================================================
-- Reglas de integridad (escritas a mano)
-- ============================================================

-- Historiales inmutables: ni edición ni borrado.
CREATE TRIGGER evidence_reviews_append_only
  BEFORE UPDATE OR DELETE ON "evidence_reviews"
  FOR EACH ROW EXECUTE FUNCTION audit_logs_append_only();

CREATE TRIGGER habilitation_decisions_append_only
  BEFORE UPDATE OR DELETE ON "habilitation_decisions"
  FOR EACH ROW EXECUTE FUNCTION audit_logs_append_only();

-- Una decisión es sobre una asignación O sobre una relación, según su alcance.
ALTER TABLE "habilitation_decisions" ADD CONSTRAINT "habilitation_decisions_scope_check" CHECK (
  ("scope" = 'ASIGNACION' AND "assignment_id" IS NOT NULL AND "relationship_id" IS NULL) OR
  ("scope" = 'EMPRESA' AND "relationship_id" IS NOT NULL AND "assignment_id" IS NULL)
);

-- La decisión siempre exige un motivo.
ALTER TABLE "habilitation_decisions" ADD CONSTRAINT "habilitation_decisions_reason_check" CHECK (length(trim("reason")) >= 10);

-- Observar o rechazar exige explicar qué corregir.
ALTER TABLE "evidence_reviews" ADD CONSTRAINT "evidence_reviews_comment_check" CHECK (
  "outcome" = 'APROBADO' OR length(trim(coalesce("comment", ''))) >= 10
);

-- La mandante que decide debe ser la parte mandante de la asignación o de la relación.
CREATE FUNCTION habilitation_mandante_matches() RETURNS trigger AS $$
DECLARE m uuid;
BEGIN
  IF NEW."scope" = 'ASIGNACION' THEN
    SELECT c."mandante_id" INTO m FROM "worker_assignments" a JOIN "contracts" c ON c."id" = a."contract_id" WHERE a."id" = NEW."assignment_id";
  ELSE
    SELECT r."mandante_id" INTO m FROM "contractor_relationships" r WHERE r."id" = NEW."relationship_id";
  END IF;
  IF m IS DISTINCT FROM NEW."mandante_id" THEN
    RAISE EXCEPTION 'La mandante de la decisión no corresponde';
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER habilitation_decisions_mandante
  BEFORE INSERT ON "habilitation_decisions"
  FOR EACH ROW EXECUTE FUNCTION habilitation_mandante_matches();
