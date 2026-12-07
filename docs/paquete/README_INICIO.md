# Paquete de trabajo — Plataforma SaaS de cumplimiento y homologación

Este paquete reúne la arquitectura funcional, el rediseño UX/UI minimalista y los prompts ordenados para trabajar sobre el **proyecto existente** con Claude Code.

## Antes de comenzar

1. Haz una copia de seguridad del repositorio y confirma que los cambios actuales estén respaldados en Git.
2. Copia esta carpeta dentro del repositorio o deja el ZIP extraído junto al proyecto.
3. Copia el archivo original `Checklist_legal_ingreso_trabajador_y_documentos_legales.xlsx` a una carpeta del proyecto, por ejemplo `docs/insumos/`.
4. Instala o habilita el Skill que utilizarás en Claude Code. Sigue las instrucciones propias de ese Skill; este paquete no presupone su nombre ni su contenido.
5. Abre Claude Code en la raíz del repositorio.
6. Ejecuta los prompts en el orden indicado. No ejecutes todos de una sola vez.

## Orden de ejecución

- `prompts/00_PROMPT_MAESTRO_ORQUESTADOR.md`: establece el objetivo, límites y forma de trabajo.
- `prompts/01_DIAGNOSTICO_PROYECTO_Y_ARQUITECTURA.md`: inspección del proyecto y propuesta de arquitectura. No programa todavía.
- `prompts/02_MODELO_DATOS_Y_MULTI_MANDANTE.md`: modelo de datos, permisos y aislamiento.
- `prompts/03_CHECKLIST_EXCEL_Y_MOTOR_APLICABILIDAD.md`: incorpora el Excel como catálogo estructurado, sin inventar ni omitir filas.
- `prompts/04_MODULOS_Y_FLUJOS_DE_NEGOCIO.md`: define módulos y procesos de punta a punta.
- `prompts/05_UX_UI_MINIMALISTA.md`: simplifica toda la experiencia por rol.
- `prompts/06_SEGURIDAD_LEGAL_ISO_Y_AUDITORIA.md`: controles de seguridad, trazabilidad y cumplimiento.
- `prompts/07_PAGOS_Y_SUSCRIPCIONES.md`: modelo comercial y pagos en Chile.
- `prompts/08_PLAN_IMPLEMENTACION_PRUEBAS_Y_DESPLIEGUE.md`: implementación incremental y validación.
- `prompts/09_REVISION_FINAL_Y_CRITERIOS_ACEPTACION.md`: revisión integral antes de liberar.

## Reglas importantes

- Primero analizar; después proponer; solo programar con autorización explícita.
- No crear un proyecto nuevo ni reemplazar el stack sin justificarlo.
- No borrar datos, reiniciar bases de datos, ejecutar migraciones destructivas ni alterar producción.
- No asumir que los requisitos del Excel aplican a todas las empresas o trabajadores.
- El Excel original debe estar disponible para que Claude Code pueda leer sus filas y hojas. La descripción de este paquete no sustituye al archivo.
- Mantener separados: requisito, aplicabilidad, evidencia, evaluación, decisión y estado comercial/pago.
- La IA asiste; no sustituye al profesional competente ni aprueba por sí sola.
- Las referencias legales deben verificarse en fuentes oficiales y registrar fecha de consulta.
- No presentar la plataforma como certificadora ISO ni como autoridad fiscalizadora.

## Uso del Skill

Pide a Claude Code que lea y aplique el Skill instalado que corresponda al desarrollo de software, arquitectura o revisión del repositorio. No inventes instrucciones ni rutas del Skill. Si el Skill entra en conflicto con las reglas de seguridad de este paquete, detente y solicita aclaración.

## Resultado esperado

Una plataforma SaaS multiempresa para gestionar cumplimiento, homologación de empresas contratistas y habilitación de trabajadores, con una interfaz minimalista y sencilla para usuarios no técnicos.
