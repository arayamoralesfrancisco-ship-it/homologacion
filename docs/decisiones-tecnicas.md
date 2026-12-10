# Decisiones técnicas — Fase 1

| # | Decisión | Motivo | Alternativa descartada |
|---|---|---|---|
| D1 | Aplicar la Fase 1 **sobre la app existente**, no reconstruir desde cero | Ya existen auth real, multi-tenant, documentos, auditoría y 141 pruebas. Aprobado por el dueño el 2026-12-10 | Proyecto nuevo: botaba 10 entregas probadas |
| D2 | No instalar shadcn/ui | Suma varias dependencias (Radix y otras) para pocos componentes; Tailwind 4 basta | shadcn/ui |
| D3 | Agregar `lucide-react` | Íconos accesibles y consistentes en vez de emojis; una sola dependencia | Emojis / SVG a mano |
| D4 | Inter con `next/font/google` | Se descarga al compilar y se sirve desde el propio dominio: sin llamadas del navegador a Google | Fuente del sistema; `@fontsource` |
| D5 | Redefinir `slate-900` como `marino` | Las ~50 pantallas existentes heredan la marca sin reescribirse | Editar cada pantalla |
| D6 | Mantener las rutas y cambiar solo los nombres visibles (p. ej. `/contratos` → "Faenas y servicios") | No rompe enlaces, avisos ni pruebas | Renombrar rutas |
| D7 | "Planteamiento y solicitudes" visible en el menú con etiqueta "Próximamente" y vista informativa | Es el corazón del producto según la especificación; mostrarla sin simular funcionamiento | Ocultarla |
| D8 | Esqueleto de carga (`(app)/loading.tsx`) | Todas las vistas autenticadas consultan la base de datos | — |
| D9 | `prisma.config.ts`: `DIRECT_URL || DATABASE_URL` (antes `??`) | `.env.example` define `DIRECT_URL=""` y con `??` las migraciones locales fallaban | — |
| D11 | **Se quita la verificación en dos pasos** (2026-12-10) | Decisión del dueño: la app es para personas sin conocimientos técnicos y el código del celular es una traba. Contradice la sección 11 de `Base de Proyecto.md`, que la pedía para administradores. Las columnas y tablas de la base se conservan (migraciones solo aditivas); el inicio de sesión ya no las usa. | Mantenerla opcional u oculta |
| D10 | Insignias de "sin leer" en `red-700` en vez de `coral` | Coral con texto blanco da 3,76:1, bajo AA | — |

## Decisiones pendientes (requieren al dueño)

1. **Subcontratista:** la especificación distingue mandante / contratista / subcontratista, pero el modelo de datos solo tiene `MANDANTE` y `CONTRATISTA`. Agregarlo es un cambio de esquema y de reglas (Fase 2 o posterior).
2. **Rol interno de Homologa Prevención** (bandeja, asignación a prevencionista o abogado): hoy existe "administrador de la plataforma", pero no hay roles de profesional interno. Debe diseñarse junto con el módulo de solicitudes.
3. **Convivencia de los dos modelos:** la app actual es de autoservicio (la contratista carga y la mandante revisa). La especificación describe un servicio (el equipo elabora y entrega). Hay que definir si ambos flujos conviven y cómo se presentan al cliente.
4. **Sección Ayuda:** no hay contenido. Definir si es una página de preguntas frecuentes, un contacto o ambos.
5. **Logo definitivo:** el actual es provisorio (escudo de Lucide con el nombre). Reemplazar cuando exista diseño de marca.
