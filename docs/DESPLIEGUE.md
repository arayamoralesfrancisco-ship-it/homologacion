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
| `APP_ENCRYPTION_KEY` | Clave aleatoria: `openssl rand -base64 32` |
| `CRON_SECRET` | Clave aleatoria: `openssl rand -hex 32` |
| `PAYMENT_WEBHOOK_SECRET` | Clave aleatoria: `openssl rand -hex 32` |
| `REQUIRE_ADMIN_MFA` | `1` |
| `S3_ENDPOINT` | Endpoint de Supabase Storage |
| `S3_REGION` | Región que muestra Supabase |
| `S3_BUCKET` | `documentos` |
| `S3_ACCESS_KEY_ID` | Clave de acceso S3 |
| `S3_SECRET_ACCESS_KEY` | Secreto de acceso S3 |
| `AI_PROVIDER` | Vacío (desactivada) o `demo` |

**Importante**: `APP_ENCRYPTION_KEY` no debe cambiar después. Si se pierde, los administradores deben volver a configurar la verificación en dos pasos.

## 4. Preparar la base (con tu aprobación explícita)

Estos comandos se ejecutan una sola vez desde un equipo con las variables de producción cargadas:
- en un archivo `.env` local que no se sube al repositorio; o
- con `vercel env pull`.

1. Crear las tablas. Es aditivo y no borra nada:

   ```bash
   npm run db:migrate
   ```

2. Importar el catálogo desde el Excel del cliente:

   ```bash
   npm run catalog:import
   ```

3. Crear el administrador de la plataforma (la contraseña debe tener 12 caracteres o más y no se muestra):

   ```bash
   ADMIN_EMAIL=tu@correo.cl ADMIN_NAME="Tu Nombre" ADMIN_PASSWORD='...' npm run admin:create
   ```

> El seed de demostración (`npm run db:seed`) está **bloqueado en producción** a propósito: no se cargan datos ficticios.

## 5. Publicar y comprobar

1. **Deploy** en Vercel.
2. Prueba de humo:
   1. Ingresar con el administrador de la plataforma.
   2. Activar la verificación en dos pasos, que se pedirá sola.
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
