# Navegación y flujos — Homologa Prevención

La definición del menú está en un solo lugar: `src/app/(app)/nav.tsx`.

## Mapa del área autenticada

| Área (spec) | Ruta | Estado | Notas |
|---|---|---|---|
| Inicio / resumen | `/` | Operativa | "Siguiente paso" calculado con tareas reales; "Todo al día" si no hay |
| Mis solicitudes | `/solicitudes` | Activa | Lista, detalle con conversación y descarga; `/solicitudes/nueva` = 4 pasos (lo que necesitas, tu empresa, el trabajo, revisa y envía) |
| Bandeja del equipo | `/equipo` | Solo prevencionista y abogado | Solicitudes, propuestas por revisar, editor con versiones, pedir información, aprobar y entregar |
| Documentos y expedientes | `/documentos` | Operativa + Próximamente | Accesos reales a documentos de empresa, de trabajadores o por revisar; el "Expediente de Homologa Prevención" es un estado vacío |
| Trabajadores | `/trabajadores` | Operativa | Sin cambios funcionales |
| Faenas y servicios | `/contratos` | Operativa | Antes "Mis contratos"; solo cambia el nombre visible |
| Requisitos y cumplimiento | `/pendientes` (+ `/requisitos`) | Operativa | Antes "Pendientes"; el catálogo sigue en `/requisitos` |
| Informes | `/informes` | Operativa | — |
| Mi organización | `/mi-empresa` | Operativa | Antes "Mi empresa" |
| Notificaciones | `/avisos` | Operativa | Antes "Avisos" |
| Mi perfil | `/cuenta` | Operativa | Antes "Mi cuenta" |
| Administración | `/administracion` | Operativa | Solo administradores de la organización |
| Suscripción y pagos | `/suscripcion` | Operativa (pagos en modo demo) | Solo administradores de la organización |
| Plataforma | `/plataforma` | Operativa | Solo administradores de la plataforma |
| Ayuda | — | No construida | Fuera del menú hasta que exista |

Las rutas internas no cambiaron, así que los enlaces existentes, avisos y pruebas siguen funcionando.

## Escritorio (≥ 1024 px)

- Menú lateral fijo (marino) con tres grupos: principal, "Tu cuenta" y "Administración" (según rol).
- Barra superior: organización activa y su tipo, notificaciones con contador, perfil y salir.
- Contenido hasta 1152 px de ancho.

## Móvil (< 1024 px)

- Barra superior compacta: logo, organización y notificaciones.
- Navegación inferior: Inicio, Solicitudes, Documentos, Cumplimiento y **Menú**.
- "Menú" abre una hoja a pantalla completa con todas las secciones y "Salir". Se cierra con la X, con Escape o al elegir una opción.
- Enlace "Saltar al contenido" para teclado y lectores de pantalla.

## Flujos de esta fase

1. **Ingreso:** `/login` → `/`. Autenticación real, ya existente.
2. **Inicio:** muestra la tarea más urgente como "Siguiente paso" y el resto como tarjetas que llevan a `/pendientes#…`.
3. **Servicio de documentos:**
   1. Registro en `/login` → «Regístrate aquí» → mandante / contratista / subcontratista → datos → inicio.
   2. «Pedir mis documentos» → 4 pasos → se generan propuestas de los documentos que faltan → aviso al cliente y al equipo.
   3. El equipo edita (cada guardado es una versión), puede pedir información (el cliente responde en su solicitud) y aprueba cuando no queda ningún «[COMPLETAR…]».
   4. Al aprobar: PDF con firma del profesional y huella → aviso «Tu documento está listo» → descarga en Mis documentos.
