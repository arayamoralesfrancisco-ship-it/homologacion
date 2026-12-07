# Entrega 7 — Administración y seguridad

Estado: **implementada y probada en desarrollo**.

## Qué incluye

- **Administración de la empresa** (pie de página → «Administración», solo administradores):
  - Ver personas, su rol, su último ingreso y si usan verificación en dos pasos.
  - Invitar con nombre, correo y rol. Se genera un enlace de un solo uso que vence en 7 días. El administrador lo copia y lo envía.
  - Si el correo ya tiene cuenta, la persona debe confirmar su contraseña para aceptar.
  - Cambiar rol y quitar personas. La empresa nunca queda sin administrador y nadie se quita a sí mismo.
  - Crear un enlace para definir una contraseña nueva (1 hora, un solo uso, cierra las sesiones abiertas).
  - Solo se puede crear para personas que pertenecen únicamente a empresas que ese administrador gestiona.
- **Administración de la plataforma** (`plataforma@demo.cl`): crear empresas (con RUT validado), vincular mandantes con contratistas, y suspender o terminar vínculos.
- **Mi cuenta**:
  - Cambiar contraseña: mínimo 12 caracteres, no comunes, sin el correo. Al cambiarla se cierran las otras sesiones.
  - **Verificación en dos pasos** con una aplicación del celular (código QR) y 8 códigos de recuperación de un solo uso.
  - El secreto se guarda cifrado.
  - Un código no se puede reutilizar.
  - Tras 5 códigos incorrectos hay que volver a escribir la contraseña.
  - Los administradores ven un aviso para activarla. Con `REQUIRE_ADMIN_MFA=1` es obligatoria para ellos.
- **Registro de auditoría** visible para administradores, en lenguaje simple, solo de su empresa. No se puede modificar.
- **Protección del navegador**: política de seguridad de contenido (CSP) con una clave distinta en cada visita, HSTS, bloqueo de inserción en otros sitios y nosniff.
- **Documento de seguridad** (`docs/SEGURIDAD.md`): matriz de riesgos, matriz de permisos, modelo de auditoría, datos personales y retención, respaldos y plan de incidentes.

## Variables nuevas (ver `.env.example`)

- `APP_ENCRYPTION_KEY` (obligatoria en producción).
- `CRON_SECRET`.
- `REQUIRE_ADMIN_MFA`.

## Pruebas (120 en total, 16 nuevas)

- Códigos TOTP según los vectores oficiales del estándar.
- Cifrado y rechazo de datos alterados.
- Reglas de contraseña.
- Ingreso en dos pasos, con bloqueo y códigos de recuperación de un uso.
- Invitaciones: permisos, roles válidos, un solo uso, cuenta existente.
- Siempre queda un administrador.
- Restablecimiento limitado entre empresas.
- Plataforma y auditoría aisladas.
- Prueba en navegador:
  - invitar → crear cuenta desde el celular → activar verificación → ingresar con código;
  - enlace no reutilizable;
  - la mandante no entra a «Plataforma»;
  - sin errores de la política de seguridad.

## Pendiente

- **Correo**: enviar invitaciones, enlaces y avisos por email. Hoy el administrador copia el enlace.
- **Antivirus** de archivos.
- **Solicitudes de titulares de datos** (exportar o anonimizar) y validación legal de los plazos de retención.
- **Prueba de restauración de respaldos** y una revisión externa de seguridad antes de usar datos reales.
