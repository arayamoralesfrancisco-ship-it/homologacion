# PROMPT 06 — SEGURIDAD, CUMPLIMIENTO LEGAL, ISO Y AUDITORÍA

Diseña controles técnicos y de gobierno para una plataforma que maneja documentación empresarial y datos personales de trabajadores.

## Seguridad

- Autenticación robusta y gestión segura de sesiones.
- Autorización backend por rol, organización, contrato, faena y finalidad.
- Aislamiento multiempresa.
- Almacenamiento privado y URLs temporales de descarga.
- Validación de tipo, tamaño y contenido de archivos.
- Análisis antimalware cuando esté disponible.
- Cifrado en tránsito y en reposo.
- Gestión de secretos y variables de entorno.
- Protección contra abuso, CSRF/XSS/SQLi y vulnerabilidades OWASP pertinentes.
- Backups y pruebas de restauración.
- Registro de accesos y acciones relevantes.
- Retención, eliminación y atención de solicitudes sobre datos personales.

## Normativa chilena

Considerar, según aplicabilidad y vigencia:
- Código del Trabajo.
- Ley 16.744.
- Ley 20.123.
- DS 44.
- DS 594.
- DS 76.
- Normativa previsional, sanitaria y sectorial pertinente.
- Protocolos MINSAL aplicables.

Verificar texto, vigencia, modificaciones y ámbito en fuentes oficiales antes de convertir referencias en reglas. Registrar fuente, fecha de consulta, versión, responsable de validación y fecha de próxima revisión.

No asumir que todas las normas aplican a toda empresa, actividad o trabajador.

## ISO

Gestionar criterios y referencias según alcance:
- ISO 45001 para SST.
- ISO 9001 para calidad.
- ISO 14001 para gestión ambiental.
- ISO 19011 como directrices de auditoría, no norma certificable de sistema de gestión.
- ISO/IEC 27001 como referencia para seguridad de información de la plataforma.

Verificar ediciones vigentes en fuentes oficiales ISO al implementar. No reproducir contenido protegido de normas sin licencia. Diferenciar evaluación interna, requisito contractual y certificación acreditada.

## Auditoría

Registrar quién, cuándo, qué cambió, valor anterior/nuevo cuando corresponda, motivo, organización y contexto. No sobrescribir decisiones históricas; crear nuevos eventos/versiones.

## IA

Registrar extracción, modelo/servicio, versión, resultado, confianza y revisión humana cuando aplique. No permitir que la IA otorgue aprobación final de cumplimiento.

## Entregables

Matriz de riesgos, controles, permisos, política de retención, modelo de auditoría, pruebas de aislamiento y plan de respuesta a incidentes.
