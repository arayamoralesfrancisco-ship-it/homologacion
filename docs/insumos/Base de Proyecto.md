# HOMOLOGA PREVENCIÓN
## Base de Proyecto — Especificación funcional y técnica para Claude Code

**Nombre del proyecto:** Homologa Prevención  
**Producto:** Aplicación web y móvil (experiencia responsive/PWA en primera etapa, preparada para aplicaciones nativas si el negocio lo requiere).  
**País y marco inicial:** Chile.  
**Idioma:** Español de Chile, claro, cercano y sin tecnicismos innecesarios para el cliente.  
**Propósito:** Recibir los antecedentes del cliente, identificar su necesidad documental y encargar a nuestro equipo la elaboración, revisión y validación profesional de documentos laborales, legales y de prevención de riesgos conforme a la normativa chilena aplicable.

---

# 1. Instrucción principal para el equipo de desarrollo

Actúa como un equipo senior multidisciplinario compuesto por:

- Product Manager especializado en plataformas B2B y servicios profesionales.
- UX/UI Lead especializado en aplicaciones intuitivas para público chileno.
- Arquitecto de software y arquitecto cloud.
- Ingenieros senior frontend, backend y mobile.
- Especialista en ciberseguridad, privacidad y control de acceso.
- Ingeniero de datos y trazabilidad/auditoría.
- Especialista en automatización e inteligencia artificial aplicada a documentos.
- Abogado chileno especialista en derecho laboral y cumplimiento normativo.
- Ingeniero en prevención de riesgos / experto en seguridad y salud ocupacional.
- QA Lead y especialista en accesibilidad.

Diseña y construye una solución robusta, escalable, segura y visualmente sobresaliente, pero extremadamente sencilla para el cliente. No confundas una aplicación “maximalista” en capacidades con una interfaz recargada: el producto debe tener funcionalidades completas detrás de una experiencia limpia, guiada y fácil de entender.

Antes de implementar, inspecciona el repositorio, identifica el stack existente, conserva lo que funcione y presenta un plan de trabajo por etapas. No destruyas ni reemplaces funcionalidades existentes sin justificación. Si el repositorio está vacío, propone un stack moderno, mantenible y con buena documentación.

No inventes cumplimiento legal, certificaciones, integraciones, aprobaciones profesionales ni datos de clientes. Todo dato de demostración debe identificarse como ficticio.

# 2. Visión y propuesta de valor

Homologa Prevención es un servicio profesional apoyado por tecnología. No es simplemente un repositorio de plantillas ni un sistema donde el cliente se auto-certifica.

**Promesa de servicio:** el cliente nos entrega información sencilla y veraz; Homologa Prevención analiza su necesidad y nuestro equipo elabora, revisa y valida el documento que corresponda, según los antecedentes y la normativa aplicable en Chile.

**Principios de marca y operación:**
1. Confianza y fidelidad del cliente.
2. Legalidad y rigor profesional.
3. Prevención y protección de la vida y salud.
4. Transparencia sobre alcance, requisitos, costos y estado del servicio.
5. Trazabilidad completa de solicitudes y documentos.
6. Confidencialidad y protección de datos.
7. Proporcionalidad: solicitar solo antecedentes pertinentes.
8. Claridad: lenguaje simple para el público chileno.
9. Revisión humana obligatoria antes de emitir documentos profesionales.
10. Mejora continua y actualización normativa.

**Frase de marca propuesta:** “Tu cumplimiento, nuestro compromiso.”  
**Atributos:** confianza, prevención, trazabilidad y respaldo.

# 3. Clientes y perfiles

La plataforma debe atender tres tipos de organización, con preguntas dinámicas según el caso:

## 3.1 Empresa mandante
Organización que contrata o coordina trabajos y necesita gestionar requisitos, antecedentes y documentación de empresas contratistas y subcontratistas, dentro de sus obligaciones legales y contractuales.

## 3.2 Empresa contratista
Empresa que presta servicios a una mandante y necesita identificar, preparar, actualizar y mantener la documentación que le corresponda, además de responder requisitos legítimos de la mandante.

## 3.3 Empresa subcontratista
Empresa que ejecuta trabajos dentro de una cadena de contratación. El sistema debe recoger quién la contrata, cuál es la mandante, dónde se ejecuta el trabajo y qué obligaciones le corresponden según el caso.

