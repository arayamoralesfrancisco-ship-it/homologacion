-- CreateTable
CREATE TABLE "company_intakes" (
    "organization_id" UUID NOT NULL,
    "answers" JSONB NOT NULL,
    "submitted_at" TIMESTAMP(3),
    "updated_by_id" UUID NOT NULL,
    "updated_at" TIMESTAMP(3) NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "company_intakes_pkey" PRIMARY KEY ("organization_id")
);

-- AddForeignKey
ALTER TABLE "company_intakes" ADD CONSTRAINT "company_intakes_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "organizations"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

DO $$ BEGIN IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname='anon') THEN
  ALTER TABLE "company_intakes" ENABLE ROW LEVEL SECURITY;
  REVOKE ALL ON "company_intakes" FROM anon, authenticated;
END IF; END $$;
