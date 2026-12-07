# Diseño 03: catálogo de requisitos y motor de aplicabilidad

Fecha: 2026-12-07 · Estado: **pendiente de aprobación**. No hay código de este diseño todavía.

## 1. Verificación del archivo

| Dato | Valor |
|---|---|
| Archivo | `docs/insumos/Checklist_legal_ingreso_trabajador_y_documentos_legales.xlsx` (original, sin modificar) |
| Huella SHA-256 | `b4db6d89de911a7fb7b4a82047ab0455664b48356a2c4d12bb7cdbe2a20b10b6` |
| Hojas | 3: «Checklist ingreso» (A1:I26), «Documentos legales» (A1:H32), «Notas y fuentes» (A1:C9) |
| Fórmulas | Ninguna |
| Listas desplegables | «Checklist ingreso» G4:G26: Pendiente / Cumple / No cumple / No aplica. «Documentos legales» D4:D32: Pendiente / Vigente / Por actualizar / No aplica |
| Filas de datos | **23** requisitos de ingreso + **29** documentos de empresa = **52** |
| Notas y fuentes | 3 criterios de uso, 4 fuentes oficiales con enlace, 1 fecha de vigencia («consultadas al 01-12-2026») |

## 2. Hallazgos del inventario (no se corrige nada automáticamente)

1. **En «Documentos legales» la base legal está en la columna «Observaciones / ubicación»** (H) y termina en « | ». Se importará como *referencia legal*, conservando además el texto original exacto.
2. **«¿Aplica?» no es sí/no**: es un criterio en texto («Cuando corresponda», «Según tareas…»). Se guarda tal cual como *criterio original* y se traduce a una regla aparte.
3. **Columnas de trabajo vacías**: Responsable, Fecha revisión, Observaciones (CI) y Fecha emisión, Última actualización, Responsable (DL) están vacías, y «Estado» dice «Pendiente» en todas las filas. Son campos del **llenado** de un checklist, no del catálogo: no se importan como datos de requisito.
4. **Las dos hojas usan estados distintos** (Cumple/No cumple vs. Vigente/Por actualizar). Se conservan ambos vocabularios, uno por plantilla.
5. **Requisitos relacionados entre hojas, no duplicados.** Por ejemplo CI-01 (contrato al trabajador) ↔ DL-21 (contratos de la empresa); CI-02 ↔ DL-22; CI-05 ↔ DL-23; CI-08 ↔ DL-16; CI-09/10 ↔ DL-12; CI-11 ↔ DL-05; CI-12 ↔ DL-09; CI-13/14 ↔ DL-10/11; CI-15 ↔ DL-14; CI-18 ↔ DL-13; CI-19/22 ↔ DL-26; CI-20 ↔ DL-02/03. Uno es la obligación por trabajador y el otro el registro de la empresa. Se vinculan entre sí; **no se elimina ninguno**.
6. **Referencias genéricas**: CI-07 («Normativa previsional aplicable»), CI-16, CI-19, CI-22, DL-26, DL-27 citan normativa «específica» o «aplicable» sin precisar. Quedan marcadas para que un profesional complete la referencia.
7. **CI-18 mezcla obligación legal y reglas del mandante** («DS 44; reglas contractuales del centro»): tipo *legal + contractual*, y cada mandante podrá agregar sus reglas propias.
8. **Criticidad**: el Excel no la define. Queda vacía hasta que una fuente autorizada la indique.

## 3. Mapeo de columnas

