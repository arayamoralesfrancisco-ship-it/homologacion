# Seguridad, datos personales y auditoría

Documento de trabajo. Describe los controles **implementados** y los **pendientes**. No es una certificación.

- La plataforma **no está certificada** en ISO/IEC 27001 ni en ninguna otra norma.
- ISO 27001 se usa solo como referencia de buenas prácticas.
- Las referencias legales deben validarlas un abogado o un prevencionista con fuente oficial.

## 1. Matriz de riesgos

| # | Riesgo | Prob. | Impacto | Controles implementados | Riesgo residual / pendiente |
|---|--------|-------|---------|-------------------------|-----------------------------|
| R1 | Una empresa ve datos de otra (falla de aislamiento) | Media | Crítico | Todas las lecturas y escrituras pasan por la capa de acceso (`src/server/*`). Un registro ajeno se trata como inexistente (404). La base aplica reglas (triggers y checks) que impiden relaciones cruzadas inválidas. Hay pruebas automáticas de aislamiento por cada módulo. | Revisión externa (pentest) antes de producción real. |
| R2 | Robo de contraseña / acceso indebido | Media | Alto | Contraseñas con bcrypt (costo 12) y mínimo de 12 caracteres. Bloqueo tras 5 intentos en 15 minutos. Sin verificación en dos pasos, por decisión del dueño del producto (diciembre 2026). | Usar contraseñas largas y únicas; reconsiderar la verificación en dos pasos si se maneja información de muchas empresas. |
| R3 | Secuestro de sesión | Baja | Alto | Token aleatorio de 256 bits en cookie `httpOnly`, `SameSite=Lax` y `Secure`. En la base se guarda solo su hash. Expira a las 8 horas. Cambiar o restablecer la contraseña cierra las otras sesiones. | — |
| R4 | Archivo malicioso cargado | Media | Alto | Tipo comprobado por contenido (PDF, JPG, PNG). Límite de 4 MB. Nombre saneado. Descarga como adjunto con `nosniff` y CSP restrictiva. | **Antivirus pendiente.** |
| R5 | Fuga de documentos por enlace público | Baja | Crítico | No hay enlaces públicos: cada descarga pasa por el servidor, que revisa permisos y deja registro. El almacenamiento es privado. | — |
| R6 | Alteración de documentos o decisiones | Baja | Alto | Huella SHA-256 verificada en cada descarga. Las versiones, revisiones, decisiones y la auditoría son de solo inserción: la base lo impide por trigger. | Respaldos fuera de la cuenta principal. |
| R7 | XSS / inyección | Baja | Alto | React escapa el contenido. CSP con nonce por solicitud y `strict-dynamic`. Prisma usa consultas parametrizadas. Zod valida entradas. Celdas de informes protegidas contra fórmulas. | — |
| R8 | CSRF | Baja | Medio | Las Server Actions de Next.js verifican el origen. Cookies `SameSite=Lax`. | — |
| R9 | Secretos expuestos | Baja | Crítico | Los secretos van en variables de entorno, nunca en el repositorio (`.env` ignorado). El secreto TOTP se cifra con AES-256-GCM (`APP_ENCRYPTION_KEY`). La tarea diaria exige `CRON_SECRET`. | Rotación periódica de claves. |
| R10 | Decisión automática errónea de cumplimiento | Media | Alto | La IA y el motor de reglas **nunca aprueban**: un dato faltante da «requiere revisión». Habilitar y homologar son decisiones humanas, con motivo, y caen solas si algo cambia. | Validación profesional de umbrales y referencias genéricas (Entrega 2). |
| R11 | Pérdida de datos | Baja | Crítico | Base administrada con respaldos del proveedor (Supabase). Las migraciones nunca borran datos. | Simulacro local exitoso (docs/REVISION_FINAL.md §4). **Probar una restauración en Supabase** antes de operar con datos reales. |
| R12 | Abuso del enlace de invitación o restablecimiento | Baja | Alto | Token aleatorio guardado solo como hash. Un solo uso. Vence en 7 días (invitación) o 1 hora (restablecimiento). Si la cuenta ya existe, la invitación pide su contraseña. Un administrador no puede restablecer a alguien que también pertenece a otra empresa. | Envío por correo (hoy el administrador copia el enlace). |

## 2. Matriz de permisos

