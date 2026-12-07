-- CreateEnum
CREATE TYPE "RelationshipInvitationStatus" AS ENUM ('PENDIENTE', 'ACEPTADA', 'RECHAZADA', 'CANCELADA');

-- CreateTable
CREATE TABLE "relationship_invitations" (
    "id" UUID NOT NULL,
    "mandante_id" UUID NOT NULL,
    "contratista_id" UUID NOT NULL,
    "invited_by_id" UUID NOT NULL,
    "message" TEXT,
    "status" "RelationshipInvitationStatus" NOT NULL DEFAULT 'PENDIENTE',
    "decided_by_id" UUID,
    "decided_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "relationship_invitations_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "relationship_invitations_contratista_id_status_idx" ON "relationship_invitations"("contratista_id", "status");

-- CreateIndex
CREATE INDEX "relationship_invitations_mandante_id_status_idx" ON "relationship_invitations"("mandante_id", "status");

-- AddForeignKey
ALTER TABLE "relationship_invitations" ADD CONSTRAINT "relationship_invitations_mandante_id_fkey" FOREIGN KEY ("mandante_id") REFERENCES "organizations"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "relationship_invitations" ADD CONSTRAINT "relationship_invitations_contratista_id_fkey" FOREIGN KEY ("contratista_id") REFERENCES "organizations"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "relationship_invitations" ADD CONSTRAINT "relationship_invitations_invited_by_id_fkey" FOREIGN KEY ("invited_by_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "relationship_invitations" ADD CONSTRAINT "relationship_invitations_decided_by_id_fkey" FOREIGN KEY ("decided_by_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- Una sola invitación pendiente por par de empresas.
CREATE UNIQUE INDEX "relationship_invitations_pending_key" ON "relationship_invitations"("mandante_id", "contratista_id") WHERE "status" = 'PENDIENTE';
ALTER TABLE "relationship_invitations" ADD CONSTRAINT "relationship_invitations_message_len" CHECK ("message" IS NULL OR char_length("message") <= 500);

DO $$ BEGIN IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname='anon') THEN
  ALTER TABLE "relationship_invitations" ENABLE ROW LEVEL SECURITY;
  REVOKE ALL ON "relationship_invitations" FROM anon, authenticated;
END IF; END $$;