| Campo del catálogo | «Checklist ingreso» | «Documentos legales» |
|---|---|---|
| Código interno estable | `CI-` + N° (CI-01…CI-23) | `DL-` + N° (DL-01…DL-29) |
| Nombre / texto original | C «Requisito / verificación» | B «Documento / registro» |
| Categoría | B «Área» | «Documentos legales y preventivos» |
| Evidencia esperada | D «Respaldo esperado» | (no existe; se deja vacía) |
| Referencia legal | E «Base legal / referencia» | H «Observaciones / ubicación» (sin el « \| » final) |
| Criterio de aplicabilidad original | (no existe) | C «¿Aplica?» |
| Nivel | Trabajador o Asignación (ver tabla) | Empresa |
| Tipo | Legal (CI-18: legal + contractual) | Legal |
| Origen | hoja + fila + celda | hoja + fila + celda |
| Fuente / vigencia | «Notas y fuentes»: consultadas al 01-12-2026 | ídem |
| Texto explicativo para el usuario | **separado** del original; se redacta después y lo revisa un profesional | ídem |

## 4. Modelo de datos propuesto

- **requirement_sources**: fuentes oficiales (las 4 de «Notas y fuentes»), con enlace y fecha de consulta.
- **requirements**: el requisito estable (código, nivel, tipos, categoría, origen hoja/fila). Si `owner_organization_id` está vacío, es del catálogo maestro; si no, es un requisito propio de una mandante, limitado a sus contratos o faenas.
- **requirement_versions**: lo que puede cambiar con el tiempo: texto original, texto explicativo, evidencia, referencia legal, criterio original, vigencia desde/hasta y estado (borrador / aprobada). Una versión aprobada no se edita: se crea otra.
- **requirement_rules**: la regla de aplicabilidad de cada versión, con su explicación en palabras simples.
- **requirement_links**: las relaciones entre CI y DL del punto 2.5.
- **checklist_templates** + **template_versions** + **template_items**: «Checklist de ingreso v1» (23 ítems) y «Libro de documentos legales v1» (29 ítems), apuntando a versiones de requisitos sin copiar el catálogo.
- **import_runs**: cada importación guarda la huella del archivo, la fecha, quién la hizo y el texto original de cada fila, para que todo sea rastreable.

## 5. Motor de aplicabilidad

Cada regla responde **«aplica»**, **«no aplica»** o **«requiere revisión»**, y siempre explica por qué. Usa datos que el sistema pregunta en formularios cortos:

- **Perfil de la empresa**: dotación, rubro, si entrega EPP, si usa sustancias químicas, agentes de riesgo (ruido, sílice, UV…), exposiciones. El régimen de subcontratación el sistema ya lo conoce por los vínculos.
- **Perfil de la asignación del trabajador**: tipo de vínculo, tareas críticas (altura, izaje, espacio confinado…), si opera equipos o vehículos, si usa EPP, si la tarea exige aptitud especial.

Reglas clave:

- **Si falta un dato, el resultado es «requiere revisión», nunca «no aplica».**
- **Los umbrales legales por dotación** (RIOHS, Comité Paritario, Delegado SST, Departamento de Prevención) **no se escriben de memoria**. Quedan como parámetros con su fuente y fecha, y mientras un profesional no los confirme el resultado es «requiere revisión».
- Un «no aplica» marcado a mano exige motivo, autor, fecha y, cuando corresponda, respaldo. Queda en la auditoría.
- Los requisitos propios de una mandante solo aparecen en sus contratos o faenas, nunca en los de otra.

## 6. Inventario completo y reglas propuestas

### Hoja «Checklist ingreso» → 23 requisitos del trabajador