| Acción | Admin. contratista | Encargado documental | Admin. mandante | Evaluador | Lector | Admin. plataforma |
|---|---|---|---|---|---|---|
| Ver trabajadores y documentos propios | ✓ | ✓ | — | — | ✓ | — |
| Ver trabajadores asignados a sus contratos | — | — | ✓ | ✓ | ✓ (mandante) | — |
| Registrar trabajadores, asignar y cargar documentos | ✓ | ✓ | — | — | — | — |
| Datos de la empresa y compartir el libro legal | ✓ | — | — | — | — | — |
| Decidir si un requisito corresponde | ✓ | ✓ | ✓ (sus contratos) | ✓ (sus contratos) | — | — |
| Revisar documentos (aprobar u observar) | — | — | ✓ | ✓ | — | — |
| Habilitar trabajador / homologar empresa | — | — | ✓ | ✓ | — | — |
| Crear contratos | — | — | ✓ | — | — | — |
| Invitar personas, cambiar roles, enlace de contraseña | ✓ (su empresa) | — | ✓ (su empresa) | — | — | ✓ |
| Ver auditoría | ✓ (su empresa) | — | ✓ (su empresa) | — | — | ✓ (todo) |
| Crear empresas y vínculos | — | — | — | — | — | ✓ |

- Esconder botones no es una medida de seguridad: cada permiso se verifica en el servidor.
- Las pruebas automáticas comprueban los permisos.

## 3. Modelo de auditoría

- **Qué se registra**: quién (persona), cuándo, qué acción, sobre qué entidad, en qué organización y desde qué IP (en el ingreso). Cuando corresponde, también el valor anterior y el nuevo (`before`/`after`) y el motivo.
- **Inmutable**: `audit_logs`, `applicability_decisions`, `evidence_reviews` y `habilitation_decisions` no admiten edición ni borrado (trigger en la base). Las correcciones son eventos nuevos.
- **Qué no se registra**: contraseñas, tokens, códigos ni el contenido de documentos.
- **Consulta**: «Administración → Registro de auditoría», limitada a la propia empresa. El administrador de la plataforma ve todo.

## 4. Datos personales y retención (propuesta para validar con un abogado)

Normativa a considerar:
- Ley 19.628 sobre protección de la vida privada.
- Ley 21.719, que la reemplaza: un abogado debe verificar su vigencia, plazos y obligaciones (registro, derechos de los titulares, notificación de brechas, encargado de prevención).

Medidas:
- **Minimización**: del trabajador se guarda RUT, nombre, cargo y tipo de vínculo. Los documentos se piden según los requisitos que corresponden.
- **Finalidad**: la mandante ve solo a los trabajadores asignados a sus contratos y solo para homologar o habilitar.

Retención propuesta:

| Dato | Plazo propuesto |
|---|---|
| Documentos y decisiones de cumplimiento | Mientras dure la relación contractual + 5 años |
| Auditoría | 5 años |
| Sesiones | 8 horas |
| Desafíos de ingreso | 5 minutos |
| Avisos | 1 año |

Todos los plazos deben confirmarse con asesoría legal: la normativa laboral y previsional puede exigir plazos mayores.

**Solicitudes de titulares** (acceso, rectificación, supresión): hoy se atienden manualmente con el administrador de la plataforma. Pendiente: procedimiento formal y herramienta de exportación o anonimización.

## 5. Respaldos

- Se usan los respaldos diarios de Supabase (base) y del almacenamiento.
- **Pendiente obligatorio antes de datos reales**: restaurar un respaldo en un proyecto aparte y verificar que la aplicación funciona con él. Repetirlo cada 6 meses y registrar el resultado.

## 6. Plan de respuesta a incidentes

1. **Detectar**: un aviso de un usuario, una falla de integridad (`EVIDENCE_INTEGRITY_FAILED`), muchos `LOGIN_FAILED` o `MFA_FAILED`, o una alerta del proveedor.
2. **Contener**:
   - Desactivar cuentas comprometidas y cerrar sus sesiones (quitar membresías o desactivar el usuario).
   - Rotar `APP_ENCRYPTION_KEY`, `CRON_SECRET` y las claves de almacenamiento y base si pudieron quedar expuestas.
   - Si es necesario, pausar el despliegue en Vercel.
3. **Evaluar**: con la auditoría, determinar qué datos, de qué empresas y de qué personas se vieron afectados.
4. **Notificar**: a las empresas afectadas y, si corresponde según la ley vigente, a la autoridad y a los titulares, en los plazos legales (confirmar con el abogado).
5. **Corregir y aprender**: arreglar la causa, agregar una prueba automática que la detecte y documentar el incidente.

## 7. Normativa e ISO

- Las referencias legales del catálogo vienen del Excel del cliente y se muestran tal cual.
- Antes de convertir una referencia en regla, un profesional debe verificar en la fuente oficial (bcn.cl, dt.gob.cl, suseso.cl, minsal.cl) y registrar:
  - texto y vigencia;
  - fecha de consulta;
  - responsable de la validación;
  - próxima revisión.
- Pendiente de esa validación:
  - los 4 umbrales (RIOHS, Comité Paritario, Delegado SST, Departamento de Prevención);
  - las 6 referencias genéricas (CI-07, CI-16, CI-19, CI-22, DL-26, DL-27).
- ISO 45001, 9001 y 14001 pueden agregarse como requisitos contractuales de una mandante. Eso **no** equivale a una certificación acreditada. No se reproduce texto de normas ISO.
