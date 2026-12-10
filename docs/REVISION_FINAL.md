# Entrega 9 — Revisión final (prompt 09)

Fecha: 2026-12-07 · Rama revisada: `main` + `claude/entrega-9`.

## Veredicto

**La aplicación está lista para publicarse como piloto o demostración, con datos de prueba.**

**No está lista para operar con datos reales de trabajadores.** Quedan pendientes bloqueantes:
- validación legal del catálogo;
- antivirus;
- prueba de restauración en Supabase;
- envío de correos.

Cumplirlos es responsabilidad del dueño. El detalle está en la sección 6.

## 1. Resultado de las verificaciones automáticas

| Verificación | Resultado |
|---|---|
| Tipos (`npm run typecheck`) | Sin errores |
| Estilo (`npm run lint`) | Sin errores |
| Pruebas (`npm test`) | **130 de 130 aprobadas**, en 10 grupos: acceso, ingreso, motor de reglas, catálogo, trabajadores, documentos, revisión, pendientes, seguridad y pagos |
| Compilación de producción (`npm run build`) | Correcta |
| Pruebas en navegador (Entregas 4 a 8) | Correctas: subir, observar, corregir, aprobar y habilitar; informes; invitación, cuenta y verificación en dos pasos; pago demo; sugerencia de IA confirmada por una persona |
| Simulacro de respaldo y restauración (local) | Correcto (ver sección 4) |

## 2. Aislamiento entre empresas (evidencia)

Toda lectura o escritura pasa por la capa `src/server/*`, que filtra por las membresías de la persona. Además:

- **Pruebas automáticas de aislamiento** en cada módulo. Una empresa no puede ver ni modificar:
  - trabajadores, documentos o revisiones de otra;
  - decisiones, informes, avisos, suscripciones o sugerencias de IA de otra.

  Un registro ajeno responde como si no existiera.
- **Reglas en la base de datos** (triggers y checks), que impiden:
  - asignar trabajadores a contratos de una mandante sin vínculo;
  - que una decisión de habilitación quede a nombre de otra mandante;
  - editar o borrar la auditoría, las revisiones, las decisiones o las notificaciones de pago.
- **Revisión de las pantallas**: las pocas lecturas directas a la base desde las páginas son de datos propios (la propia cuenta y las propias empresas) o vienen después de una verificación de permisos. Archivos revisados:
  - `cuenta`;
  - `mi-empresa`;
  - `mi-empresa/documentos`;
  - `suscripcion`;
  - `plataforma`.
- **Descarga de documentos**: siempre pasa por el servidor, que revisa permisos, comprueba la huella SHA-256 y deja registro. No hay enlaces públicos.

## 3. Hallazgos por severidad

### Crítico

Ninguno en el código.

### Alto (resolver antes de usar datos reales)

| # | Hallazgo | Acción |
|---|---|---|
| A1 | **Las referencias legales no están validadas.** Hay 4 umbrales (RIOHS, Comité Paritario, Delegado SST, Departamento de Prevención) y 6 referencias genéricas (CI-07, CI-16, CI-19, CI-22, DL-26, DL-27) sin confirmar. El sistema ya los marca «requiere revisión» y no los aprueba solo. | Un abogado o prevencionista los valida con fuente oficial. |
| A2 | **No hay antivirus para los archivos subidos.** Hoy se valida el tipo real, el tamaño y la descarga como adjunto. | Integrar un análisis antivirus antes de aceptar documentos reales. |
| A3 | **La restauración de respaldos en Supabase no se ha probado.** El simulacro local fue exitoso. | Hacerla una vez publicada (sección 4). |
| A4 | ~~La verificación en dos pasos para administradores depende de una variable.~~ | **Cerrado 2026-12-10:** el dueño decidió quitar la verificación en dos pasos (`decisiones-tecnicas.md`, D11). |

### Medio

