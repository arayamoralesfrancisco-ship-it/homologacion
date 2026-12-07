# Entrega 5 — Revisión, observaciones, habilitación y homologación

Estado: **implementada y probada en desarrollo**.

## Qué incluye

- **Revisión de documentos por la mandante** (administrador o evaluador).
  - Resultados posibles: «Aprobar», «Pedir corrección (con observaciones)» o «Rechazar».
  - Pedir corrección o rechazar exige explicar qué corregir.
  - Cada mandante revisa por su cuenta. Una mandante no ve las revisiones de otra.
  - Revisa los documentos de trabajadores asignados a **sus** contratos. El libro de la empresa solo lo revisa si la contratista se lo compartió.
- **Corrección (flujo de observación)**:
  - La contratista ve en «Pendientes» qué corregir y el comentario de la mandante.
  - Carga una versión nueva, que vuelve a «En revisión».
  - El historial conserva la versión anterior y su observación.
- **Bandeja «Pendientes»**:
  - La mandante ve los documentos por revisar, los más antiguos primero.
  - La contratista ve los documentos para corregir.
- **Habilitación del trabajador**, por asignación (contrato y faena).
  - Solo se habilita con todo lo que corresponde aprobado y vigente.
  - Decide la mandante del contrato, con un motivo. No se traslada a otras asignaciones.
- **Homologación de la empresa**, por cada mandante.
  - Se evalúa con el libro de documentos legales.
  - Exige que la contratista lo haya compartido.
  - Se ve en «Mi empresa» → estado junto a cada empresa vinculada.
- **Si algo cambia después** (un documento vence, se reemplaza o recibe observaciones), una habilitación u homologación pasa sola a «Requiere revisión». No queda como válida.
- **Independiente del pago**: estos estados dependen solo de los requisitos.
- **Historial inmutable**: la base de datos impide editar o borrar revisiones y decisiones.
  - Exige un motivo en cada decisión.
  - Exige que quien decide sea la mandante que corresponde.
  - Todo queda en la auditoría.
- **Estados con texto e ícono**, no solo con color: ✓ Aprobado, ! Con observaciones, ✕ Rechazado, … En revisión, ○ Falta, ? Por confirmar.

## Pruebas (95 en total, 14 nuevas)

- Cálculo de estados.
- Permisos de revisión: otra mandante y la contratista no pueden revisar.
- Corrección con versión nueva.
- Inmutabilidad del historial.
- Revisiones independientes del libro por mandante.
- Bandeja aislada por mandante.
- No se habilita con pendientes.
- La habilitación cae a «Requiere revisión» cuando un documento vence.
- La habilitación es por asignación.
- La base rechaza una decisión de otra mandante.
- La homologación exige libro compartido.
- Prueba en navegador: observar → corregir desde el celular → aprobar → la bandeja se vacía. Otra mandante no ve nada.

## Pendiente

- Avisos por correo o en la aplicación al observar o aprobar (Entrega 6).
- Permitir que la contratista responda una observación con un comentario, sin cargar documento.
