# Homologa Prevención

*Tu cumplimiento, nuestro compromiso.*

Plataforma web y móvil (responsive) para gestionar la documentación laboral y de prevención de riesgos de empresas mandantes y contratistas en Chile, con revisión profesional humana.

- **Estado:** Fase 1 lista (identidad visual, sistema de diseño y navegación responsive) sobre la base de las Entregas 1–10. Es apta como piloto con datos de prueba; **todavía no para datos reales** (ver `docs/REVISION_FINAL.md`, sección 6).
- **Tecnología:** Next.js 16 + TypeScript + Tailwind 4 + PostgreSQL (Prisma). Publicación prevista en Vercel + Supabase.

## Documentación

| Archivo | Contenido |
|---|---|
| `docs/insumos/` | Fuentes de verdad: `Base de Proyecto.md`, el Excel del checklist legal y el prompt de la Fase 1 |
| `docs/arquitectura.md` | Stack, capas y qué cambió en la Fase 1 |
| `docs/sistema-diseno.md` | Tokens, contraste, estados y componentes |
| `docs/navegacion-y-flujos.md` | Mapa de secciones, escritorio y móvil |
| `docs/decisiones-tecnicas.md` | Decisiones tomadas y pendientes |
| `docs/roadmap.md` | Hecho, próxima fase y pendientes |
| `docs/REVISION_FINAL.md`, `docs/SEGURIDAD.md`, `docs/DESPLIEGUE.md` | Revisión de seguridad, despliegue y respaldos |

## Ejecutar en local

Requisitos: Node 22 y PostgreSQL 16.

```bash
cp .env.example .env          # completa DATABASE_URL con tu base local
npm install
npm run db:migrate            # aplica las migraciones
npm run db:seed               # datos de demostración (solo base local)
npm run catalog:import        # importa el catálogo desde docs/insumos/*.xlsx
npm run dev                   # http://localhost:3000
```

Las cuentas de demostración usan la contraseña `Demo-Homologacion-2026` (por ejemplo `admin.montajes@demo.cl`, contratista, y `admin.minera@demo.cl`, mandante). Todos sus datos son ficticios. El equipo que revisa y aprueba documentos entra con `prevencionista@demo.cl` y `abogado@demo.cl` (bandeja en `/equipo`). Para avisos emergentes, define las claves `VAPID_*` (ver `.env.example`).

## Validaciones

```bash
npm run typecheck
npm run lint
TEST_DATABASE_URL=postgresql://USUARIO:CLAVE@localhost:5432/homolog_test npm test   # base separada, debe terminar en _test
npm run build
```
