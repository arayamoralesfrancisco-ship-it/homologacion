import { db } from "@/server/db";
import { hashPassword } from "@/server/auth/password";

export const PASSWORD = "Clave-de-prueba-123";

/** Vacía todas las tablas de la base de pruebas (TRUNCATE no activa el bloqueo de auditoría por fila). */
export async function resetDb() {
  await db.$executeRawUnsafe(
    `TRUNCATE stored_files, service_document_files, service_messages, service_document_versions, service_documents, service_requests, push_subscriptions, relationship_invitations, review_responses, ai_suggestions, payment_events, payment_transactions, subscriptions, password_resets, invitations, login_challenges, mfa_recovery_codes, notification_preferences, notifications, habilitation_decisions, evidence_reviews, evidence_versions, evidence_documents, applicability_decisions, checklist_items, checklists, worker_assignments, workers, company_profiles, template_items, template_versions, checklist_templates, requirement_links, requirement_versions, requirements, catalog_notes, requirement_sources, import_runs, applicability_parameters, contract_sites, contracts, sites, contractor_relationships, sessions, memberships, audit_logs, users, organizations CASCADE`,
  );
}

/**
 * Escenario multi-mandante:
 *   Mandante A ── Contratista X ── Mandante B
 *   Mandante A ── Contratista Y
 */
export async function buildScenario() {
  await resetDb();
  const passwordHash = await hashPassword(PASSWORD);

  const mandanteA = await db.organization.create({ data: { kind: "MANDANTE", legalName: "Mandante A", rut: "1-1" } });
  const mandanteB = await db.organization.create({ data: { kind: "MANDANTE", legalName: "Mandante B", rut: "2-2" } });
  const contratistaX = await db.organization.create({ data: { kind: "CONTRATISTA", legalName: "Contratista X", rut: "3-3" } });
  const contratistaY = await db.organization.create({ data: { kind: "CONTRATISTA", legalName: "Contratista Y", rut: "4-4" } });

  const mkUser = (email: string, organizationId: string, role: "ORG_ADMIN" | "EVALUADOR" | "LECTOR" | "ENCARGADO_DOCUMENTAL") =>
    db.user.create({ data: { email, name: email, passwordHash, memberships: { create: { organizationId, role } } } });

  const users = {
    adminA: await mkUser("admin@a.cl", mandanteA.id, "ORG_ADMIN"),
    evaluadorA: await mkUser("eval@a.cl", mandanteA.id, "EVALUADOR"),
    adminB: await mkUser("admin@b.cl", mandanteB.id, "ORG_ADMIN"),
    adminX: await mkUser("admin@x.cl", contratistaX.id, "ORG_ADMIN"),
    adminY: await mkUser("admin@y.cl", contratistaY.id, "ORG_ADMIN"),
    sinEmpresa: await db.user.create({ data: { email: "nadie@z.cl", name: "Sin empresa", passwordHash } }),
  };

  const relAX = await db.contractorRelationship.create({ data: { mandanteId: mandanteA.id, contratistaId: contratistaX.id } });
  const relBX = await db.contractorRelationship.create({ data: { mandanteId: mandanteB.id, contratistaId: contratistaX.id } });
  const relAY = await db.contractorRelationship.create({ data: { mandanteId: mandanteA.id, contratistaId: contratistaY.id } });

  const siteA1 = await db.site.create({ data: { mandanteId: mandanteA.id, name: "Faena A1" } });
  const siteA2 = await db.site.create({ data: { mandanteId: mandanteA.id, name: "Faena A2" } });
  const siteB1 = await db.site.create({ data: { mandanteId: mandanteB.id, name: "Faena B1" } });

  const contractAX = await db.contract.create({
    data: { relationshipId: relAX.id, mandanteId: mandanteA.id, contratistaId: contratistaX.id, code: "AX-1", title: "Contrato A-X", sites: { create: [{ siteId: siteA1.id }] } },
  });
  const contractBX = await db.contract.create({
    data: { relationshipId: relBX.id, mandanteId: mandanteB.id, contratistaId: contratistaX.id, code: "BX-1", title: "Contrato B-X", sites: { create: [{ siteId: siteB1.id }] } },
  });
  const contractAY = await db.contract.create({
    data: { relationshipId: relAY.id, mandanteId: mandanteA.id, contratistaId: contratistaY.id, code: "AY-1", title: "Contrato A-Y", sites: { create: [{ siteId: siteA2.id }] } },
  });

  return {
    orgs: { mandanteA, mandanteB, contratistaX, contratistaY },
    users,
    rels: { relAX, relBX, relAY },
    sites: { siteA1, siteA2, siteB1 },
    contracts: { contractAX, contractBX, contractAY },
  };
}