| # | Hallazgo | Comentario |
|---|---|---|
| M1 | `npm audit`: 3 avisos «altos» y 7 «moderados» en dependencias. | **No explotables en esta aplicación**:<br>• `effect` lo usa solo la herramienta de Prisma al compilar; no recibe datos de usuarios.<br>• `glob` y `uuid` están dentro de `exceljs` y se usan para empaquetar el Excel, sin datos externos.<br>La corrección automática fuerza versiones incompatibles. Revisar al actualizar Prisma o exceljs. |
| M2 | No hay envío de correos. | Las invitaciones y los enlaces de contraseña los copia el administrador. Los avisos son solo dentro de la aplicación. |
| M3 | Los documentos están limitados a 4 MB. | Es el límite de las solicitudes en Vercel. Para archivos mayores se necesita carga directa al almacenamiento. |
| M4 | No hay monitoreo ni alertas propias. | Se usan los registros de Vercel y de Supabase. Recomendado: alertas de errores (por ejemplo Sentry) y monitor de disponibilidad. |
| M5 | Escritura condicional en Supabase Storage no verificada. | Si la primera carga falla, definir `S3_CONDITIONAL_PUT=0`. Las claves ya son aleatorias, así que no hay riesgo de sobrescritura. |
| M6 | No hay herramienta para solicitudes de titulares de datos (Ley 19.628 / 21.719). | Hoy se atienden a mano. Un abogado debe definir el procedimiento. |

### Bajo (mejoras funcionales)

- Pantalla para aprobar borradores del catálogo y para requisitos propios de la mandante.
- Textos explicativos por requisito.
- Informes en PDF y filtro por período.
- Responder una observación sin subir un documento nuevo.
- Reutilizar un mismo documento en varias asignaciones.

## 4. Respaldo, restauración y vuelta atrás

**Simulacro local (2026-12-07):**
1. Se copió la base de desarrollo (`pg_dump`, formato custom) y se restauró en una base nueva.
2. Se verificó:
   - las mismas cantidades de usuarios (9), empresas (4), versiones de documentos (7), auditoría (101) y migraciones (9);
   - los mismos 11 triggers;
   - que la auditoría restaurada sigue sin poder editarse (el trigger rechazó el cambio).
3. Después, se probó en esa copia el script `npm run admin:create`.

**En Supabase** (pendiente A3):
1. Restaurar un respaldo diario en un proyecto aparte.
2. Apuntar una vista previa de Vercel a ese proyecto.
3. Ingresar, abrir un documento (verifica la huella) y registrar el resultado.
4. Repetirlo cada 6 meses.

**Vuelta atrás de una versión**:
- La aplicación se revierte con «Instant Rollback» de Vercel, que vuelve a la publicación anterior.
- Las migraciones son siempre **aditivas**: agregan, nunca borran. La versión anterior sigue funcionando con la base nueva.
- No se usa `migrate reset` ni migraciones destructivas.

## 5. Estado del catálogo (Excel del cliente)

- Importados **52 requisitos**: 23 de ingreso del trabajador y 29 documentos de empresa, con sus fuentes y notas, sin inventar filas.
- El mapeo de la primera importación lo aprobó el dueño (docs/DISENO_03_CATALOGO.md).
- Pendiente de validación: los umbrales y referencias del hallazgo A1.

## 6. Antes de operar con datos reales (lista de control)

- [ ] A1 Validación legal del catálogo, con responsable y fecha.
- [ ] A2 Antivirus de documentos.
- [ ] A3 Restauración probada en Supabase.
- [x] A4 No aplica: la verificación en dos pasos se quitó por decisión del dueño (D11).
- [ ] Términos de servicio y política de privacidad revisados por un abogado.
- [ ] Proveedor de correo para invitaciones y avisos (opcional pero recomendado).
- [ ] Revisión de seguridad externa (pentest), recomendada.
- [ ] Pagos: siguen en **MODO DEMO**. Activar un proveedor real requiere aprobación (docs/PAGOS_ANALISIS.md).
- [ ] IA: solo el proveedor «demo». Gemini u otro requiere aprobación y revisión de privacidad.

> La plataforma no está certificada en ISO/IEC 27001 ni en otra norma. No se debe afirmar lo contrario.
