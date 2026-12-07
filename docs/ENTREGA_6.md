# Entrega 6 — Inicio, pendientes, vencimientos, avisos e informes

Estado: **implementada y probada en desarrollo**.

## Qué incluye

- **Menú de 6 opciones**: Inicio, Mi empresa, Trabajadores, Mis contratos, Pendientes e Informes.
  - En el celular pasa a dos líneas.
  - El catálogo de requisitos y las preferencias de avisos quedan al pie de la página.
- **Inicio orientado a tareas**: muestra solo lo que hay que hacer, con conteos que llevan directo a cada tarea.
  - Contratista: documentos para corregir, por cargar, por confirmar, vencidos y por vencer.
  - Mandante: documentos por revisar, trabajadores listos para habilitar y habilitaciones que requieren revisión.
  - Sin porcentajes. El avance se muestra como «X de Y asignaciones activas habilitadas», con una explicación de qué se cuenta.
- **Pendientes**: cada tarea con su lista y un enlace directo. Incluye también los documentos vencidos o que vencen en 30 días.
- **Avisos dentro de la aplicación** (🔔 con el número sin leer):
  - Mandante: cuando una contratista carga un documento que debe revisar.
  - Contratista: cuando le aprueban, observan o rechazan un documento, y cuando hay una decisión de habilitación u homologación.
  - Ambas: cuando un documento vence o está por vencer.
  - Cada persona elige qué tipos de aviso recibe. Un mismo aviso no se repite.
- **Tarea diaria de vencimientos** (`/api/cron/vencimientos`). Vercel la ejecuta una vez al día, según `vercel.json`.
  - Protegida con la variable `CRON_SECRET`. Sin ella, no hace nada.
- **Informes en Excel o CSV**, con filtro por contrato:
  - Habilitación de trabajadores.
  - Detalle de requisitos por trabajador.
  - Documentos vencidos o por vencer (90 días).
  - Homologación de empresas.
- **Seguridad de los informes**:
  - Usan los mismos permisos que las pantallas: nadie descarga algo que no podría ver.
  - Cada descarga queda en la auditoría.
  - Protegidos contra fórmulas maliciosas al abrirlos en Excel.

## Pruebas (104 en total, 9 nuevas)

- Los avisos llegan solo a quien corresponde y respetan las preferencias.
- Los vencimientos no repiten avisos y respetan el aislamiento.
- La tarea diaria exige la clave.
- Inicio y pendientes muestran lo propio de cada rol.
- Los informes solo incluyen lo visible y quedan protegidos contra fórmulas.
- Prueba en navegador: inicio en celular y escritorio, menú, descargas Excel y CSV, aislamiento entre mandantes, acceso sin sesión bloqueado.

## Pendiente

- **Avisos por correo**: requiere elegir un proveedor de correo (por ejemplo, Resend) y su clave. Hoy los avisos son solo dentro de la aplicación.
- **Informes en PDF y filtro por período**.
