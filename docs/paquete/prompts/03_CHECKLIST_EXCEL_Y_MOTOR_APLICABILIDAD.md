# PROMPT 03 — IMPORTACIÓN DEL CHECKLIST Y MOTOR DE APLICABILIDAD

Incorpora el archivo `Checklist_legal_ingreso_trabajador_y_documentos_legales.xlsx` como fuente estructurada del sistema.

## Paso 1: verificar el archivo

Busca el archivo en el repositorio. Registra nombre, ubicación, hojas, columnas, filas y fórmulas relevantes. No modifiques el original.

Si no está disponible o no se puede leer, detente y solicita el archivo. No reconstruyas su contenido desde descripciones resumidas.

## Paso 2: inventario fiel

- Leer todas las hojas, incluidas notas y fuentes.
- Inventariar cada fila y requisito.
- Conservar identificadores, textos, descripciones, respaldos, notas y referencias.
- Detectar duplicados sin eliminarlos automáticamente.
- Identificar celdas vacías, fórmulas, validaciones y posibles inconsistencias.
- Crear un informe de importación con trazabilidad a hoja y fila original.

No asumir que el número de filas o requisitos descrito en conversaciones anteriores sustituye el conteo real del archivo.

## Paso 3: transformar a catálogo

Cada requisito debe poder almacenar:
- Código interno estable.
- Nombre y descripción original.
- Categoría.
- Nivel: empresa, trabajador, contrato, faena o asignación.
- Tipo: legal, contractual, interno o referencia ISO.
- Fuente y referencia.
- Evidencia esperada.
- Regla de aplicabilidad.
- Vigencia y versión.
- Criticidad, si está definida por una fuente autorizada.
- Instrucciones simples para el usuario.
- Hoja y fila de origen.

Mantén texto original y texto explicativo separados. No alterar el sentido legal.

## Paso 4: motor de aplicabilidad

Evaluar según corresponda:
- Actividad económica.
- Dotación.
- Riesgos y tareas.
- Cargo y competencias.
- Tipo de contrato.
- Faena y centro de trabajo.
- Condiciones operacionales.
- Normativa vigente.
- Requisitos particulares de mandante.

La regla debe producir “aplica”, “no aplica” o “requiere revisión”, con explicación. No conviertas condiciones inciertas en una decisión automática.

Un “No aplica” exige motivo, autor, fecha y evidencia/justificación cuando corresponda.

## Paso 5: plantillas y asignación

- Crear plantillas versionadas para checklist de ingreso y documentos de empresa.
- Permitir requisitos adicionales por mandante, contrato y faena.
- No duplicar el catálogo maestro.
- Mantener trazabilidad de cada checklist generado a la versión de plantilla y reglas utilizadas.

## Paso 6: validación

Generar pruebas que demuestren:
- Que todas las filas relevantes del Excel fueron importadas.
- Que no se omitieron hojas ni notas.
- Que las referencias de origen son rastreables.
- Que los requisitos no aplicables no se exigen indebidamente.
- Que los requisitos particulares de una mandante no se aplican globalmente.

Antes de implementar, presentar inventario, mapeo de columnas y reglas propuestas para aprobación.
