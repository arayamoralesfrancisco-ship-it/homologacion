-- AlterTable
ALTER TABLE "service_documents" ADD COLUMN     "delivered_file_number" INTEGER,
ADD COLUMN     "file_name" TEXT,
ADD COLUMN     "mime_type" TEXT;

-- CreateTable
CREATE TABLE "service_document_files" (
    "id" UUID NOT NULL,
    "document_id" UUID NOT NULL,
    "number" INTEGER NOT NULL,
    "file_name" TEXT NOT NULL,
    "mime_type" TEXT NOT NULL,
    "size_bytes" INTEGER NOT NULL,
    "storage_key" TEXT NOT NULL,
    "sha256" TEXT NOT NULL,
    "uploaded_by_id" UUID NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "service_document_files_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "service_document_files_document_id_number_key" ON "service_document_files"("document_id", "number");

-- AddForeignKey
ALTER TABLE "service_document_files" ADD CONSTRAINT "service_document_files_document_id_fkey" FOREIGN KEY ("document_id") REFERENCES "service_documents"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- Los archivos firmados son de solo agregar (respaldo ante auditorías).
CREATE TRIGGER service_document_files_no_update
  BEFORE UPDATE OR DELETE ON "service_document_files"
  FOR EACH ROW EXECUTE FUNCTION append_only();

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'anon') THEN
    ALTER TABLE "service_document_files" ENABLE ROW LEVEL SECURITY;
  END IF;
END $$;