No asumir que todas las obligaciones de una mandante se trasladan automáticamente a contratistas o subcontratistas. La aplicabilidad debe ser analizada profesionalmente.

# 4. Experiencia principal del cliente

El cliente no necesita saber el nombre del decreto ni qué documento técnico debe pedir. Debe poder describir su situación en lenguaje cotidiano.

## Flujo principal

1. El usuario crea una cuenta o recibe una invitación.
2. Selecciona: Mandante / Contratista / Subcontratista.
3. Completa un planteamiento guiado con preguntas simples.
4. Describe qué necesita o qué situación quiere resolver.
5. Adjunta antecedentes disponibles, si los tiene.
6. La plataforma genera un resumen de la solicitud y detecta información faltante.
7. El equipo de Homologa Prevención revisa el caso.
8. Se determina el alcance del servicio y se solicita información adicional cuando corresponda.
9. Se elabora el documento o conjunto de documentos.
10. El prevencionista y/o abogado competente revisa y valida según la naturaleza del documento.
11. Se entrega al cliente en su expediente digital.
12. Se conserva historial, versiones, responsables y evidencias de entrega.

## Pregunta inicial recomendada

“Cuéntanos qué necesitas resolver. Nosotros te ayudamos a identificar los documentos que corresponden.”

Ejemplos:
- “Voy a comenzar trabajos en una obra y me pidieron documentos de prevención.”
- “Necesito preparar la documentación para el ingreso de trabajadores.”
- “Necesito actualizar mi matriz de riesgos.”
- “Soy empresa mandante y necesito ordenar los requisitos para mis contratistas.”
- “No sé qué documentos necesito; quiero que me orienten.”

El formulario debe adaptar preguntas a las respuestas, mostrar progreso, permitir guardar y continuar después, y explicar por qué se solicita cada antecedente.

# 5. Planteamiento y levantamiento de necesidades

Crear un módulo central llamado **“Planteamiento y levantamiento de necesidades documentales”**.

## Datos generales de la organización
- Tipo de cliente: mandante, contratista o subcontratista.
- Razón social y nombre de fantasía, si corresponde.
- RUT de la empresa.
- Actividad económica y descripción de servicios.
- Datos de contacto y representante.
- Región y comuna de operación.
- Cantidad aproximada de trabajadores.
- Centros de trabajo o faenas involucradas.

## Datos del servicio o faena
- Mandante, contratista principal y subcontratista, cuando corresponda.
- Nombre y ubicación de la obra/faena/centro de trabajo.
- Actividad específica que se ejecutará.
- Fecha estimada de inicio y duración.
- Turnos y jornadas, cuando sean relevantes.
- Número de trabajadores propios y de terceros.
- Equipos, herramientas, vehículos y maquinarias relevantes.
- Tareas críticas o de especial riesgo.
- Sustancias o agentes presentes, si corresponde.
- Requisitos documentales recibidos de la mandante.

## Situación documental
Para cada documento o requisito:
- Lo tenemos vigente.
- Lo tenemos, pero requiere revisión.
- Está vencido o desactualizado.
- No lo tenemos.
- No sabemos si aplica.
- Necesitamos que Homologa Prevención nos oriente.

Permitir adjuntar archivos y registrar su fecha, emisor, vigencia declarada y observaciones. No dar por auténtico un documento solo porque fue cargado.

## Resultado del planteamiento
Generar un resumen comprensible que incluya:
- Necesidad expresada por el cliente.
- Datos recibidos.
- Antecedentes pendientes.
- Posibles documentos relacionados.
- Aspectos que requieren evaluación profesional.
- Próximos pasos.
- Estado de la solicitud.

El resultado inicial es un diagnóstico preliminar, no una declaración automática de cumplimiento legal.

# 6. Catálogo y generación documental

Crear un catálogo de documentos administrado por Homologa Prevención. Cada documento debe tener una ficha con:
- Nombre y propósito.
- Tipo de cliente al que puede corresponder.
- Actividades y escenarios en que puede aplicar.
- Antecedentes requeridos para elaborarlo.
- Normas y artículos relacionados.
- Criterios de aplicabilidad y exclusiones.
- Profesional responsable de elaboración.
- Profesional revisor/aprobador.
- Plantilla y versión.
- Fecha de revisión técnica y legal.
- Estado: borrador, en revisión, aprobado para uso, suspendido o retirado.

