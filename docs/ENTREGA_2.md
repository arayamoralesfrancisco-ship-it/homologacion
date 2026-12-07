# Entrega 2 — Catálogo de requisitos y motor de aplicabilidad

Estado: **implementada y probada en desarrollo**, según el diseño aprobado (`docs/DISENO_03_CATALOGO.md`).

## Qué incluye

- **Importador del Excel** (`npm run catalog:import`): lee las 3 hojas sin alterar textos y guarda la huella del archivo y el contenido de cada fila.
  - Primera importación: 52 requisitos (23 CI + 29 DL), versión 1 **aprobada**.
  - El mismo archivo otra vez: no hace nada.
  - Un archivo con cambios: crea versiones **borrador** sin tocar las aprobadas.
  - Encabezados cambiados: se detiene sin importar.
- **Catálogo versionado**: requisito estable + versiones. La base impide editar o borrar una versión aprobada.
- **Plantillas v1**: «Checklist de ingreso» (23 ítems) y «Libro de documentos legales» (29 ítems), cada una con su lista de estados original.
- **Motor de aplicabilidad**: responde «aplica», «no aplica» o «requiere revisión», con explicación. Si falta un dato, nunca responde «no aplica».
- **Umbrales legales** (RIOHS, Comité Paritario, Delegado SST, Departamento de Prevención): creados **sin valor y sin confirmar**. Las reglas que los usan quedan en «requiere revisión» hasta que un profesional los confirme con fuente oficial.
- **Requisitos propios de mandante**: un administrador o evaluador de la mandante los crea, limitados a la mandante, a un contrato o a una faena. No tocan el catálogo maestro ni aparecen en otras mandantes.
- **Pantallas**:
  - **Requisitos**: el catálogo completo con texto original, regla, respaldo, referencia, origen (hoja y fila), criterios de uso y fuentes.
  - **Probar las reglas**: un simulador que no guarda nada.

## Pruebas (59 en total, 27 nuevas)

- Se importan todas las filas, hojas, fuentes y notas; el texto es idéntico a la celda original y rastreable a su hoja y fila.
- Reimportar no duplica; los cambios crean borradores; encabezados distintos detienen la importación.
- Las versiones aprobadas no se editan ni se borran; el catálogo maestro no se limita a un contrato.
- Sin datos, nada es «no aplica» (salvo CI-21, que solo se gatilla ante un cambio de tarea).
- Con datos completos, lo que no aplica no se exige.
- Los umbrales quedan en revisión hasta confirmarse, y luego deciden según la dotación.
- Los requisitos de la mandante A no aparecen en contratos de la mandante B, ni fuera de su faena.
- Nadie evalúa con un contrato ajeno, y solo la propia mandante crea sus requisitos.

## Pendiente

- **Confirmar los 4 umbrales** con fuente oficial; tarea para un profesional, no se escriben de memoria.
- **Precisar las 6 referencias genéricas** (CI-07, CI-16, CI-19, CI-22, DL-26, DL-27).
- **Redactar el texto explicativo** para usuarios; va separado del original.
- **Pantalla para aprobar borradores** y **pantalla para crear requisitos de mandante**.
- **Guardar checklists por trabajador**, con «no aplica» manual (motivo, autor, fecha). Llega con la entrega de trabajadores y asignaciones.
