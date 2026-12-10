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

- **El cliente solo responde preguntas y descarga.** Nunca puede subir ni entregarnos documentos (ni de la empresa, ni de trabajadores, ni para revisión del mandante). Al entrar sin solicitudes va directo a las preguntas. Esto vale para contratista, subcontratista y mandante.
- **Nosotros creamos todos los documentos.** Nunca exigir al cliente una «carpeta de arranque» ni documentos propios: cada solicitud genera todos los documentos que le corresponden, aunque el cliente haya subido alguno. No usar la expresión «carpeta de arranque» ni «lo que te falta».
- El borrador es solo una **ayuda opcional** para el prevencionista («Borrador de ayuda»); el cliente nunca lo ve. El prevencionista adjunta su documento final en el formato que use (PDF, Word, Excel, PowerPoint, OpenDocument o imagen) y lo entrega.
- Todo ocurre dentro de la aplicación (avisos en la app, sin correos).
