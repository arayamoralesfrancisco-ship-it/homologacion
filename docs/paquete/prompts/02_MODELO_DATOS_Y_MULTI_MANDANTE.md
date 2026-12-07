# PROMPT 02 — MODELO DE DATOS Y MULTI-MANDANTE

Diseña el modelo relacional y la autorización multiempresa. No programes hasta presentar y validar el diseño.

## Entidades conceptuales mínimas

- organizations
- users
- organization_users
- roles / permissions (o equivalente del proyecto)
- workers
- contracts
- sites
- worker_assignments
- requirement_catalog
- requirement_versions
- requirement_rules
- requirement_sources
- checklist_templates
- checklist_items
- evidence_documents
- evidence_versions
- evaluations
- evaluation_items
- corrective_actions
- notifications
- audit_logs
- subscriptions
- payments

Adapta nombres y normalización al stack existente. No crees una tabla por cada documento o requisito.

## Reglas de dominio

- Una organización puede ser mandante o contratista según el modelo del producto.
- Una contratista puede vincularse con múltiples mandantes.
- Cada vínculo puede tener múltiples contratos y faenas.
- Cada trabajador pertenece a una organización empleadora y puede tener varias asignaciones.
- La evaluación de empresa se separa de la evaluación de trabajador.
- La habilitación se evalúa en el contexto de la asignación/contrato/faena.
- Evidencias pueden reutilizarse solo con autorización y validación de alcance y vigencia.
- La evaluación emitida por una mandante no se convierte automáticamente en evaluación de otra.
- Los datos personales de trabajadores se limitan a lo necesario y se restringen por finalidad y permisos.

## Aislamiento

Diseña controles para que:
- Cada usuario solo vea organizaciones y contratos autorizados.
- Una mandante no vea la información privada de otra mandante.
- Una contratista no acceda a datos de otra contratista.
- Los documentos de trabajadores solo sean visibles para roles autorizados y por necesidad operativa.
- Las consultas y descargas apliquen autorización en backend, no solo ocultamiento en frontend.

Evalúa Row-Level Security de PostgreSQL si aplica al stack, sin asumir que por sí sola resuelve toda la autorización.

## Entregables

- Diagrama entidad-relación.
- Diccionario de datos.
- Cardinalidades y claves.
- Índices y restricciones.
- Estrategia de versionado.
- Matriz rol/recurso/acción/ámbito.
- Modelo de aislamiento.
- Plan de migraciones reversibles.
- Pruebas negativas de acceso cruzado.

Separa requisito, regla de aplicabilidad, evidencia, evaluación, decisión y evento de auditoría.