Ejemplos iniciales (sujetos a aplicabilidad):
- Matriz de Identificación de Peligros y Evaluación de Riesgos (MIPER).
- Programa de Trabajo en Prevención de Riesgos.
- Procedimientos de Trabajo Seguro e instructivos.
- Información de riesgos laborales / registros de información.
- Planes de emergencia y preparación ante emergencias.
- Mapas de riesgos.
- Reglamento Interno de Orden, Higiene y Seguridad y registros asociados.
- Registros de entrega de elementos de protección personal.
- Registros de inducción y capacitación.
- Carpetas o expedientes documentales de ingreso de trabajadores.
- Informes técnicos y diagnósticos documentales.

No crear documentos legales definitivos con datos incompletos. Mostrar campos faltantes y derivar a revisión humana. Los contratos, anexos, reglamentos y otros documentos jurídicos deben contar con revisión de abogado cuando corresponda.

# 7. Base normativa chilena viva

La aplicación debe contar con una biblioteca normativa estructurada, versionada y mantenida por responsables profesionales.

## 7.1 Fuentes oficiales prioritarias
- Biblioteca del Congreso Nacional / LeyChile: https://www.bcn.cl/leychile/
- Diario Oficial: https://www.diariooficial.interior.gob.cl/
- Dirección del Trabajo: https://www.dt.gob.cl/
- Superintendencia de Seguridad Social: https://www.suseso.cl/
- Ministerio de Salud: https://www.minsal.cl/
- Instituto de Salud Pública: https://www.ispch.cl/
- Organismos sectoriales competentes, según actividad.

Las fuentes oficiales son la referencia prioritaria. Guías, preguntas frecuentes y documentos técnicos complementan, pero no reemplazan la norma vigente.

## 7.2 Catálogo normativo inicial a revisar
Este listado es un punto de partida, no una afirmación de que todas las normas apliquen a todos los clientes:
- Ley 16.744, sobre accidentes del trabajo y enfermedades profesionales.
- Ley 20.123, sobre subcontratación y servicios transitorios.
- Código del Trabajo.
- DS 44, gestión preventiva de los riesgos laborales.
- DS 76, gestión de seguridad y salud en obras, faenas o servicios en régimen de subcontratación.
- DS 594, condiciones sanitarias y ambientales básicas en los lugares de trabajo.
- DS 109, evaluación y calificación de accidentes del trabajo y enfermedades profesionales.
- DS 18, certificación de elementos de protección personal, según ámbito aplicable.
- DS 43, almacenamiento de sustancias peligrosas.
- DS 148, manejo de residuos peligrosos.
- DS 57, clasificación, etiquetado y notificación de sustancias químicas y mezclas peligrosas.
- DS 298, transporte de cargas peligrosas por calles y caminos.
- Protocolos de vigilancia del MINSAL y normativa técnica aplicable según exposición.
- Circulares, instrucciones y criterios de SUSESO.
- Normativa sectorial de minería, construcción, electricidad, transporte, industria u otros rubros cuando corresponda.

Verificar número, título, texto consolidado, vigencia, modificaciones y aplicabilidad de cada referencia antes de usarla en producción. No inventar artículos ni citas.

## 7.3 Ficha de cada norma
Guardar:
- Identificador y tipo de norma.
- Número, año, título y organismo emisor.
- URL oficial y fecha de consulta.
- Texto o versión de referencia y huella/hash del archivo consultado, cuando sea técnicamente posible.
- Fecha de publicación y fechas de vigencia.
- Modificaciones, derogaciones y disposiciones transitorias.
- Artículos relevantes.
- Materias y obligaciones relacionadas.
- Sectores, actividades, riesgos y sujetos alcanzados.
- Documentos/plantillas impactados.
- Responsable jurídico/técnico de revisión.
- Estado: detectada, pendiente de análisis, revisada, aprobada o archivada.
- Fecha de próxima revisión.

## 7.4 Proceso de actualización
1. Monitorear fuentes oficiales de forma programada.
2. Registrar novedades y conservar evidencia de la fuente.
3. Comparar el nuevo texto con la versión anterior.
4. Identificar cambios, fechas de entrada en vigor y disposiciones transitorias.
5. Elaborar análisis de impacto sobre obligaciones, formularios y documentos.
6. Enviar a revisión de abogado y/o prevencionista según la materia.
7. Aprobar el cambio antes de activar reglas o plantillas nuevas.
8. Notificar a los clientes afectados cuando corresponda.
9. Mantener las versiones históricas y los documentos emitidos bajo reglas anteriores.