| Código | Fila | Área | Requisito (texto original) | Base legal (original) | Nivel | Regla propuesta |
|---|---|---|---|---|---|---|
| CI-01 | 4 | Laboral | Contrato de trabajo suscrito por ambas partes y copia entregada al trabajador | Código del Trabajo, arts. 9 y 10 | Trabajador | Aplica si el vínculo es contrato de trabajo; otro vínculo → revisión |
| CI-02 | 5 | Laboral | Registrar el contrato en el Registro Electrónico Laboral de la DT dentro de 15 días hábiles | Código del Trabajo, art. 9 bis; DT – Registro de contrato | Trabajador | Igual que CI-01 |
| CI-03 | 6 | Laboral | Verificar identificación y antecedentes necesarios para formalizar la contratación | Código del Trabajo, art. 10 | Trabajador | Igual que CI-01 |
| CI-04 | 7 | Laboral | Informar jornada, distribución horaria, sistema de turnos y lugar de prestación de servicios | Código del Trabajo, art. 10 | Trabajador | Igual que CI-01 |
| CI-05 | 8 | Laboral | Incorporar al trabajador al sistema de control de asistencia | Código del Trabajo, art. 33 | Trabajador | Igual que CI-01 |
| CI-06 | 9 | Laboral | Informar remuneración, forma y periodicidad de pago | Código del Trabajo, arts. 10 y 54 | Trabajador | Igual que CI-01 |
| CI-07 | 10 | Laboral | Gestionar afiliación/previsión y cotizaciones según corresponda | Normativa previsional aplicable | Trabajador | Igual que CI-01 |
| CI-08 | 11 | Seguridad y salud | Verificar adhesión de la empresa a organismo administrador de Ley 16.744 | Ley 16.744 | Trabajador (verifica empresa) | Aplica siempre |
| CI-09 | 12 | Seguridad y salud | Entregar información de riesgos laborales antes de iniciar las tareas (IRL/DAS) | DS 44, art. 15 | Trabajador | Aplica siempre, antes de iniciar tareas |
| CI-10 | 13 | Seguridad y salud | Informar riesgos del puesto, medidas preventivas, métodos correctos y emergencias | DS 44, arts. 7, 8 y 15 | Trabajador | Aplica siempre |
| CI-11 | 14 | Seguridad y salud | Informar y dejar disponible la matriz de identificación de peligros y evaluación de riesgos aplicable | DS 44, art. 7 | Trabajador | Aplica siempre |
| CI-12 | 15 | Seguridad y salud | Informar procedimientos de trabajo seguro aplicables a las tareas | DS 44, art. 15 | Trabajador | Aplica siempre |
| CI-13 | 16 | Seguridad y salud | Entregar EPP adecuado al riesgo, sin costo, y registrar entrega | DS 44, art. 13; Ley 16.744, art. 68 | Trabajador | Aplica si la tarea requiere EPP; sin dato → revisión |
| CI-14 | 17 | Seguridad y salud | Verificar que EPP cuente con certificación/registro exigible y definir reposición | DS 44, art. 13 | Trabajador | Igual que CI-13 |
| CI-15 | 18 | Seguridad y salud | Capacitar en riesgos y medidas preventivas conforme al programa; curso de al menos 8 horas con periodicidad máxima de 2 años | DS 44, art. 16 | Trabajador | Aplica siempre |
| CI-16 | 19 | Seguridad y salud | Verificar aptitud y requisitos especiales solo cuando la tarea y normativa lo exijan; resguardar confidencialidad y no discriminación | DS 44 y normativa específica aplicable | Asignación | Aplica solo si la tarea exige aptitud especial; sin dato → revisión (nunca automático) |
| CI-17 | 20 | Seguridad y salud | Informar procedimiento de accidentes, incidentes, primeros auxilios y derivación al organismo administrador | Ley 16.744; DS 44 | Trabajador | Aplica siempre |
| CI-18 | 21 | Obra / faena | Realizar inducción de ingreso a obra, control de acceso y reglas del mandante | DS 44; reglas contractuales del centro | Asignación | Aplica a toda asignación a faena; + reglas propias de la mandante |
| CI-19 | 22 | Obra / faena | Verificar competencias, licencias y autorizaciones para equipos/vehículos cuando la función lo requiera | Ley 18.290 y normativa específica, según equipo | Asignación | Aplica si opera equipos o vehículos; sin dato → revisión |
| CI-20 | 23 | Obra / faena | Entregar reglamento interno aplicable y dejar constancia de recepción | Código del Trabajo, arts. 153 y 156; Ley 16.744, art. 67 | Trabajador | Aplica si el RIOHS de la empresa es exigible (DL-02) |
| CI-21 | 24 | Obra / faena | Informar riesgos y medidas específicas por cambio de tarea, proceso, tecnología o sustancia | DS 44, art. 15 | Asignación | No se pide al ingreso: se activa ante cambio de tarea, proceso, tecnología o sustancia |
| CI-22 | 25 | Obra / faena | Verificar capacitación y autorización para trabajo en altura, izaje, espacios confinados u otras tareas críticas, si aplica | Normativa específica y estándares aplicables | Asignación | Aplica si hay tareas críticas (altura, izaje, espacio confinado u otras); sin dato → revisión |
| CI-23 | 26 | Gestión documental | Mantener respaldo trazable de inducciones, entrega de EPP y capacitaciones | DS 44, art. 4 y deber de registro | Trabajador | Aplica siempre |

