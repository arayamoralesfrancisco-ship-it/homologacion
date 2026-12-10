# Sistema de diseño — Homologa Prevención

**Frase de marca:** "Tu cumplimiento, nuestro compromiso."
**Atributos:** confianza, prevención, trazabilidad y respaldo.

## Tokens

Definidos en `src/app/globals.css` (`@theme`), disponibles como clases de Tailwind (`bg-marino`, `text-esmeralda`, `border-borde`, …).

| Token | Valor | Uso |
|---|---|---|
| `marino` | `#0F2544` | Color principal: texto de títulos, botón principal, navegación |
| `marino-700` | `#1A3A66` | Hover del botón principal |
| `esmeralda` | `#00B871` | Acento de marca **sobre fondo marino** (logo, CTA de "Siguiente paso", ícono activo) |
| `ambar` | `#F59E0B` | Reservado para íconos y bordes de "por revisar" |
| `coral` | `#EF4444` | Reservado para íconos y bordes de "rechazado / bloqueado" |
| `cielo` | `#0284C7` | Anillo de foco del teclado |
| `fondo` | `#F8FAFC` | Fondo de la aplicación |
| `superficie` | `#FFFFFF` | Tarjetas y formularios |
| `borde` | `#E2E8F0` | Bordes |

`slate-900` se redefine como `marino`: las ~50 pantallas existentes usaban `slate-900` como color principal y así adoptan la marca sin reescribirse.

### Contraste medido (WCAG 2.1)

| Combinación | Contraste | Resultado |
|---|---|---|
| marino sobre blanco | 15,35 | Texto AA/AAA |
| esmeralda sobre marino | 5,92 | Texto AA |
| esmeralda sobre blanco | 2,59 | **No apto para texto.** Sobre blanco se usa `emerald-700` (5,48) |
| ámbar sobre blanco | 2,15 | **No apto para texto** |
| coral con texto blanco | 3,76 | **No apto para texto pequeño.** Las insignias usan `red-700` (6,47) |
| cielo sobre blanco | 4,10 | Válido para elementos no textuales (foco, ≥ 3:1) |

Por eso los estados usan **fondo claro + texto oscuro del mismo matiz + ícono** (componente `StatusPill`), no el color puro.

## Estados (semáforo accesible)

`src/components/ui/status-pill.tsx`. Nunca depende solo del color: siempre lleva ícono y texto.

| Tono | Significado | Ícono |
|---|---|---|
| `ok` (verde) | Aprobado / habilitado | círculo con check |
| `warn` (ámbar) | Por revisar / próximo a vencer | triángulo de advertencia |
| `danger` (rojo) | Rechazado / bloqueado / vencido | círculo con X |
| `info` (azul) | En evaluación o revisión | reloj |
| `neutral` (gris) | Pendiente o sin iniciar | círculo vacío |

Los estados de documentos (`ItemStatusBadge`) y de habilitación (`HabilitationBadge`) ya usan esta escala.

## Tipografía

Inter (vía `next/font`, sin llamadas del navegador a Google). Jerarquía: título de página `text-2xl font-semibold`, sección `text-lg font-semibold`, cuerpo `text-base`, ayuda `text-sm`/`text-xs`. Cifras con la clase `tabular` (cifras tabulares).

## Componentes (`src/components/ui/`)

| Componente | Archivo | Para qué |
|---|---|---|
| `Logo` | `logo.tsx` | Marca, normal o sobre fondo marino |
| `buttonClass.primary / secondary / ghost` | `button.ts` | Clases para `<button>` y `<Link>`; altura mínima 44 px |
| `StatusPill`, `toneStyle` | `status-pill.tsx` | Semáforo accesible |
| `Alert` | `alert.tsx` | Mensajes de ayuda o aviso, tono informativo por defecto |
| `PageHeader` | `page-header.tsx` | Título, descripción y acciones de cada vista |
| `Card`, `SummaryCard`, `NextStepCard`, `EmptyState`, `SoonTag` | `cards.tsx` | Tarjetas, cifra resumen, acción prioritaria, estado vacío, etiqueta "Próximamente" |
| `AuthShell` | `auth-shell.tsx` | Pantallas de acceso (ingreso y verificación) |

Componentes previos que se mantienen y ahora usan los tokens: `Field`, `TextInput`, `Select` (`fields.tsx`, altura 44 px), `ActionForm` (`action-form.tsx`), `ItemStatusBadge`, `HabilitationBadge` (`status.tsx`).

## Reglas

1. Una cifra solo se muestra si viene de datos reales. Si no hay datos, `EmptyState` explica qué podrá hacer la persona.
2. Una sección no construida se muestra con `SoonTag` y sin botones que aparenten funcionar.
3. Foco visible en todo elemento interactivo (anillo `cielo`).
4. Controles táctiles de al menos 44 × 44 px (`min-h-11`, `size-11`).
5. En móvil: una columna, tarjetas en vez de tablas anchas, navegación inferior.
6. Lenguaje simple, sin siglas sin explicar ni tono alarmista.