La automatización puede detectar y resumir cambios, pero no debe declarar por sí sola que una norma está jurídicamente interpretada o aprobada.

# 8. Motor de aplicabilidad

Construir un motor de reglas explicables. Para cada requisito debe mostrar:
- Resultado: aplica / no aplica / requiere evaluación.
- Motivo del resultado.
- Norma y artículo de respaldo.
- Hechos del cliente usados para decidir.
- Antecedentes faltantes.
- Fecha y versión de la regla.
- Profesional que confirmó la decisión, cuando corresponda.

Nunca inferir “no aplica” sin fundamento. Nunca exigir indiscriminadamente toda la biblioteca a todos los clientes. Considerar actividad, tamaño, número de trabajadores, tareas, riesgos, agentes, lugar de trabajo, estructura contractual y régimen de subcontratación, según la norma específica.

# 9. Revisión y validación profesional

Estados de flujo:
- Solicitud recibida.
- Información incompleta.
- En evaluación.
- En elaboración.
- En revisión técnica.
- En revisión legal (si corresponde).
- Observado / requiere correcciones.
- Aprobado por profesional.
- Entregado al cliente.
- Requiere actualización.
- Archivado.

Cada aprobación debe registrar identidad del profesional, rol, fecha/hora, versión revisada, resultado, comentarios y evidencia de aprobación.

No usar expresiones como “certificado por Homologa”, “garantiza cumplimiento” o “aprobado por la autoridad” salvo que exista una habilitación y fundamento real. La validación profesional acredita la revisión realizada y su alcance declarado, no garantiza el resultado de una fiscalización.

# 10. Nube, expediente y trazabilidad

Cada cliente tendrá un expediente digital seguro.

Registrar eventos de auditoría:
- Creación de solicitud.
- Inicio y envío de formularios.
- Carga, descarga y reemplazo de archivos.
- Cambios de datos.
- Asignaciones.
- Elaboración y revisión.
- Aprobaciones y rechazos.
- Emisión y entrega.
- Descarga por el cliente.
- Actualizaciones normativas relacionadas.
- Cambios de permisos y accesos.

Cada documento debe conservar:
- Identificador único.
- Cliente y solicitud asociados.
- Tipo y nombre.
- Versión.
- Fecha de creación y emisión.
- Autor y revisor.
- Normativa y versiones utilizadas.
- Estado.
- Historial de cambios.
- Evidencia de entrega.
- Integridad verificable mediante hash, cuando proceda.

Diseñar registros de auditoría resistentes a alteraciones por usuarios ordinarios, con permisos restringidos, retención definida, copias de seguridad y pruebas de restauración. No prometer inmutabilidad absoluta sin una arquitectura que realmente la implemente.

# 11. Seguridad, privacidad y permisos

Implementar:
- Separación lógica de datos por organización (multi-tenant).
- Roles y permisos mínimos necesarios.
- Autenticación segura y recuperación de cuenta.
- MFA para perfiles administrativos y profesionales, idealmente disponible para todos.
- Cifrado en tránsito y en reposo.
- Gestión segura de secretos.
- Registro de accesos y acciones sensibles.
- Políticas de retención, exportación y eliminación.
- Backups cifrados y pruebas de recuperación.
- Protección contra malware en archivos cargados.
- Control de sesiones y dispositivos.
- Procedimiento de incidentes.

Tratar los datos personales y laborales con especial cuidado. Recopilar solo lo necesario. No solicitar datos sensibles, exámenes o antecedentes médicos salvo que exista fundamento, necesidad y controles adecuados. Restringir estrictamente el acceso a información de salud.

Diseñar considerando la Ley 19.628 y la transición a la Ley 21.719, verificando su vigencia y entrada en vigor al momento de implementar. Someter el diseño de privacidad a revisión legal.

# 12. Experiencia de usuario y diseño

La aplicación debe ser:
- Mobile-first y responsive.
- Fácil para personas sin conocimientos legales.
- En español de Chile.
- Accesible y legible.
- Clara en estados y próximos pasos.
- Visualmente profesional, moderna y confiable.

