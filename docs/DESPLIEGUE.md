# Publicación en Vercel + Supabase

Guía paso a paso. Los pasos marcados **(dueño)** requieren tu cuenta. Nunca pegues claves en el chat ni en el repositorio: solo en los paneles de Vercel y Supabase.

## 1. Supabase: base de datos (dueño)

1. Crear un proyecto en supabase.com, región São Paulo (`sa-east-1`), la más cercana a Chile. Guardar la contraseña de la base en un gestor de contraseñas.
2. En **Connect**, copiar dos cadenas:
   - **Transaction pooler** (puerto 6543): será `DATABASE_URL`.
   - **Session pooler** o conexión directa (puerto 5432): será `DIRECT_URL`. Solo se usa para migraciones.

## 2. Supabase: almacenamiento privado (dueño)

1. En **Storage**, crear un bucket llamado, por ejemplo, `documentos`, **privado** (sin acceso público).
2. En **Storage → S3 Connection**:
   - activar la conexión S3;
   - copiar el *endpoint* y la región;
   - crear un par de claves de acceso.

## 3. Vercel (dueño)

1. En vercel.com, **Add New → Project** e importar el repositorio `homologacion` desde GitHub.
2. Antes de publicar, en **Settings → Environment Variables** (entorno *Production*), cargar:

| Variable | Valor |
|---|---|
| `DATABASE_URL` | Cadena del *Transaction pooler* |
| `DIRECT_URL` | Cadena del *Session pooler* o conexión directa |
| `CRON_SECRET` | Clave aleatoria: `openssl rand -hex 32` |
| `PAYMENT_WEBHOOK_SECRET` | Clave aleatoria: `openssl rand -hex 32` |
| `VAPID_PUBLIC_KEY` / `VAPID_PRIVATE_KEY` | Avisos emergentes: `npx web-push generate-vapid-keys` (opcional; sin ellas solo hay campanita) |
| `VAPID_SUBJECT` | `mailto:` de contacto, p. ej. `mailto:soporte@tu-dominio.cl` |
| `SMTP_HOST` / `SMTP_PORT` / `SMTP_USER` / `SMTP_PASS` | Correo de «¿Olvidaste tu contraseña?». Gmail: `smtp.gmail.com`, 465, la cuenta y una contraseña de aplicación. Resend: `smtp.resend.com`, 465, `resend`, la API key. Sin ellas el correo no sale |
| `MAIL_FROM` | Remitente, p. ej. `Homologa Prevención <no-responder@tu-dominio.cl>` (con Gmail, opcional) |
| `APP_URL` | Dirección pública para los enlaces del correo (opcional en Vercel: usa el dominio de producción) |
| `S3_ENDPOINT` | Endpoint de Supabase Storage |
| `S3_REGION` | Región que muestra Supabase |
| `S3_BUCKET` | `documentos` |
| `S3_ACCESS_KEY_ID` | Clave de acceso S3 |
| `S3_SECRET_ACCESS_KEY` | Secreto de acceso S3 |

Sin `S3_ACCESS_KEY_ID`/`S3_SECRET_ACCESS_KEY`, los archivos se guardan dentro de la base de datos (tabla `stored_files`, solo inserción). Sirve para empezar; el plan gratuito de Supabase tiene 500 MB en total. Al acercarse al límite, configurar las claves (Supabase → Storage → S3 Connection → New access key) y migrar los archivos.
| `AI_PROVIDER` | Vacío (desactivada) o `demo` |

**Equipo (prevencionista y abogado):** cada integrante se crea con
`PRO_EMAIL=... PRO_NAME="..." PRO_ROLE=PREVENCIONISTA|ABOGADO PRO_PASSWORD=... npm run team:create`.
Entran con su correo y ven la *Bandeja del equipo* (`/equipo`).

## 4. Preparar la base (automático al publicar)

Vercel ejecuta `npm run vercel-build` en cada publicación:

1. `prisma migrate deploy`: crea o actualiza las tablas. Las migraciones son aditivas.
   - Una de ellas cierra la API de datos de Supabase: activa RLS y quita los permisos a `anon` y `authenticated`. La aplicación entra como dueña de las tablas.
2. `npm run catalog:import`: carga el catálogo del Excel. Si el archivo no cambió, no hace nada.
3. Solo si existe `ADMIN_EMAIL`, `npm run admin:create`: crea el administrador de la plataforma.
   - Para la primera publicación, carga en Vercel `ADMIN_EMAIL`, `ADMIN_NAME` y `ADMIN_PASSWORD` (12 caracteres o más).
   - Después de ingresar la primera vez, **borra `ADMIN_PASSWORD`** de Vercel.

Las variables de base y almacenamiento están solo en *Production*. Las vistas previas fallarán al compilar hasta que tengan una base propia; es intencional, para que nunca usen la base de producción.

> El seed de demostración (`npm run db:seed`) está **bloqueado en producción** a propósito: no se cargan datos ficticios.

## 5. Publicar y comprobar

1. **Deploy** en Vercel.
2. Prueba de humo:
   1. Ingresar con el administrador de la plataforma.
   3. En **Plataforma**, crear una mandante y una contratista, vincularlas, e invitar a sus administradores (copiar el enlace).
   4. Como contratista, registrar un trabajador de prueba, asignarlo y **subir un PDF**. Si falla con «NotImplemented», definir `S3_CONDITIONAL_PUT=0` y volver a publicar.
   5. Como mandante, revisar y aprobar ese documento.
   6. Verificar que `/api/cron/vencimientos` sin clave responde 401. La tarea diaria (10:17 UTC) aparece en **Settings → Cron Jobs**.
3. Dominio propio (opcional): **Settings → Domains**. Vercel emite el certificado TLS.

## 6. Operación

- **Registros**: Vercel → *Logs* (errores de la aplicación); Supabase → *Logs* (base).
- **Respaldos**: Supabase hace respaldos diarios (según el plan contratado). Probar una restauración: ver docs/REVISION_FINAL.md §4.
- **Vuelta atrás**: Vercel → *Deployments* → versión anterior → **Instant Rollback**.
- **Nuevas versiones**:
  1. Cambios en una rama y vista previa automática de Vercel.
  2. Al aprobar, unir a `main`.
  3. Si hay migraciones nuevas, ejecutar `npm run db:migrate` antes o justo después (siempre aditivas).
- **Rotación de claves**: ver el plan de incidentes en docs/SEGURIDAD.md §6.
