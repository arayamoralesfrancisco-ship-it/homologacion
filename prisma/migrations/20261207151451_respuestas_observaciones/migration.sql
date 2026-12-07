-- CreateTable
CREATE TABLE "review_responses" (
    "id" UUID NOT NULL,
    "review_id" UUID NOT NULL,
    "organization_id" UUID NOT NULL,
    "author_id" UUID NOT NULL,
    "text" TEXT NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "review_responses_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "review_responses_review_id_key" ON "review_responses"("review_id");

-- AddForeignKey
ALTER TABLE "review_responses" ADD CONSTRAINT "review_responses_review_id_fkey" FOREIGN KEY ("review_id") REFERENCES "evidence_reviews"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "review_responses" ADD CONSTRAINT "review_responses_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "organizations"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "review_responses" ADD CONSTRAINT "review_responses_author_id_fkey" FOREIGN KEY ("author_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "review_responses" ADD CONSTRAINT "review_responses_text_check" CHECK (char_length(btrim("text")) BETWEEN 10 AND 2000);

-- Historial inmutable, como las revisiones.
CREATE TRIGGER review_responses_append_only
  BEFORE UPDATE OR DELETE ON "review_responses"
  FOR EACH ROW EXECUTE FUNCTION audit_logs_append_only();

-- En Supabase, la tabla nueva también queda cerrada a la API de datos.
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'anon') THEN
    ALTER TABLE "review_responses" ENABLE ROW LEVEL SECURITY;
    REVOKE ALL ON "review_responses" FROM anon, authenticated;
  END IF;
END $$;