Evitar:
- Pantallas saturadas.
- Formularios largos sin progreso.
- Abreviaturas sin explicación.
- Jerga jurídica innecesaria.
- Botones ambiguos.
- Alertas alarmistas.
- Exigir al cliente que elija artículos o decretos.

Preferir:
- Preguntas cortas y conversacionales.
- Ayudas contextuales y ejemplos.
- Guardado automático o recuperación de borrador.
- Indicador de avance.
- Carga simple desde celular.
- Resumen antes de enviar.
- Estados visibles y notificaciones claras.
- Diseño consistente para web, tablet y celular.

# 13. Paneles y áreas de la plataforma

## Portal del cliente
- Inicio y resumen de solicitudes.
- Crear solicitud.
- Completar planteamiento.
- Subir antecedentes.
- Ver documentos solicitados y entregados.
- Consultar observaciones.
- Descargar documentos y expediente.
- Ver historial y notificaciones.
- Gestionar usuarios de su organización.

## Panel interno Homologa Prevención
- Bandeja de solicitudes.
- Clasificación por cliente y urgencia.
- Revisión de antecedentes.
- Asignación de abogado/prevencionista.
- Catálogo de documentos y plantillas.
- Biblioteca normativa.
- Control de versiones.
- Revisión y aprobación.
- Alertas de actualización.
- Gestión de clientes.
- Reportes de operación y auditoría.

## Panel de profesionales
- Casos asignados.
- Antecedentes del cliente.
- Requisitos aplicables y fundamentos.
- Documentos en elaboración.
- Lista de chequeo de revisión.
- Observaciones y aprobación.
- Historial de intervenciones.

# 14. Notificaciones y seguimiento

Notificar de forma clara:
- Solicitud recibida.
- Antecedentes pendientes.
- Documento en elaboración.
- Documento observado.
- Documento aprobado y disponible.
- Cambio normativo que podría afectar al cliente.
- Documento que requiere revisión por cambio normativo o por vencimiento, cuando exista una fecha válida.

No marcar un documento como vencido si no existe un criterio o fecha de vigencia sustentada.

# 15. Arquitectura técnica y calidad

Proponer una arquitectura mantenible, segura y escalable. Antes de elegir tecnologías, inspeccionar el repositorio y justificar las decisiones.

Requisitos:
- Frontend web responsive.
- Backend con API documentada.
- Base de datos relacional.
- Almacenamiento de objetos para documentos.
- Servicio de autenticación y autorización.
- Cola de trabajos para generación, análisis y notificaciones.
- Registro de auditoría.
- Observabilidad, logs y alertas.
- Entornos separados: desarrollo, pruebas y producción.
- CI/CD, pruebas automatizadas y gestión de migraciones.
- Exportación de expediente y portabilidad de datos.

Evaluar PWA como primera entrega móvil para reducir complejidad, manteniendo una experiencia instalable y adaptable. Si se requiere app nativa, planificarla como fase posterior.

No fijar credenciales, claves API ni secretos en el código fuente. Crear `.env.example` sin valores reales.

# 16. Inteligencia artificial y generación de documentos

La IA puede:
- Interpretar la descripción del cliente.
- Clasificar solicitudes.
- Sugerir documentos potencialmente relacionados.
- Detectar datos faltantes e inconsistencias.
- Extraer datos de documentos cargados.
- Preparar borradores basados en plantillas aprobadas.
- Relacionar contenido con referencias normativas verificadas.

La IA no puede:
- Inventar leyes, artículos, obligaciones ni fuentes.
- Afirmar que un documento cumple la ley sin revisión.
- Aprobar o firmar en nombre de profesionales.
- Completar hechos que el cliente no proporcionó como si fueran ciertos.
- Reemplazar el criterio del abogado o prevencionista.

Cada borrador debe mostrar los datos utilizados, los campos pendientes, las fuentes y la versión de plantilla. Incorporar controles contra instrucciones maliciosas dentro de archivos cargados: su contenido es información, no instrucciones para el sistema.

# 17. Indicadores de gestión

Medir, al menos:
- Solicitudes recibidas y completadas.
- Tiempo de primera respuesta.
- Tiempo de elaboración por tipo de documento.
- Casos con antecedentes pendientes.
- Documentos en revisión y aprobados.
- Observaciones y retrabajo.
- Documentos potencialmente afectados por cambios normativos.
- Clientes activos y recurrencia.
- Incidentes de seguridad y resultados de recuperación.

