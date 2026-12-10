# Navegación y flujos — Homologa Prevención

La definición del menú está en un solo lugar: `src/app/(app)/nav.tsx`.

## Mapa del área autenticada

| Área (spec) | Ruta | Estado | Notas |
|---|---|---|---|
| Inicio / resumen | `/` | Operativa | "Siguiente paso" calculado con tareas reales; "Todo al día" si no hay |
| Planteamiento y solicitudes | `/solicitudes` | **Próximamente** | Vista informativa: cómo funcionará, qué se preguntará y por qué. Sin formulario |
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

1. **Ingreso:** `/login` → (verificación en dos pasos si corresponde) → `/`. Autenticación real, ya existente.
2. **Inicio:** muestra la tarea más urgente como "Siguiente paso" y el resto como tarjetas que llevan a `/pendientes#…`.
3. **Planteamiento:** `/solicitudes` explica el proceso de 5 pasos. Se construirá en la Fase 2 (ver `roadmap.md`).