### Hoja «Documentos legales» → 29 documentos de empresa

| Código | Fila | Documento (texto original) | ¿Aplica? (criterio original) | Referencia (de «Observaciones / ubicación») | Regla propuesta |
|---|---|---|---|---|---|
| DL-01 | 4 | Constitución / inicio de actividades y antecedentes de la entidad empleadora | Según estructura de la empresa | Antecedente societario / SII | Aplica siempre |
| DL-02 | 5 | Reglamento Interno de Orden, Higiene y Seguridad (RIOHS) | Obligatorio según Código del Trabajo y Ley 16.744; verificar exigibilidad y contenido según dotación | Código del Trabajo arts. 153 y ss.; Ley 16.744 art. 67 | Umbral por dotación, a confirmar con fuente oficial → revisión mientras no se confirme |
| DL-03 | 6 | Comprobante de entrega/difusión del RIOHS a trabajadores | Cuando corresponda | Código del Trabajo art. 156 | Aplica si DL-02 aplica |
| DL-04 | 7 | Política de Seguridad y Salud en el Trabajo | Instrumento de gestión preventiva | DS 44 | Aplica siempre |
| DL-05 | 8 | Matriz de Identificación de Peligros y Evaluación de Riesgos (MIPER) | Obligatoria; disponible en lugares de trabajo y comunicada | DS 44 art. 7 | Aplica siempre |
| DL-06 | 9 | Programa de Trabajo en Prevención de Riesgos | Según MIPER y gestión preventiva | DS 44 art. 8 | Aplica siempre |
| DL-07 | 10 | Plan de gestión/reducción de riesgos de emergencias, catástrofes o desastres | Según características y riesgos del lugar de trabajo | DS 44 | Según riesgos del lugar → revisión |
| DL-08 | 11 | Mapa(s) de riesgos del lugar de trabajo | Según exigencias y aplicabilidad del DS 44 | DS 44 | Según DS 44 → revisión |
| DL-09 | 12 | Procedimientos de trabajo seguro e instructivos críticos | Según tareas y riesgos identificados | DS 44 arts. 7 y 15 | Aplica si hay tareas con procedimiento |
| DL-10 | 13 | Procedimiento de selección, uso, mantención y reposición de EPP | Cuando se requiera EPP | DS 44 art. 13 | Aplica si se entrega EPP |
| DL-11 | 14 | Registros de entrega de EPP y respaldo de certificación | Cuando se entregue EPP | DS 44 art. 13 | Aplica si se entrega EPP |
| DL-12 | 15 | Registros de información de riesgos (IRL/DAS) por trabajador | Previo al inicio de labores y cuando cambien riesgos/tareas | DS 44 art. 15 | Aplica si tiene trabajadores |
| DL-13 | 16 | Registros de inducción de empresa, obra y puesto de trabajo | Según ingreso y cambios de puesto/obra | DS 44 | Aplica si tiene trabajadores |
| DL-14 | 17 | Registros de capacitación preventiva (incluida capacitación de 8 horas) | Según programa; periodicidad máxima de 2 años para capacitación DS 44 | DS 44 art. 16 | Aplica si tiene trabajadores |
| DL-15 | 18 | Registro de accidentes, incidentes, investigación y medidas correctivas | Cuando ocurran eventos; mantener trazabilidad | Ley 16.744; DS 44 | Aplica siempre (se completa al ocurrir eventos) |
| DL-16 | 19 | Documentación de organismo administrador Ley 16.744 | Mantener identificación y antecedentes de adhesión | Ley 16.744 | Aplica siempre |
| DL-17 | 20 | Registros de vigilancia ambiental y de salud ocupacional | Cuando existan exposiciones y protocolos aplicables | DS 44 y protocolos MINSAL | Aplica si hay exposiciones declaradas |
| DL-18 | 21 | Actas y antecedentes del Comité Paritario de Higiene y Seguridad | Cuando corresponda por dotación y condiciones legales | Ley 16.744; DS 44 | Umbral por dotación, a confirmar → revisión |
| DL-19 | 22 | Antecedentes del Delegado de Seguridad y Salud en el Trabajo | Cuando corresponda según DS 44 | DS 44 | Según DS 44, a confirmar → revisión |
| DL-20 | 23 | Departamento de Prevención de Riesgos y antecedentes del experto | Cuando corresponda según dotación/riesgo | Ley 16.744; DS 44 | Umbral por dotación/riesgo, a confirmar → revisión |
| DL-21 | 24 | Contratos de trabajo y anexos | Por cada trabajador | Código del Trabajo arts. 9 y 10 | Aplica si tiene trabajadores dependientes |
| DL-22 | 25 | Comprobantes de registro de contratos en Mi DT | Por cada contrato, dentro de 15 días hábiles | Código del Trabajo art. 9 bis | Igual que DL-21 |
| DL-23 | 26 | Registros de asistencia y jornada | Según sistema de control aplicable | Código del Trabajo art. 33 | Igual que DL-21 |
| DL-24 | 27 | Liquidaciones de remuneraciones y comprobantes de pago | Por cada período de pago | Código del Trabajo | Igual que DL-21 |
| DL-25 | 28 | Comprobantes de cotizaciones previsionales y de seguridad social | Por cada período de pago | Normativa previsional | Igual que DL-21 |
| DL-26 | 29 | Antecedentes de licencias, autorizaciones y competencias especiales | Cuando el cargo/actividad lo requiera | Normativa sectorial aplicable | Aplica si algún cargo lo requiere |
| DL-27 | 30 | Protocolos MINSAL aplicables y programa de implementación | Según agentes de riesgo presentes (ruido, TMERT, UV, sílice, etc.) | Normativa MINSAL/SUSESO vigente | Aplica si hay agentes de riesgo declarados |
| DL-28 | 31 | Coordinación de actividades preventivas con empresas contratistas/subcontratistas | Cuando exista régimen de subcontratación | Ley 16.744 art. 66 bis; DS 76 | Aplica si hay régimen de subcontratación (el sistema lo sabe por los vínculos) |
| DL-29 | 32 | Registros de entrega de información de sustancias peligrosas y HDS | Cuando se utilicen sustancias o productos químicos | DS 594; DS 57 y normativa aplicable | Aplica si usa sustancias químicas |

## 7. Pruebas que se agregarán

- Se importan exactamente 23 + 29 filas, más 4 fuentes y 3 criterios, y cada una apunta a su hoja y fila.
- El texto importado es idéntico al del Excel, carácter por carácter.
- Reimportar el mismo archivo no duplica nada. Un archivo distinto crea versiones nuevas sin borrar las anteriores.
- Si falta un dato, el resultado es «requiere revisión», nunca «no aplica».
- Un requisito no aplicable no se exige.
- Un requisito propio de la mandante A no aparece en contratos de la mandante B.
- Cada checklist generado guarda la versión de plantilla y de reglas que se usó.

## 8. Necesita aprobación

- [ ] Mapeo de columnas (punto 3) y tratamiento de los hallazgos (punto 2).
- [ ] Niveles y reglas propuestas del inventario (punto 6).
- [ ] Que los umbrales por dotación queden en «requiere revisión» hasta confirmarlos con fuente oficial.
