<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->

## Reglas del producto (decididas por el dueño)

- **El cliente solo busca, elige y descarga.** Nunca puede subir ni entregarnos documentos (ni de la empresa, ni de trabajadores, ni para revisión del mandante). Pide con una sola barra de búsqueda (`src/lib/documentos.ts`): agrega a su lista solo los documentos que necesita, puede quitar cualquiera y envía; si no encuentra uno, lo pide con su nombre. Al entrar sin solicitudes va directo a esa pantalla. Esto vale para contratista, subcontratista y mandante.
- **Nosotros creamos los documentos que el cliente pide, y solo esos.** Nunca exigir al cliente una «carpeta de arranque», una carpeta completa ni documentos propios. No usar la expresión «carpeta de arranque» ni «lo que te falta». El prevencionista puede agregar a una solicitud cualquier documento de la lista o uno a medida.
- El borrador es solo una **ayuda opcional** para el prevencionista («Borrador de ayuda»); el cliente nunca lo ve. El prevencionista adjunta su documento final en el formato que use (PDF, Word, Excel, PowerPoint, OpenDocument o imagen) y lo entrega.
- Todo ocurre dentro de la aplicación (avisos en la app, sin correos).
