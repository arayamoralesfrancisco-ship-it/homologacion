-- Índices para todas las claves foráneas (recomendación de Supabase).
-- CreateIndex
CREATE INDEX "checklist_items_requirement_version_id_idx" ON "checklist_items"("requirement_version_id");

-- CreateIndex
CREATE INDEX "checklists_template_version_id_idx" ON "checklists"("template_version_id");

-- CreateIndex
CREATE INDEX "contracts_relationship_id_mandante_id_contratista_id_idx" ON "contracts"("relationship_id", "mandante_id", "contratista_id");

-- CreateIndex
CREATE INDEX "habilitation_decisions_mandante_id_idx" ON "habilitation_decisions"("mandante_id");

-- CreateIndex
CREATE INDEX "login_challenges_user_id_idx" ON "login_challenges"("user_id");

-- CreateIndex
CREATE INDEX "password_resets_user_id_idx" ON "password_resets"("user_id");

-- CreateIndex
CREATE INDEX "relationship_invitations_decided_by_id_idx" ON "relationship_invitations"("decided_by_id");

-- CreateIndex
CREATE INDEX "relationship_invitations_invited_by_id_idx" ON "relationship_invitations"("invited_by_id");

-- CreateIndex
CREATE INDEX "requirement_links_to_id_idx" ON "requirement_links"("to_id");

-- CreateIndex
CREATE INDEX "requirement_sources_import_run_id_idx" ON "requirement_sources"("import_run_id");

-- CreateIndex
CREATE INDEX "requirement_versions_import_run_id_idx" ON "requirement_versions"("import_run_id");

-- CreateIndex
CREATE INDEX "requirements_scope_contract_id_idx" ON "requirements"("scope_contract_id");

-- CreateIndex
CREATE INDEX "requirements_scope_site_id_idx" ON "requirements"("scope_site_id");

-- CreateIndex
CREATE INDEX "review_responses_author_id_idx" ON "review_responses"("author_id");

-- CreateIndex
CREATE INDEX "review_responses_organization_id_idx" ON "review_responses"("organization_id");

-- CreateIndex
CREATE INDEX "template_items_requirement_version_id_idx" ON "template_items"("requirement_version_id");

-- CreateIndex
CREATE INDEX "template_versions_import_run_id_idx" ON "template_versions"("import_run_id");

-- CreateIndex
CREATE INDEX "worker_assignments_site_id_idx" ON "worker_assignments"("site_id");


-- Funciones con search_path fijo: nadie puede desviarlas con objetos en otro esquema.
ALTER FUNCTION public.check_contract_site_mandante() SET search_path = public, pg_temp;
ALTER FUNCTION public.audit_logs_append_only() SET search_path = public, pg_temp;
ALTER FUNCTION public.check_requirement_scope() SET search_path = public, pg_temp;
ALTER FUNCTION public.protect_approved_version() SET search_path = public, pg_temp;
ALTER FUNCTION public.check_assignment_consistency() SET search_path = public, pg_temp;
ALTER FUNCTION public.protect_evidence_version() SET search_path = public, pg_temp;
ALTER FUNCTION public.habilitation_mandante_matches() SET search_path = public, pg_temp;
ALTER FUNCTION public.append_only() SET search_path = public, pg_temp;
