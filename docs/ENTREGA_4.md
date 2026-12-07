# Entrega 4 — Documentos privados (evidencias)

Estado: **implementada y probada en desarrollo**.

## Qué incluye

- **Carga de documentos por requisito**, desde el checklist de cada trabajador y desde el libro de la empresa.
  - Se aceptan PDF, JPG y PNG de hasta 4 MB. El tipo se comprueba por el contenido del archivo, no por su nombre: un archivo disfrazado se rechaza.
  - Desde el celular se puede tomar una foto.
  - Se guarda la fecha de emisión y la fecha de vencimiento (opcionales).
- **Versiones**: cargar de nuevo deja la anterior como «reemplazada»; nunca se sobrescribe.
  - La base impide borrar una versión o cambiar su contenido.
  - Cada archivo guarda su huella (SHA-256) y se verifica al descargarlo.
- **Retiro por error**: el documento se marca como «retirado», con el motivo y la persona que lo retiró. No se borra.
- **Descarga privada**: ningún archivo tiene enlace público. Cada descarga pasa por el servidor, que revisa permisos y deja registro.
- **Quién ve qué**:
  - La contratista ve los documentos de sus trabajadores y de su empresa.
  - La mandante ve los documentos de los trabajadores asignados a **sus** contratos.
  - Otra mandante no los ve: recibe «no encontrado».
  - El libro de la empresa es privado. Solo se comparte con una mandante si el administrador de la contratista lo activa en «Mi empresa». Se puede desactivar.
- **Auditoría**: queda registro de cada carga, retiro, descarga y cambio en lo que se comparte.

## Dónde se guardan los archivos

- **En desarrollo**: en la carpeta `.storage/`, que no se sube a GitHub.
- **En Vercel**: en un almacenamiento privado compatible con S3, por ejemplo Supabase Storage. Se configura con `S3_ENDPOINT`, `S3_BUCKET`, `S3_REGION`, `S3_ACCESS_KEY_ID` y `S3_SECRET_ACCESS_KEY`.
  - Si esas variables faltan, la aplicación se niega a guardar archivos en Vercel.

## Pruebas (81 en total, 15 nuevas)

- Se rechazan archivos falsos, vacíos o demasiado grandes.
- Las versiones se conservan, y la base impide borrarlas o modificarlas.
- Descargan el dueño y la mandante del contrato. No descargan otra mandante, otra contratista ni una persona sin sesión.
- El libro solo se ve si la contratista lo comparte, y deja de verse al desactivarlo.
- Solo el administrador de la contratista cambia lo que se comparte.
- Prueba en navegador: carga, descarga y bloqueo verificados de punta a punta.

## Pendiente

- **Archivos de más de 4 MB**: se subirían directo al almacenamiento con enlace temporal. Es un límite de Vercel.
- **Revisión antivirus** de los archivos cargados.
- **Reutilizar un documento** entre asignaciones del mismo trabajador.
