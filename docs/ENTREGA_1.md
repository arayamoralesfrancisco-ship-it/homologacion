# Entrega 1 — Fundaciones, organizaciones, acceso y aislamiento

Estado: **implementada y probada en desarrollo**. No hay nada publicado en producción.

## Qué incluye

- Proyecto Next.js 16 + TypeScript + PostgreSQL (Prisma 7).
- Inicio de sesión con correo y contraseña, sesión de 8 horas, cierre de sesión.
- Pantallas: **Inicio**, **Mi empresa**, **Mis contratos** y detalle de contrato.
- Modelo de datos: organizaciones (mandante/contratista), usuarios, membresías con rol,
  vínculos mandante–contratista, faenas, contratos y su relación con faenas, auditoría.
- Capa de acceso única (`src/server/access.ts`) que filtra todo por organización.
- 32 pruebas automáticas y revisión automática en GitHub (lint, tipos, pruebas, build).

## Cambio respecto de la propuesta

La propuesta indicaba usar el inicio de sesión de Supabase. Se implementó un inicio de
sesión propio sobre PostgreSQL (contraseñas con bcrypt, token aleatorio en cookie
`httpOnly`, solo el hash del token en la base). Motivo: funciona igual en desarrollo, en
pruebas automáticas y con cualquier proveedor de PostgreSQL, sin atarse a Supabase.
Supabase puede seguir usándose como base de datos y almacenamiento. MFA queda pendiente
para una entrega posterior (prioridad: administradores).

## Diccionario de datos (resumen)

| Tabla | Qué guarda | Claves y reglas |
|---|---|---|
| `organizations` | Empresas mandantes y contratistas | `rut` único; `kind` = MANDANTE o CONTRATISTA |
| `users` | Personas que ingresan | `email` único (minúsculas); `password_hash` bcrypt; `active` |
| `memberships` | Rol de una persona en UNA organización | único (usuario, organización); roles: Administrador, Evaluador, Encargado documental, Solo lectura |
| `sessions` | Sesiones abiertas | solo `token_hash` (SHA-256); vence a las 8 h |
| `contractor_relationships` | Vínculo mandante–contratista | único (mandante, contratista); no puede ser la misma empresa |
| `sites` | Faenas / centros de trabajo | pertenecen a una mandante |
| `contracts` | Contratos o servicios | código único por mandante; sus dos empresas deben calzar con el vínculo (regla en la base) |
| `contract_sites` | Faenas de cada contrato | la faena debe ser de la mandante del contrato (regla en la base) |
| `audit_logs` | Ingresos, salidas, intentos fallidos, creación de contratos | solo se agregan registros: la base impide editarlos o borrarlos |

## Matriz de acceso (entrega 1)

| Quién | Contratos | Faenas | Empresas vinculadas | Crear contrato |
|---|---|---|---|---|
| Mandante (cualquier rol) | Los suyos | Las suyas | Sus contratistas (datos básicos) | Solo Administrador, con contratistas vinculadas y faenas propias |
| Contratista (cualquier rol) | Los suyos, con todas sus mandantes | Solo las de sus contratos | Sus mandantes (datos básicos) | No |
| Persona sin empresa | Nada | Nada | Nada | No |

Un registro ajeno se responde como "no encontrado" (no se confirma que exista).

## Pruebas negativas de acceso cruzado (automáticas)

- La mandante B no ve ni abre (por URL) el contrato entre la mandante A y la contratista X.
- La contratista Y no ve contratos, faenas ni existencia de la contratista X.
- La mandante B no sabe que la contratista Y existe.
- Un evaluador no crea contratos; una mandante no crea contratos a nombre de otra; no se
  asocian faenas ajenas; una contratista no crea contratos.
- La base rechaza contratos con empresas que no calzan con su vínculo y faenas de otra mandante.

## Seguridad de acceso

- Mensaje único ante correo inexistente o clave incorrecta; mismo tiempo de respuesta.
- Bloqueo de 15 minutos tras 5 intentos fallidos por correo.
- Desactivar un usuario corta sus sesiones abiertas.
- Cabeceras de seguridad (sin iframes, sin adivinación de tipos, sin cámara/micrófono).
- Las páginas no consultan la base directamente: siempre pasan por la capa de acceso.

## Pendiente para próximas entregas

- Row-Level Security de PostgreSQL como segunda barrera (prompt 02).
- MFA para administradores; recuperación de contraseña; invitar usuarios.
- Catálogo de requisitos desde el Excel (prompt 03), trabajadores y asignaciones.
- Conectar Supabase (pruebas y producción) y Vercel.

## Cómo correrlo en un computador

Requisitos: Node.js 22+ y PostgreSQL 16.

```bash
cp .env.example .env   # y completar DATABASE_URL
npm install
npm run db:migrate
npm run db:seed        # datos de demostración (se niega a correr en producción)
npm run dev
```

Pruebas: crear una base `homolog_test` y ejecutar `npm test` (usa `TEST_DATABASE_URL`).
