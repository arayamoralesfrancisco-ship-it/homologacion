# FASE 1 DE CONSTRUCCIÓN — HOMOLOGA PREVENCIÓN
## Arquitectura visual, sistema de diseño y estructura funcional inicial

**Instrucción para Claude Code**

Actúa como Principal Software Architect, Senior Product Designer y Lead Full-Stack Engineer. Vamos a construir Homologa Prevención desde cero, respetando los documentos de referencia del proyecto y trabajando por etapas.

## 1. Fuentes de verdad

Antes de modificar código:

1. Inspecciona todo el repositorio y determina qué está implementado realmente.
2. Lee los documentos de referencia disponibles en el proyecto, especialmente:
   - `Base de Proyecto.md`
   - `Checklist_legal_ingreso_trabajador_y_documentos_legales.xlsx`
3. Si esos archivos no están en el repositorio, informa que faltan y solicita que se incorporen. No inventes su contenido.
4. Contrasta el alcance de esta fase con la especificación funcional. Si detectas contradicciones o decisiones pendientes, documéntalas en lugar de resolverlas silenciosamente.
5. Presenta un plan breve de los cambios antes de ejecutarlos.

La especificación funcional del proyecto es la fuente principal. Este prompt delimita únicamente la Fase 1; no autoriza desarrollar todo el SaaS.

## 2. Objetivo de esta fase

Dejar una base visual y funcional coherente, navegable y responsive para Homologa Prevención, con:

- Identidad visual y sistema de diseño global.
- Estructura de navegación para escritorio y móvil.
- Diseño de la aplicación autenticada y su estructura de panel.
- Componentes visuales reutilizables.
- Vistas iniciales y estados vacíos bien diseñados.
- Documentación de arquitectura, decisiones y próximos pasos.

El resultado debe ser una base de producto real, no una landing page aislada ni una maqueta desordenada.

## 3. Principios de producto

- Experiencia simple, guiada y mobile-first.
- Lenguaje claro y cercano para usuarios de Chile.
- Evitar que el cliente tenga que conocer decretos o nombres técnicos para describir su necesidad.
- Mostrar acciones concretas y el siguiente paso útil.
- Solicitar solo antecedentes pertinentes.
- No afirmar cumplimiento legal automáticamente.
- La elaboración y validación profesional de documentos requiere revisión humana competente.
- No presentar información ficticia como si fueran datos reales.

## 4. Identidad visual

Usa estos tokens como base:

| Token | Valor |
|---|---|
| Azul marino principal | `#0F2544` |
| Verde esmeralda | `#00B871` |
| Ámbar | `#F59E0B` |
| Rojo coral | `#EF4444` |
| Azul cielo | `#0284C7` |
| Fondo | `#F8FAFC` |
| Superficie | `#FFFFFF` |
| Borde | `#E2E8F0` |

Tipografía: Inter o Plus Jakarta Sans, con jerarquía clara y cifras tabulares cuando corresponda.

Estados visuales:
- Verde: aprobado / habilitado.
- Ámbar: por revisar / próximo a vencer.
- Rojo: rechazado / bloqueado.
- Azul: en evaluación o revisión.
- Gris: pendiente o sin iniciar.

No dependas exclusivamente del color: cada estado debe incluir texto o iconografía accesible. Mantén contraste WCAG AA, foco visible y controles táctiles de al menos 44 × 44 px en móvil.

## 5. Arquitectura de información y navegación

Diseña una estructura que pueda crecer sin mezclar responsabilidades.

### Áreas principales previstas

- Inicio / resumen.
- Mi organización.
- Planteamiento y solicitudes.
- Documentos y expedientes.
- Trabajadores.
- Faenas y servicios.
- Requisitos y cumplimiento.
- Notificaciones.
- Ayuda y perfil.

El menú debe adaptarse al tipo de usuario y permisos. No muestres opciones como si estuvieran disponibles si todavía no están implementadas: identifica claramente las secciones futuras o déjalas fuera de la navegación activa.

### Experiencias por dispositivo

**Escritorio**
- Navegación lateral clara.
- Barra superior con contexto de organización, notificaciones y perfil.
- Área de contenido con jerarquía y espacio suficiente.
- Preparada para tablas, filtros y revisión documental en fases posteriores.

**Móvil**
- Diseño mobile-first real.
- Navegación inferior para las acciones principales.
- Formularios de una columna, botones accesibles y carga de archivos preparada para cámara.
- Evita tablas anchas; usa tarjetas o vistas adaptadas.

## 6. Vistas a diseñar e implementar en esta fase

Implementa solo la estructura visual y la navegación básica de las siguientes vistas:

