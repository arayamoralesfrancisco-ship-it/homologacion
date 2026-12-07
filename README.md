# Homologación SaaS

Plataforma SaaS de gestión de cumplimiento, homologación y habilitación de empresas contratistas y trabajadores en Chile.

- **Estado:** Entrega 2 lista (catálogo de requisitos desde el Excel y motor de aplicabilidad). Ver `docs/ENTREGA_1.md` y `docs/ENTREGA_2.md`.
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
npm run catalog:import
npm run dev
```

Pruebas: `npm test` · Tipos: `npm run typecheck` · Estilo: `npm run lint`
