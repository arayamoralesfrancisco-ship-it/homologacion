-- CreateEnum
CREATE TYPE "ProfessionalRole" AS ENUM ('PREVENCIONISTA', 'ABOGADO');

-- CreateEnum
CREATE TYPE "ServiceRequestStatus" AS ENUM ('EN_ELABORACION', 'INFORMACION_PENDIENTE', 'ENTREGADA');

-- CreateEnum
CREATE TYPE "ServiceDocumentStatus" AS ENUM ('EN_REVISION', 'INFORMACION_PENDIENTE', 'ENTREGADO');

-- AlterTable
ALTER TABLE "organizations" ADD COLUMN     "is_subcontractor" BOOLEAN NOT NULL DEFAULT false;

-- AlterTable
ALTER TABLE "users" ADD COLUMN     "professional_role" "ProfessionalRole";

-- CreateTable
CREATE TABLE "service_requests" (
    "id" UUID NOT NULL,
    "organization_id" UUID NOT NULL,
    "created_by_id" UUID NOT NULL,
    "need" TEXT NOT NULL,
    "answers" JSONB NOT NULL,
    "status" "ServiceRequestStatus" NOT NULL DEFAULT 'EN_ELABORACION',
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "service_requests_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "service_documents" (
    "id" UUID NOT NULL,
    "request_id" UUID NOT NULL,
    "organization_id" UUID NOT NULL,
    "requirement_version_id" UUID NOT NULL,
    "code" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "reviewer_role" "ProfessionalRole" NOT NULL,
    "status" "ServiceDocumentStatus" NOT NULL DEFAULT 'EN_REVISION',
    "template_version" TEXT NOT NULL,
    "current_version" INTEGER NOT NULL DEFAULT 1,
    "approved_by_id" UUID,
    "approved_version" INTEGER,
    "approved_at" TIMESTAMP(3),
    "storage_key" TEXT,
    "sha256" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "service_documents_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "service_document_versions" (
    "id" UUID NOT NULL,
    "document_id" UUID NOT NULL,
    "version" INTEGER NOT NULL,
    "content" TEXT NOT NULL,
    "sha256" TEXT NOT NULL,
    "created_by_id" UUID,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "service_document_versions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "service_messages" (
    "id" UUID NOT NULL,
    "request_id" UUID NOT NULL,
    "author_id" UUID NOT NULL,
    "from_team" BOOLEAN NOT NULL,
    "text" TEXT NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "service_messages_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "push_subscriptions" (
    "id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "endpoint" TEXT NOT NULL,
    "p256dh" TEXT NOT NULL,
    "auth" TEXT NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "push_subscriptions_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "service_requests_organization_id_idx" ON "service_requests"("organization_id");

-- CreateIndex
CREATE INDEX "service_documents_organization_id_idx" ON "service_documents"("organization_id");

-- CreateIndex
CREATE INDEX "service_documents_status_reviewer_role_idx" ON "service_documents"("status", "reviewer_role");

-- CreateIndex
CREATE UNIQUE INDEX "service_documents_request_id_requirement_version_id_key" ON "service_documents"("request_id", "requirement_version_id");

-- CreateIndex
CREATE UNIQUE INDEX "service_document_versions_document_id_version_key" ON "service_document_versions"("document_id", "version");

-- CreateIndex
CREATE INDEX "service_messages_request_id_created_at_idx" ON "service_messages"("request_id", "created_at");

-- CreateIndex
CREATE UNIQUE INDEX "push_subscriptions_endpoint_key" ON "push_subscriptions"("endpoint");

-- CreateIndex
CREATE INDEX "push_subscriptions_user_id_idx" ON "push_subscriptions"("user_id");

-- AddForeignKey
ALTER TABLE "service_requests" ADD CONSTRAINT "service_requests_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "organizations"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "service_documents" ADD CONSTRAINT "service_documents_request_id_fkey" FOREIGN KEY ("request_id") REFERENCES "service_requests"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "service_document_versions" ADD CONSTRAINT "service_document_versions_document_id_fkey" FOREIGN KEY ("document_id") REFERENCES "service_documents"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "service_messages" ADD CONSTRAINT "service_messages_request_id_fkey" FOREIGN KEY ("request_id") REFERENCES "service_requests"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "push_subscriptions" ADD CONSTRAINT "push_subscriptions_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Las versiones de un documento y los mensajes son de solo agregar (respaldo ante auditorías).
CREATE OR REPLACE FUNCTION append_only() RETURNS trigger AS $$
BEGIN
  RAISE EXCEPTION '% es de solo inserción', TG_TABLE_NAME;
END;
$$ LANGUAGE plpgsql;
CREATE TRIGGER service_document_versions_no_update
  BEFORE UPDATE OR DELETE ON "service_document_versions"
  FOR EACH ROW EXECUTE FUNCTION append_only();
CREATE TRIGGER service_messages_no_update
  BEFORE UPDATE OR DELETE ON "service_messages"
  FOR EACH ROW EXECUTE FUNCTION append_only();

-- Las tablas nuevas tampoco quedan expuestas por la API de datos de Supabase (ver 20261207120000).
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'anon') THEN
    ALTER TABLE "service_requests" ENABLE ROW LEVEL SECURITY;
    ALTER TABLE "service_documents" ENABLE ROW LEVEL SECURITY;
    ALTER TABLE "service_document_versions" ENABLE ROW LEVEL SECURITY;
    ALTER TABLE "service_messages" ENABLE ROW LEVEL SECURITY;
    ALTER TABLE "push_subscriptions" ENABLE ROW LEVEL SECURITY;
  END IF;
END $$;
