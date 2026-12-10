# Arquitectura — Homologa Prevención

Estado al cierre de la **Fase 1** (2026-12-10). Este documento describe lo que existe en el código, no lo planificado.

## Stack

| Capa | Tecnología | Dónde |
|---|---|---|
| Web (web y móvil responsive) | Next.js 16, App Router, React 19, TypeScript estricto | `src/app` |
| Estilos | Tailwind CSS 4 con tokens propios (`@theme`) | `src/app/globals.css` |
| Íconos | `lucide-react` | — |
| Tipografía | Inter vía `next/font` (se aloja en el propio sitio) | `src/app/layout.tsx` |
| Dominio y acceso a datos | Módulos de servidor (`server-only`) | `src/server/*` |
| Base de datos | PostgreSQL con Prisma 7 (migraciones aditivas) | `prisma/` |
| Archivos | Almacenamiento privado compatible con S3 (local en desarrollo) | `src/server/storage` |
| Pruebas | Vitest contra una base `*_test` real | `tests/` |
| Publicación prevista | Vercel + Supabase (ver `DESPLIEGUE.md`) | `vercel.json` |

## Capas

```
src/app/(publico)     Páginas sin sesión: precios, términos, privacidad
src/app/login, ...    Acceso, verificación en dos pasos, invitación, nueva contraseña
src/app/(app)         Área autenticada: layout.tsx exige sesión (requireAccess)
  layout.tsx          App shell: barra superior + SideNav (escritorio) + MobileNav (móvil)
  nav.tsx             Definición única del menú y su filtrado por rol
  */page.tsx          Vistas: leen datos SOLO a través de src/server/*
  *-actions.ts        Server Actions: validan con zod y llaman a src/server/*
src/components        Componentes de presentación compartidos
  ui/                 Sistema de diseño (Fase 1): botones, estados, tarjetas, alertas, encabezados
src/server            Dominio: auth, access (multi-tenant), catalog, workers, evidence,
                      review, notifications, reports, audit, billing (demo), ai (demo)
```

Regla: la presentación no consulta la base de datos para datos ajenos. Todo pasa por `src/server/*`, que filtra por las membresías de la persona (ver `REVISION_FINAL.md`, sección 2).

## Qué cambió en la Fase 1

Solo presentación y navegación. **No se modificó** el esquema, las migraciones, la autenticación, los permisos ni la lógica de `src/server/*`, salvo el nombre visible de la marca en el emisor de la verificación en dos pasos y en los metadatos de los informes.

Detalle en `decisiones-tecnicas.md`, `sistema-diseno.md` y `navegacion-y-flujos.md`.
