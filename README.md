# Homologación SaaS

Plataforma SaaS de gestión de cumplimiento, homologación y habilitación de empresas contratistas y trabajadores en Chile.

- **Estado:** Entrega 1 lista (acceso, empresas, contratos, faenas, aislamiento entre empresas). Ver `docs/ENTREGA_1.md`.
- **Tecnología:** Next.js + TypeScript + PostgreSQL (Prisma). Publicación prevista en Vercel.
- `docs/paquete/` — arquitectura objetivo, prompts de trabajo (00–09) y propuesta de la fase 01.
- `docs/insumos/` — Excel del checklist legal (fuente del catálogo de requisitos).
- `.claude/skills/` — skills de Claude Code usadas en el proyecto.

## Desarrollo

```bash
cp .env.example .env
npm install
npm run db:migrate
npm run db:seed
npm run dev
```

Pruebas: `npm test` · Tipos: `npm run typecheck` · Estilo: `npm run lint`
