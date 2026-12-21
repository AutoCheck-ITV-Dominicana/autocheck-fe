# AutoCheck Design System

Los [tokens semánticos de Tailwind](../src/app/globals.css) y el [catálogo de componentes](../src/components/ui/) son la referencia implementada. El [inventario Stitch](skills/stitch-mcp-workflow.md) documenta las variantes, los valores observados y las decisiones de normalización. La [guía de UI](skills/ui-design-system.md) fija los requisitos de accesibilidad y reutilización.

## Shell y proporciones objetivo · IH-01 / RS-01 / RS-02

| Área | Especificación de remediación |
| --- | --- |
| Marco del portal | Marco de ancho completo en el portal. Bajo `lg`, gutters `px-4 sm:px-6`. Desde `lg`, cabecera y aviso llegan a ambos bordes, el lateral empieza en el borde izquierdo y el espacio entre el lateral y el carril coincide con el margen derecho de 24 px. El contenido se centra dentro de su carril con `max-w-7xl`. Usar `min-w-0` en el carril y reducir densidad antes de provocar desbordamiento. |
| Sidebar | Desde `lg` (1024 px), rejilla `lg:grid-cols-[17.5rem_minmax(0,1fr)]` con `gap-6`. Carril de 280 px, navegación sticky bajo la cabecera con scroll propio si excede la altura. Por debajo de `lg`, navegación de una columna con menú desplegable accesible, sin reservar ancho. Conservar el enlace activo, foco y orden de tabulación. |
| Formularios | Auth `mx-auto w-full max-w-md`; revisión/pago `max-w-3xl` y formularios técnicos `max-w-3xl` dentro del carril. Columnas adicionales desde `md` solo si conservan un ancho legible. Si Inspector requiere resumen lateral, usar `xl`; en menor ancho ubicarlo debajo. |
| Cards | Alto intrínseco, `p-4 sm:p-6`, `gap-4` y radio semántico de panel. Tarjetas comparables: `items-stretch` en la rejilla y acciones alineadas al pie, sin altura o relación de aspecto fija para texto. |
| Stepper | Marcadores de 32–36 px, conectores de 2 px y etiquetas de hasta dos líneas en escritorio. Repartir columnas iguales desde `sm` si caben. Para flujos largos en móvil, usar disposición vertical con conectores verticales. Conservar `aria-current="step"` y etiquetas de estado. |
| Campos y text boxes | Input/select `w-full min-h-12 px-3`; textarea con alto inicial de tres líneas, crecimiento vertical y ancho completo. Ayuda y error bajo el campo, sin alto fijo. En Inspector, usar superficies accionables de al menos 44 × 44 px, incluidos iconos, selectores y acciones secundarias. |
| Badges y tablas | Badge con alto intrínseco, `px-2 py-1` y estado textual. Alinear columna y celda de la misma manera; usar `p-3` en tablas y scroll horizontal local cuando hagan falta todas las columnas. La paginación y sus controles quedan visibles fuera del scroll. |

Verificar a 390, 768, 1024 y 1440 px, con texto largo, zoom al 200 %, teclado y emulación táctil. Estos valores son criterios de diseño del repositorio derivados de la auditoría. Registrar el resultado por pantalla en la [memoria de Stitch](memories/ui-stitch-drift-audit.md).
