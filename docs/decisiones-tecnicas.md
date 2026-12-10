# Decisiones técnicas — Fase 1

| # | Decisión | Motivo | Alternativa descartada |
|---|---|---|---|
| D1 | Aplicar la Fase 1 **sobre la app existente**, no reconstruir desde cero | Ya existen auth real, multi-tenant, documentos, auditoría y 141 pruebas. Aprobado por el dueño el 2026-12-10 | Proyecto nuevo: botaba 10 entregas probadas |
| D2 | No instalar shadcn/ui | Suma varias dependencias (Radix y otras) para pocos componentes; Tailwind 4 basta | shadcn/ui |
| D3 | Agregar `lucide-react` | Íconos accesibles y consistentes en vez de emojis; una sola dependencia | Emojis / SVG a mano |
| D4 | Inter con `next/font/google` | Se descarga al compilar y se sirve desde el propio dominio: sin llamadas del navegador a Google | Fuente del sistema; `@fontsource` |
| D5 | Redefinir `slate-900` como `marino` | Las ~50 pantallas existentes heredan la marca sin reescribirse | Editar cada pantalla |
| D6 | Mantener las rutas y cambiar solo los nombres visibles (p. ej. `/contratos` → "Faenas y servicios") | No rompe enlaces, avisos ni pruebas | Renombrar rutas |
| D7 | ~~"Planteamiento y solicitudes" con etiqueta "Próximamente"~~ Reemplazada por D14: ahora es "Mis solicitudes" y funciona | — | — |
| D8 | Esqueleto de carga (`(app)/loading.tsx`) | Todas las vistas autenticadas consultan la base de datos | — |
| D9 | `prisma.config.ts`: `DIRECT_URL || DATABASE_URL` (antes `??`) | `.env.example` define `DIRECT_URL=""` y con `??` las migraciones locales fallaban | — |
| D11 | **Se quita la verificación en dos pasos** (2026-12-10) | Decisión del dueño: la app es para personas sin conocimientos técnicos y el código del celular es una traba. Contradice la sección 11 de `Base de Proyecto.md`, que la pedía para administradores. Las columnas y tablas de la base se conservan (migraciones solo aditivas); el inicio de sesión ya no las usa. | Mantenerla opcional u oculta |
| D12 | **Subcontratista** = organización `CONTRATISTA` con `is_subcontractor = true` | Cambian solo los textos y las preguntas; los ~70 puntos del código que distinguen mandante/contratista siguen igual | Nuevo valor en el enum `OrgKind` |
| D13 | Registro público en `/registro` con 3 opciones grandes (mandante, contratista, subcontratista). Límite de 5 registros por IP y hora | Pedido del dueño: entrar solo, sin invitación | Alta solo por el administrador de la plataforma |
| D14 | **Servicio de documentos:** el cliente responde preguntas simples; la app detecta lo que le falta con el catálogo existente y genera una **propuesta** por documento. Prevencionista y abogado la revisan, editan y aprueban **dentro de la app** (`/equipo`). Al aprobar se genera el PDF con nombre, fecha, versión y huella | Pedido del dueño: "hagamos todo por aplicación". Resuelve las pendientes 2 y 3: conviven el autoservicio y el servicio | Revisión por correo |
| D15 | Las propuestas usan una **plantilla base** que rellena los datos del cliente y marca con `[COMPLETAR…]` lo que debe redactar el profesional. **No se puede aprobar** mientras quede alguna marca | La app no inventa contenido legal; el texto final lo pone el equipo. `shortcut:` en `src/server/service.ts` (`GENERABLE`): la lista de documentos generables y quién los aprueba está en el código; pasarla a la base cuando el equipo entregue sus plantillas | Generar el texto completo con IA |
| D18 | **Plantillas según la ley chilena** (`src/server/templates.ts`, versión `plantilla-cl-v1`) para los 17 documentos generables: marco normativo (Ley 16.744, DS 44, DS 594, Código del Trabajo, Ley 21.643, DS 76, DS 57, entre otros), alcance, responsables, desarrollo y formato de registro, adaptados a las respuestas del cliente. Solo queda por completar el representante legal | Pedido del dueño (2026-12-10). Cada plantilla debe ser validada una vez por el abogado y el prevencionista antes de usarse con clientes reales | Texto libre generado con IA en cada solicitud |
| D19 | **El cliente recibe el documento firmado por el profesional habilitado** (Word .docx o PDF, reconocido por su contenido), nunca el borrador. El profesional descarga el borrador en Word (lo pendiente en amarillo), lo completa, firma con su registro SEREMI y lo adjunta; al «Entregar» el cliente descarga ese archivo. Versiones nuevas reemplazan la entregada; todas quedan en `service_document_files` (solo inserción). Reemplaza al PDF con nota de aprobación generado por la app | Pedido del dueño (2026-12-10): la validez legal la da la firma del profesional habilitado por la SEREMI | PDF generado por la app con nota de aprobación |
| D20 | **Todos los documentos los firma el prevencionista** (incluidos DL-02 Reglamento Interno y DL-03 comprobante). La cuenta de abogado de prueba queda desactivada; el rol ABOGADO se conserva para el futuro | Pedido del dueño (2026-12-10): por ahora el equipo es un prevencionista de riesgos habilitado por la SEREMI | Abogado para DL-02 y DL-03 |
| D16 | Versiones de propuesta y mensajes **de solo inserción** (trigger `append_only`) | Respaldo ante una fiscalización: se ve quién cambió qué y cuándo | — |
| D17 | Avisos: campanita (siempre) + **Web Push** opcional con claves VAPID; dependencia `web-push` | Pedido del dueño: "las dos". Sin claves la app funciona igual | Servicio externo de notificaciones |
| D10 | Insignias de "sin leer" en `red-700` en vez de `coral` | Coral con texto blanco da 3,76:1, bajo AA | — |

## Decisiones pendientes (requieren al dueño)

1–3. Resueltas el 2026-12-10 (D12–D14).
5. **Validar las plantillas (D18):** el abogado y el prevencionista deben revisar una vez cada plantilla. El Reglamento Interno trae articulado completo (`src/server/templates-riohs.ts`, ~57 artículos según el tamaño y riesgos del cliente); el abogado debe revisarlo una vez y completar en cada cliente el horario y la forma de pago.
6. **Avisos por cambio de ley:** no construidos; requieren definir fuentes oficiales y quién las revisa.
4. **Sección Ayuda:** no hay contenido. Definir si es una página de preguntas frecuentes, un contacto o ambos.
5. **Logo definitivo:** el actual es provisorio (escudo de Lucide con el nombre). Reemplazar cuando exista diseño de marca.