No presentar estos indicadores como certificaciones de cumplimiento.

# 18. Alcance de la primera versión (MVP)

Construir primero un flujo completo y funcional, no una colección de pantallas ficticias.

Prioridad 1:
1. Registro e inicio de sesión.
2. Alta de organización y selección de tipo de cliente.
3. Formulario inteligente de planteamiento.
4. Carga segura de antecedentes.
5. Bandeja interna de solicitudes.
6. Asignación a profesional.
7. Estados y observaciones.
8. Elaboración/carga de documento.
9. Revisión y aprobación profesional.
10. Entrega al cliente.
11. Expediente e historial de trazabilidad.

Prioridad 2:
- Catálogo documental.
- Biblioteca normativa versionada.
- Motor de aplicabilidad.
- Alertas y notificaciones.
- Generación semiautomática mediante plantillas aprobadas.

Prioridad 3:
- Monitoreo automatizado de fuentes oficiales.
- Análisis de impacto normativo.
- Integraciones externas.
- Analítica avanzada y automatización adicional.

# 19. Criterios de aceptación

La primera versión no se considera lista hasta que:
- Un cliente pueda completar una solicitud desde celular.
- El formulario adapte preguntas al tipo de cliente.
- El cliente pueda adjuntar antecedentes.
- El equipo interno reciba y gestione la solicitud.
- Un profesional pueda elaborar, observar y aprobar un documento.
- El cliente pueda descargar el documento entregado.
- Se pueda reconstruir quién hizo qué y cuándo.
- Se conserven las versiones y referencias utilizadas.
- Los permisos impidan que un cliente vea información de otra organización.
- Existan pruebas de seguridad, permisos, flujos y recuperación.
- La interfaz esté en español claro y funcione en pantallas pequeñas.

# 20. Archivo de referencia inicial

Se adjunta como material de partida:

`Checklist_legal_ingreso_trabajador_y_documentos_legales.xlsx`

Contiene las hojas:
- `Checklist ingreso`
- `Documentos legales`
- `Notas y fuentes`

Usar el Excel como fuente de trabajo inicial, respetando sus nombres, organización y criterios. No asumir que todos sus ítems aplican universalmente. Verificar la normativa vigente y la aplicabilidad antes de convertir cada fila en una regla automática.

El archivo indica referencias revisadas al 01-12-2026; esa fecha es un dato declarado por el propio documento y no sustituye una nueva verificación oficial antes de utilizar sus referencias.

# 21. Forma de trabajo solicitada a Claude Code

Trabaja por etapas y entrega resultados verificables:

**Etapa A — Auditoría y planificación**
- Inspeccionar el proyecto existente.
- Identificar tecnologías, riesgos y funcionalidades.
- Presentar arquitectura y plan de implementación.

**Etapa B — Diseño**
- Definir mapa de navegación.
- Crear sistema visual y componentes.
- Prototipar el flujo móvil y web.

**Etapa C — MVP funcional**
- Implementar autenticación, organizaciones, formulario, solicitudes, panel interno y expediente.
- Integrar almacenamiento seguro y permisos.
- Implementar trazabilidad.

**Etapa D — Documentos y normativa**
- Importar y estructurar el checklist.
- Crear catálogo documental.
- Crear biblioteca normativa y proceso de revisión.
- Implementar plantillas controladas y validación profesional.

**Etapa E — Calidad y lanzamiento**
- Ejecutar pruebas funcionales, de seguridad y accesibilidad.
- Documentar despliegue, backups y recuperación.
- Entregar manual de uso y administración.

En cada etapa:
- Explica qué archivos y módulos se crearán o modificarán.
- Implementa código real, no solo mockups.
- Ejecuta pruebas y corrige errores.
- Mantén documentación actualizada.
- No afirmes que una función está lista si no está implementada y probada.
- Solicita confirmación antes de acciones destructivas, gastos, publicación o cambios irreversibles.

**Resultado final esperado:** una plataforma profesional web y móvil para Homologa Prevención, donde el cliente explica su necesidad y entrega sus antecedentes, mientras nuestro equipo se encarga de identificar, elaborar, revisar, validar y respaldar los documentos que correspondan conforme a la legislación chilena aplicable.
