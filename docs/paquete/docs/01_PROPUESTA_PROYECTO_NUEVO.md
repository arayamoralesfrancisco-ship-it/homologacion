# Fase 01 — Diagnóstico y propuesta (proyecto nuevo)

Fecha: 2026-12-07 · Estado: **pendiente de aprobación del dueño**

## Detectado

- No existe código previo. El dueño autorizó construir desde cero (excepción explícita a la regla «no crear otro proyecto» del prompt 00).
- Insumos disponibles: arquitectura objetivo (`docs/ARQUITECTURA_OBJETIVO.md`) y prompts 00–09.
- **Falta:** `Checklist_legal_ingreso_trabajador_y_documentos_legales.xlsx` (insumo obligatorio, prompt 03).
- **Falta:** repositorio GitHub donde guardar el trabajo.

## Tecnología propuesta

| Pieza | Elección | Por qué |
|---|---|---|
| Aplicación (pantallas + servidor) | **Next.js + TypeScript** | Un solo proyecto para frontend y backend; muy usado, fácil de mantener y contratar. |
| Base de datos | **PostgreSQL** (gestionada en **Supabase**, región São Paulo) | Relacional, sólida, con *Row-Level Security* como segunda barrera de aislamiento entre empresas. Respaldos automáticos. |
| Acceso a datos | **Prisma** (migraciones versionadas y reversibles) | Cambios de base de datos revisables, sin SQL a mano. |
| Usuarios e inicio de sesión | Auth de Supabase + roles propios en la base | Contraseñas con hash, MFA disponible para administradores. |
| Documentos | **Almacenamiento privado** de Supabase, enlaces firmados de corta duración | Ningún documento es público; cada descarga se autoriza en el servidor. |
| Publicación | **Vercel** (aplicación) | Despliegue desde GitHub, ambientes de prueba por cambio, rollback en un clic. |
| IA documental | Claude (revisión asistida) | Solo sugiere; la decisión es siempre de un evaluador humano. |
| Pagos | **Simulados** primero; luego Flow / Mercado Pago / Transbank (prompt 07) | No se cobra nada real hasta que el producto esté probado. |

**Alternativa:** Hostinger VPS con Docker (PostgreSQL + almacenamiento propio). Es más barato a escala, pero los respaldos, las actualizaciones y la seguridad del servidor pasan a ser tu responsabilidad. Recomiendo empezar gestionado y migrar solo si el costo lo justifica.

**Costo inicial estimado (a verificar en los sitios oficiales):** planes gratuitos para desarrollo; en producción, del orden de USD 45–70/mes (Supabase Pro + Vercel Pro), más el consumo de IA.

## Arquitectura inicial

```mermaid
flowchart LR
  U[Usuarios: mandante, contratista, evaluador, trabajador] --> W[Next.js en Vercel]
  W -->|autoriza cada consulta por rol, organización y contrato| DB[(PostgreSQL Supabase\nRLS por organización)]
  W -->|enlaces firmados temporales| S[(Documentos privados)]
  W -->|texto mínimo necesario| IA[Claude: apoyo documental]
  W -.-> P[Pasarela de pago Chile\n(fase posterior)]
  DB --> B[Respaldos automáticos + prueba de restauración]
```

## Ambientes

- **Desarrollo** (local / esta sesión) → **Pruebas** (vista previa en Vercel + proyecto Supabase de pruebas) → **Producción** (solo con tu aprobación).

## Riesgos principales

1. **Datos personales sensibles de trabajadores.** Mitigación: aislamiento por organización, mínimo privilegio, auditoría de accesos y datos alojados en la región más cercana con contrato de tratamiento de datos. Revisar con un abogado la nueva Ley 21.719 de protección de datos.
2. **Requisitos legales mal cargados.** Mitigación: el catálogo se importa del Excel sin inventar filas; las referencias legales registran fuente y fecha de consulta.
3. **IA tomada como autoridad.** Mitigación: la IA solo sugiere; toda aprobación queda firmada por una persona.
4. **Alcance muy grande (19 módulos).** Mitigación: entregas pequeñas en el orden del prompt 08, cada una probada.

## Primera entrega propuesta (tras aprobar)

1. Esqueleto del proyecto, CI (lint, tipos, pruebas) y estructura de carpetas.
2. Modelo de datos base (prompt 02): organizaciones, usuarios, roles, relaciones mandante–contratista, contratos, faenas.
3. Inicio de sesión y pruebas automáticas de que una empresa **no puede** ver datos de otra.

## Necesito de ti

- [ ] Aprobación de esta propuesta (o cambios).
- [ ] Nombre del repositorio GitHub vacío y privado (ej. `usuario/homologacion`).
- [ ] El Excel `Checklist_legal_ingreso_trabajador_y_documentos_legales.xlsx`.
