# PROMPT 08 — IMPLEMENTACIÓN, PRUEBAS Y DESPLIEGUE

Con el diagnóstico y diseños aprobados, prepara un plan incremental.

## Método de implementación

- Dividir en entregas pequeñas.
- Mantener compatibilidad con funcionalidades actuales.
- Crear rama de trabajo cuando corresponda.
- Revisar estado de Git antes de cada cambio.
- No sobrescribir trabajo del usuario.
- Crear migraciones reversibles y respaldos verificados.
- No ejecutar comandos destructivos.
- Documentar decisiones y cambios.

## Orden sugerido

1. Fundaciones y permisos.
2. Organizaciones y usuarios.
3. Mandantes, contratistas y relaciones.
4. Contratos y faenas.
5. Catálogo de requisitos y aplicabilidad.
6. Gestión documental.
7. Libro legal de empresa.
8. Trabajadores y asignaciones.
9. Checklist de ingreso.
10. Evaluación y homologación.
11. Continuidad y alertas.
12. Informes.
13. IA documental.
14. Pagos.
15. endurecimiento de seguridad y producción.

Ajusta el orden si el diagnóstico justifica dependencias diferentes.

## Pruebas

- Unitarias para reglas de aplicabilidad.
- Integración para flujos documentales.
- E2E para alta, carga, revisión y corrección.
- Permisos y aislamiento entre organizaciones.
- Casos multi-mandante.
- Reutilización de evidencia con autorización.
- Versionado y vencimientos.
- Webhooks e idempotencia en sandbox.
- Accesibilidad y responsive.
- Rendimiento y recuperación de respaldos.

## Despliegue

Documenta entornos, variables, secretos, migraciones, monitoreo, logs, backups, restauración, rollback y respuesta a incidentes.

No desplegar a producción ni ejecutar migraciones irreversibles sin aprobación explícita.