1. **Acceso:** pantalla de inicio de sesión visualmente terminada. No simules autenticación conectada.
2. **Inicio / resumen:** bienvenida, contexto de organización, espacio para estado general y tarjeta de “siguiente paso”. Si aún no hay datos reales, muestra un estado vacío explícito; no inventes métricas.
3. **Planteamiento de necesidades:** introducción clara al proceso y estructura inicial del flujo guiado. No emitas diagnósticos legales ni determines aplicabilidad en esta fase.
4. **Documentos / expediente:** estado vacío que explique cómo se incorporarán y revisarán documentos.
5. **Organización:** estructura inicial para visualizar datos de la organización, sin inventar datos.
6. **Perfil y preferencias:** estructura visual básica.

Si el repositorio aún no cuenta con autenticación, protege las rutas solo cuando exista una solución real. No implementes un acceso ficticio que dé la impresión de seguridad.

## 7. Componentes reutilizables

Crea componentes consistentes, según la arquitectura existente:

- App shell y navegación lateral.
- Navegación móvil.
- Header de página y breadcrumbs, si aportan claridad.
- Tarjeta de acción prioritaria.
- Indicador de estado / semáforo accesible.
- Tarjeta de resumen.
- Estado vacío.
- Botones, campos y selectores.
- Alertas y mensajes de ayuda.
- Skeletons solo donde exista carga real o prevista.

Utiliza Shadcn/UI y Lucide si ya están instalados o configúralos de forma compatible con el proyecto. Evita duplicar componentes que ya existan.

## 8. Reglas técnicas

- Respeta el stack ya configurado; no reemplaces dependencias sin motivo.
- Next.js App Router y TypeScript estricto.
- Componentes pequeños, reutilizables y con responsabilidades claras.
- Mantén la lógica de dominio separada de la presentación.
- Usa validación tipada cuando corresponda.
- No guardes secretos ni credenciales en el frontend.
- No conectes servicios externos sin configuración real y autorización.
- No crees endpoints, tablas o integraciones ficticias.
- No añadas dependencias innecesarias.
- Mantén accesibilidad, responsive design y rendimiento.
- No uses datos personales reales en ejemplos.
- Si necesitas contenido de demostración para probar el diseño, márcalo inequívocamente como “Datos de demostración”.

## 9. Estructura sugerida

Adapta esta estructura a lo que ya exista; no la fuerces si el repositorio tiene una organización mejor:

```text
src/
  app/
    (auth)/
    (app)/
  components/
    ui/
    layout/
    shared/
  features/
    dashboard/
    organizations/
    requests/
    documents/
    profile/
  lib/
  services/
  types/
  styles/
docs/
  arquitectura.md
  sistema-diseno.md
  navegacion-y-flujos.md
  decisiones-tecnicas.md
  roadmap.md
```

## 10. Entregables

Al finalizar esta fase deben existir:

1. Sistema de diseño documentado y aplicado.
2. Estructura de navegación responsive para escritorio y móvil.
3. App shell consistente.
4. Vistas iniciales indicadas en el apartado 6.
5. Componentes compartidos reutilizables.
6. Estados vacíos y mensajes claros, sin métricas inventadas.
7. Documentación de arquitectura, navegación, decisiones y roadmap.
8. README actualizado con instrucciones reales para ejecutar el proyecto.

## 11. Criterios de aceptación

La fase se considera terminada solo si:

- La aplicación inicia correctamente en local.
- Las vistas implementadas se pueden recorrer sin enlaces rotos.
- El diseño funciona en móvil y escritorio.
- No hay errores de TypeScript ni de lint.
- El build de producción termina correctamente.
- No existen botones que aparenten realizar acciones que no funcionan.
- No se simula autenticación, almacenamiento, IA ni validación documental.
- Los estados vacíos explican qué podrá hacer el usuario y qué falta implementar.
- La documentación refleja lo que realmente quedó construido.

Ejecuta los comandos de validación disponibles en el proyecto. Corrige los errores atribuibles a tus cambios y comunica cualquier bloqueo externo.

## 12. Forma de trabajo y límite de alcance

Trabaja en este orden:

1. Inspección del repositorio y documentos.
2. Informe de situación y plan de cambios.
3. Tokens y sistema de diseño.
4. App shell y navegación responsive.
5. Componentes compartidos.
6. Vistas de esta fase.
7. Documentación.
8. Pruebas y validaciones.
9. Resumen final.

No avances a la implementación de base de datos multi-tenant, autenticación real, permisos/RLS, carga documental funcional, OCR/IA, notificaciones, credenciales QR ni control de acceso. Esos módulos corresponden a fases posteriores y requieren diseño y validación propios.

Al terminar, entrega:
- Resumen de lo implementado.
- Lista de archivos creados o modificados.
- Comandos ejecutados y resultados de lint, TypeScript y build.
- Decisiones pendientes y riesgos detectados.
- Próxima fase recomendada.

**Detente al finalizar esta Fase 1 y espera autorización expresa antes de continuar.**
