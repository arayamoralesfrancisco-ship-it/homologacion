# PROMPT 04 — MÓDULOS Y FLUJOS DE NEGOCIO

Diseña y luego implementa por etapas los siguientes módulos, reutilizando la arquitectura existente.

## 1. Empresas
Registro maestro por RUT, razón social, actividad, contactos, dotación y antecedentes pertinentes.

## 2. Mandantes
Espacio independiente para administrar contratistas, usuarios, contratos, faenas y requisitos propios.

## 3. Contratos y faenas
Relación mandante-contratista, servicio, fechas, ubicación/faena, actividad, dotación y condiciones.

## 4. Trabajadores
Ficha individual con datos mínimos necesarios, empleador, cargo y estado. Evitar pedir datos repetidos.

## 5. Checklist de ingreso
Flujo por trabajador y asignación: requisitos aplicables, documentos, inducciones, capacitaciones, competencias, EPP y respaldos según el Excel y reglas validadas.

## 6. Libro de documentos legales
Gestión de requisitos documentales de empresa, carga, fechas, responsables, evaluación, vencimientos y versiones.

## 7. Gestión documental
Almacenamiento privado, metadatos, versiones, permisos, integridad, descarga autorizada y retención.

## 8. Homologación
Evaluación independiente por empresa, mandante y contrato. Mostrar cumplimiento y observaciones sin mezclar el estado de pago.

## 9. Continuidad
Alertas de vencimiento, reevaluación, cambios normativos, acciones correctivas y renovación.

## 10. IA documental
Extracción y comparación asistida; mostrar fuente, nivel de confianza y campos no detectados. La IA no aprueba ni rechaza autónomamente.

## 11. Alertas
Notificaciones configurables por pendientes, vencimientos, observaciones y cambios de estado.

## 12. Informes
PDF/Excel por organización, mandante, contrato, faena, trabajador y período, aplicando permisos.

## Flujos principales

A. Alta de contratista → perfil → requisitos aplicables → carga → revisión → homologación → continuidad.

B. Invitación de mandante → aceptación/autorización → contrato/faena → requisitos propios → evaluación independiente.

C. Alta de trabajador → ficha → asignación a contrato/faena → requisitos aplicables → evidencias → revisión → estado de habilitación para esa asignación.

D. Documento actualizado → nueva versión → revisión → actualización de evaluaciones afectadas → auditoría.

E. Observación → comunicación clara → corrección → nueva evidencia → reevaluación → cierre.

Para cada flujo define estados, responsables, errores, permisos, notificaciones, auditoría y pruebas.
