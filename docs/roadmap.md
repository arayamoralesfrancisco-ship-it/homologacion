# Roadmap — Homologa Prevención

Cada fase requiere autorización expresa antes de comenzar.

## Hecho

- **Entregas 1–10 (2026-12-07):** base SaaS de homologación con auth y MFA, multi-tenant, catálogo de 52 requisitos importado del Excel, motor de aplicabilidad, trabajadores, documentos con huella SHA-256, revisión, habilitación, auditoría, avisos, informes, pagos en modo demo e IA de apoyo con confirmación humana. Ver `ENTREGA_*.md` y `REVISION_FINAL.md`.
- **Fase 1 (2026-12-10):** marca Homologa Prevención, sistema de diseño, app shell responsive (menú lateral y navegación inferior), vistas de acceso, inicio, solicitudes (informativa), documentos y expedientes, organización y perfil, y esta documentación.

- **Servicio de documentos (2026-12-10):** se quitó la verificación en dos pasos; registro público con mandante / contratista / subcontratista; inicio con bloques grandes; preguntas paso a paso que detectan los documentos faltantes y generan propuestas; bandeja del equipo (prevencionista y abogado) para editar, pedir información y aprobar; entrega en PDF con huella; avisos en campanita y emergentes (Web Push). Ver D11–D17.

## Siguiente paso recomendado

1. Cargar las plantillas reales del equipo (D15) y validar los 10 puntos pendientes del catálogo.
2. Adjuntar antecedentes en la solicitud (reutilizando el almacenamiento existente).
3. Avisos por cambio de ley (Fase 5).

## Plan original (referencia) — Fase 2: Planteamiento y solicitudes (MVP P1, puntos 2–7 de la spec)

1. Resolver las decisiones pendientes 1–3 de `decisiones-tecnicas.md`.
2. Modelo de datos `Solicitud` con estados de la sección 9 de la spec, auditada y aislada por organización.
3. Formulario guiado de planteamiento: preguntas por tipo de cliente, progreso, borrador guardado en el servidor y resumen antes de enviar.
4. Adjuntar antecedentes reutilizando el almacenamiento y la validación de archivos existentes.
5. Bandeja interna de Homologa Prevención y asignación a profesional.
6. Observaciones y solicitud de información adicional.

## Fases siguientes

- **Fase 3:** elaboración y carga del documento, revisión técnica/legal, aprobación profesional y entrega en el expediente (completa el MVP P1).
- **Fase 4:** biblioteca normativa con ficha por norma y proceso de revisión; plantillas controladas.
- **Fase 5:** monitoreo de fuentes oficiales, análisis de impacto y notificaciones por cambio normativo.

## Pendientes heredados antes de operar con datos reales

Ver `REVISION_FINAL.md`, sección 6: validación legal del catálogo, antivirus, restauración probada en Supabase, revisión legal de términos y privacidad, y proveedor de correo.
