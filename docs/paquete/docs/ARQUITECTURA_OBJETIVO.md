# Arquitectura objetivo

## Producto

Sistema SaaS de Gestión de Cumplimiento, Homologación y Habilitación de Empresas Contratistas y Trabajadores en Chile.

## Principio rector

**Máxima simplicidad para el usuario; máxima capacidad de gestión en el sistema.**

La plataforma tendrá dos niveles de cumplimiento distintos e interconectados:

1. Cumplimiento y homologación de la empresa contratista.
2. Cumplimiento y habilitación individual del trabajador para una asignación, contrato o faena.

Un resultado favorable de la empresa no habilita automáticamente a sus trabajadores. La habilitación de un trabajador en una faena no se debe extrapolar automáticamente a otra.

## Actores y espacios

- Administrador de plataforma.
- Administrador de empresa mandante.
- Prevencionista/evaluador de mandante.
- Administrador de empresa contratista.
- Encargado documental de contratista.
- Trabajador, si se habilita un portal individual.

Los permisos deben depender del rol, organización, relación contractual, faena y finalidad legítima del acceso.

## Módulos de negocio

1. Inicio y panel de tareas.
2. Empresas y organizaciones.
3. Mandantes.
4. Contratos y servicios.
5. Faenas y centros de trabajo.
6. Trabajadores.
7. Asignaciones de trabajadores.
8. Checklist de ingreso.
9. Libro de documentos legales de empresa.
10. Catálogo de requisitos y motor de aplicabilidad.
11. Gestión de documentos y evidencias.
12. Evaluación y homologación.
13. Observaciones y acciones correctivas.
14. Continuidad, vencimientos y seguimiento.
15. IA de apoyo documental.
16. Alertas y notificaciones.
17. Informes y exportaciones.
18. Planes, pagos y suscripciones.
19. Administración, seguridad y auditoría.

## Menú sencillo para usuarios

- Inicio
- Mi empresa
- Trabajadores
- Mis contratos
- Pendientes
- Informes

Las opciones avanzadas quedan en administración y solo se muestran a perfiles autorizados. El menú puede variar por rol, pero debe conservar una estructura reconocible.

## Motor central

El catálogo de requisitos debe distinguir:

- Obligación legal.
- Exigencia contractual de mandante.
- Requisito interno.
- Criterio o referencia ISO.

Cada requisito tiene versión, fuente, vigencia, regla de aplicabilidad, evidencia esperada y criterio de revisión. La aplicabilidad se determina considerando actividad, dotación, riesgos, cargo, tareas, contrato, faena y normativa vigente.

Un “No aplica” debe guardar justificación, responsable, fecha y trazabilidad.

## Separaciones conceptuales obligatorias

- Organización no es contrato.
- Contrato no es faena.
- Trabajador no es asignación de trabajador.
- Requisito no es evidencia.
- Evidencia no es evaluación.
- Evaluación no es decisión.
- Estado de homologación no es estado de pago.
- Certificación ISO no es evaluación interna de requisitos ISO.

## Multi-mandante

Una contratista tiene un perfil maestro y puede relacionarse con múltiples mandantes, contratos y faenas. Cada relación tiene requisitos, evaluaciones y estados independientes. La reutilización de evidencia requiere autorización, control de acceso y validación de vigencia. No se reutiliza automáticamente la aprobación emitida por otra mandante.

## UX

La complejidad normativa y documental se resuelve en el backend. La interfaz muestra al usuario qué debe hacer, por qué se solicita, cómo resolverlo y cuál es el siguiente paso. Formularios cortos, progreso guardado, lenguaje simple y diseño mobile-first.
