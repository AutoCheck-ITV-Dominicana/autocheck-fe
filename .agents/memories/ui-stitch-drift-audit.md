---
id: ui-stitch-drift-audit
observed: "2026-12-03"
frontend_base: "09539b611843e33bc5b1fe5d356f85d7e6cb3d86"
stitch_project: "11913831292782401288"
evidence: "Stitch MCP get_project/list_screens/get_screen/download_file (HTML) + lectura estática de src"
---

# Deriva Stitch ↔ frontend

Los IDs son recursos del [inventario Stitch](../skills/stitch-mcp-workflow.md#inventario), que vincula cada pantalla con su HTML. Esta revisión comparó estructura y clases. La posición y el desbordamiento reales en cada viewport se verificarán con [QA visual](../tasks/99-qa-pa-e2e-matrix.md#evidencia-visual). Los criterios de tamaño objetivo están en [DESIGN](../DESIGN.md#shell-y-proporciones-objetivo--ih-01--rs-01--rs-02).

| Área | Stitch observado | Evidencia frontend y brecha | Objetivo / Owner |
| --- | --- | --- | --- |
| Shell / centrado | Ciudadano `e431bb3b0b464651b56f9e04e7dac8de`: carril reservado de 280 px. Pago `42f39b7b153d4e439a1d2f5aea3a4703`: contenido `max-w-3xl`. | [AppShell](../../src/components/ui/layout.tsx) centra el marco completo, pero deja hijos de ancho limitado al inicio del carril. [PaymentStatus](../../src/features/payments/status.tsx) es `max-w-xl` sin margen automático. [Auth layout](../../src/app/(auth)/layout.tsx) centra un split 2/5–3/5 de `max-w-5xl`. | Centrar paneles estrechos dentro del carril, respetar gutters y probar ancho móvil / C, adopción A. |
| Sidebar | Historial de citas `3896f5b48d104d86a10853401c452ceb` y confirmación `a8b1249ea74d4fbdb2ce36b7bacda76e`: lateral de 280 px. Admin nacional `dd1dba05e503435da645d879513badd2`: lateral `w-72`. | [PortalNavigation](../../src/components/ui/layout.tsx) usa 240 px y sticky `top-4` en `lg`; antes presenta links envueltos. [guards](../../src/features/identity/guards.tsx) provee enlaces por permisos; [layout ciudadano](../../src/app/(dashboard)/ciudadano/layout.tsx) añade otro enlace al historial ya presente en la navegación. | Un carril de 280 px bajo cabecera, menú compacto bajo `lg` y una entrada canónica al historial / C con B. |
| Alta y login | `654f5d06e389466d8ef3f703fd68efc2` identidad, `2824e329f9d34843bbc4bdbc8d5961db` datos y `094ba93dac514dc7b469519b53846ef3` confirmación. Login `ab424e8a921d4732b7f50dd8a41661e2` tiene un formulario. | [IdentityForm](../../src/features/identity/identity-form.tsx) separa Datos personales y Datos de acceso, con validación por sección y edición de ambos pasos. El alta distingue cuenta activa y confirmación de correo. Login ya maneja 429 y [sesión expirada](../../src/app/(auth)/sesion-expirada/page.tsx), con error de bloqueo en línea. | Login con estados credenciales/acceso, bloqueo y expiración. El registro captura cédula en Datos personales. Login usa correo y contraseña. |
| IU-01 · reserva y sandbox | Fecha/hora `3f1eb7ee825143188b7bc54ba37fe0e9`, confirmación `a8b1249ea74d4fbdb2ce36b7bacda76e`, pago `42f39b7b153d4e439a1d2f5aea3a4703` y éxito `4e7a8f18818840eb8f4012ea8e47a39d`. | [BookingForm](../../src/features/appointments/booking-form.tsx) agrupa vehículo, centro, fecha y horario, con revisión local. [PaymentStatus](../../src/features/payments/status.tsx) ya tiene temporizador/polling; [Realtime](../../src/features/availability/realtime.ts) ya se suscribe. La separación visual de pasos y encuadre del checkout difieren. | Pasos vehículo/centro → fecha/rampa → revisión → pago → resultado. Conservar borrador, conflictos, retención y resultado autoritativo con sandbox académico / A. |
| IU-01 · historial y PDF | Composición de listas en `3896f5b48d104d86a10853401c452ceb`; sin referencia dedicada para QR público en el inventario. | [Historial](../../src/features/history/screens.tsx) ya consulta páginas y cursor, con filtros y enlaces; [certificado](../../src/features/certificates/detail.tsx) y [descarga](../../src/components/ui/pdf-download-button.tsx) ya existen. La navegación entre historial, detalle y certificado y los estados de página requieren prueba conjunta. | Mantener lista paginada y camino claro a detalle, reinspección y PDF. Validar estados vacío/error, cursor y pendiente/emitido / B. |
| IU-02 · inspector | Validación `6bc976ded81948d4b9e6180e2ea785ff`, formulario con navegación de categorías y resumen `93d0019fe55045eaa9d20eaa729e9e95`, decisión `1aae16fe858a442681ce25f93d97d6ba`. | [Editor](../../src/features/inspections/editor.tsx) ya usa selectores V1, cantidad y acciones táctiles. Sus conteos visibles provienen de la inspección guardada. Existe guardia de cierre y resumen final sin formulario. | Agrupar matriz por categoría, previsualizar L/Md/G y M de forma consultiva en edición válida. Verificar mínimos táctiles, bloqueo de cambios sin guardar y lectura final / B. |
| IU-03 · admin | Nacional `dd1dba05e503435da645d879513badd2`, lista `a05fcb04e79f4aa689e646997c4983fc`, centro `51034cd73cc0419a8244870dbda4fa74`: cabeceras, rejillas de métricas y tablas. | [Dashboard](../../src/features/dashboards/dashboard.tsx) muestra filtros, métricas, alertas y checkpoint. [Centros](../../src/features/admin/centers.tsx) y [auditoría](../../src/features/audit/audit-log.tsx) usan flujos disponibles. Diferencias: jerarquía de filtros/acciones y densidad responsive frente a las vistas Stitch. | Alinear encabezado, filtros y rejillas reutilizando primitivas; preservar alcance, actualización y bloqueos de capacidad / C. |
| IS-05 · asistencia | `f91a33dcfd944be0b48765a73ce630c6` Chatbot Central presenta compositor y contexto. | [AssistanceSlot](../../src/features/assistance/widget-slot.tsx) monta widget en tarjeta para sesión activa, sin drawer. [ChatbotWidget](../../src/components/ui/chatbot-widget.tsx) ya tiene textarea, estados y recuperación. | Drawer accesible con foco de ida y vuelta, cierre por teclado y compositor; conservar soporte y fallback / C. |
| Proporciones | Alta paso 2 usa inputs de 48 px. Pago usa panel corto, Inspector usa áreas de texto de ancho completo y Admin separa tarjetas y tablas. | [Card](../../src/components/ui/layout.tsx) usa `p-6` con overrides por pantalla; [Stepper](../../src/components/ui/stepper.tsx) envuelve conectores; [controles](../../src/components/ui/controls.tsx) parten de 44 px. [DataTable](../../src/components/ui/data-table.tsx) ya limita scroll al contenedor. | Normalizar paddings, altura y jerarquía conforme a DESIGN; probar 390/768/1024/1440 px con etiquetas largas / C. |

Stitch aporta composición. Campos de verificación de identidad, captura de tarjetas, miembros de equipo, borrado de centros o historial persistente de chat requieren respaldo del contrato para incorporarse al producto.

## Verificación de Owner A · 4 de diciembre de 2026

El 4 de diciembre de 2026 se consultaron por Stitch MCP el HTML y las capturas de los pasos de alta y la confirmación. HTML `2716291170263752888`, `2756779783425218980` y `14237430520605425295`. El registro conserva el indicador de progreso y las acciones por paso con los primitivos del repositorio. Las secciones usan los campos que acepta la API y el resultado distingue confirmación por correo de cuenta activa.

## Verificación de Owner C · 4 de diciembre de 2026

Se comparó el resultado con el inventario HTML del proyecto Stitch `11913831292782401288` consolidado el 3 de diciembre. Las mediciones se hicieron sobre el frontend compilado en producción. Chromium usó la API simulada para los casos de geometría. WebKit, Chromium de escritorio y el drawer también se verificaron sobre HTTPS con la API .NET fijada por CI en `1cf7d180e3eff9522ed0ef0e35f8b4c873fc2f3c` y proveedores simulados.

| Ruta y archivo | Referencia Stitch / HTML | Evidencia de navegador |
| --- | --- | --- |
| `/ciudadano`, `/inspector` y `/admin` · `src/components/ui/{layout,role-sidebar}.tsx` | `e431bb3b0b464651b56f9e04e7dac8de` / `7214092633840263831`, `452cdaa8bf5c44028afc1ac45d682c1c` / `14566090539212972075`, `dd1dba05e503435da645d879513badd2` / `7421688765282220352` | Capturas a 390, 768, 1024 y 1440 px. A 1024 px y más, carril lateral de 280 px y separación de 24 px. Por debajo, menú de una columna con enlace activo, cierre con Escape y retorno de foco. Se verificó además el ancho CSS de 720 px, equivalente al espacio visible de 1440 px ampliado al 200 %. |
| `/admin/reportes`, `/admin/centros` y `/admin/auditoria` · `src/features/{dashboards,admin,audit}/` | `dd1dba05e503435da645d879513badd2` / `7421688765282220352`, `a05fcb04e79f4aa689e646997c4983fc` / `2607118061808898665`, `51034cd73cc0419a8244870dbda4fa74` / `14036324164572257784` | Panel de métricas, filtros, tablas con scroll local y contenido de alerta desglosable. Los casos PA-08, PA-12 y PA-13 verifican las vistas y estados del contrato. |
| `/ciudadano/soporte` · `src/features/assistance/widget-slot.tsx` y `src/components/ui/dialog.tsx` | `f91a33dcfd944be0b48765a73ce630c6` / `110405999866409562` | Panel centrado dentro del carril. Drawer probado a 390 px en WebKit y en Chromium, con foco visible, Tab hacia el compositor, cierre con Escape y retorno al lanzador. |

Los informes Playwright adjuntan las capturas y el JSON `medidas` en el caso `IH-01 / RS-02`. Los tests de tokens verifican 4,5:1 para el texto y 3:1 para bordes de control. El caso táctil de Chromium verifica objetivos de 44 px para las acciones del inspector. El historial de M presenta el responsable como «No disponible» porque `Regla` carece de ese campo.

Se volvieron a consultar el 4 de diciembre los HTML de alta `2716291170263752888` y `2756779783425218980`, confirmación `14237430520605425295`, perfil `2213695939059046795` y tarjeta `6221555013829360753`. El formulario aplica máscara de cédula, teclado numérico y mensajes por campo. Perfil y administración muestran el documento como dato de lectura. Los campos de tarjeta corresponden a una simulación sin captura según IS-03. Véase [cobertura](../../docs/frontend-coverage.md#cédula-para-cu-0102).

## PR #11 · 5 de diciembre de 2026

Se consultaron en Stitch los dos pasos de registro (`654f5d06e389466d8ef3f703fd68efc2` y
`2824e329f9d34843bbc4bdbc8d5961db`, HTML `2716291170263752888` y `2756779783425218980`) y
las vistas de perfil (`4d595f09692d49898db0ad2a60aab4f2` y `86bfda3ab90c4321bd8c615afdd00a25`,
HTML `2213695939059046795` y `3709125697231449645`). El alta conserva la progresión de
identificación a acceso. El perfil conserva la cédula de solo lectura según el contrato
HTTP. La edición usa los controles táctiles del catálogo para guardar, volver al perfil
y editar de nuevo.

## Paridad visual Stitch MCP · 8 de diciembre de 2026

Se consultaron vía Stitch MCP (`get_project`, `list_screens`, `get_screen`, `download_file`) los 43 recursos, sus capturas y sus HTML del proyecto `11913831292782401288`, incorporando los activos de marca (`isotipo.jpg`, `logotipo.jpg`, `imagotipo.jpg` en `public/brand/`), los tokens de superficie y bordes suaves en `src/app/globals.css`, la jerarquía visual de portada, autenticación, portales ciudadano/inspector/administración, flujos de reserva/pago sandbox, verificación QR y centro de soporte, manteniendo idioma español, primitivos accesibles de `src/components/ui/`, `LEG-05`, táctil ≥44×44 px y compatibilidad total con los contratos HTTP y pruebas E2E.

## PR #12 · 11 de diciembre de 2026

Se consultó el proyecto Stitch `11913831292782401288` y se cotejaron los HTML del inventario con los cambios del PR. Las capturas de referencia revisadas fueron la portada, el tablero ciudadano, el tablero de inspección y el panel nacional.

| Vista | Pantalla y HTML | Evidencia y decisión |
| --- | --- | --- |
| Portada y directorio | `9661d3e97f674ce59d0898085f1273e7` / `13851004867864034141` | `e2e/autocheck.spec.ts` registra capturas a 390, 768, 1024 y 1440 px, navega con teclado y mide los controles. La navegación muestra el indicador activo en móvil. Google Maps usa la dirección del centro. El catálogo de demostración se identifica como tal. |
| Ciudadano y citas | `e431bb3b0b464651b56f9e04e7dac8de` / `7214092633840263831`; `3896f5b48d104d86a10853401c452ceb` / `17224780653925074299` | `e2e/citizen.spec.ts` verifica la acción del menú móvil y el estado de reserva. Cambiar horario reutiliza la cancelación explícita y conserva la inspección anterior. |
| Inspector y administración | `452cdaa8bf5c44028afc1ac45d682c1c` / `14566090539212972075`; `93d0019fe55045eaa9d20eaa729e9e95` / `16040138879154775697`; `dd1dba05e503435da645d879513badd2` / `7421688765282220352` | Se preservan los estados de negocio y se muestra «Sin datos» para un balance semanal incompleto. `e2e/section-c.spec.ts` mide el shell, el foco y los objetivos táctiles con la API simulada. |

El contraste de los límites de formulario y la distinción entre datos reales y ejemplos guían las adaptaciones de la maqueta. La carga externa del iframe y su política `frame-src` se comprueban en staging.

## Asignación de citas · 12 de diciembre de 2026

`src/features/admin/oversight.tsx` ubica la acción Asignar citas en el encabezado del panel administrativo, siguiendo la jerarquía del panel nacional `dd1dba05e503435da645d879513badd2` (HTML `7421688765282220352`) documentada en el inventario. `src/features/admin/workspace.tsx` conserva las tarjetas y los controles compartidos y carga las páginas del listado de inspectores antes de presentar los del centro de la cita. La referencia se tomó del inventario versionado. El proyecto Stitch en vivo no estuvo disponible desde este entorno.

`e2e/administration-portal.spec.ts` verificó en Chromium de escritorio el acceso desde el encabezado, la selección y la confirmación con la API .NET fijada en CI, y la consulta del vehículo por el inspector asignado.

## Revisión del PR #13 · 14 de diciembre de 2026

Se consultaron el HTML 7421688765282220352 y la captura e63605bc33484cc49b6e543ba9166f82 del tablero nacional dd1dba05e503435da645d879513badd2. La pantalla conserva la jerarquía de encabezado, métricas y alertas. La acción primaria de la maqueta aparece en la barra lateral. El producto ubica «Asignar citas» en el encabezado del panel y exige el permiso de gestión de centros.

En Chromium con API simulada se verificaron el objetivo de 44 × 44 px de «Asignar citas» a 390, 768, 1024 y 1440 px, su activación con Enter y el contraste de la acción y la tarjeta de asignación mediante axe. El selector y el botón de la tarjeta tienen al menos 44 px de alto.

## Revisión de catálogo vehicular — PR #15 (19/12/2026)

Se consultó el proyecto 11913831292782401288 y se revisaron los HTML de las referencias siguientes. Las capturas del tablero ciudadano, validación de inspector y consulta administrativa confirman la jerarquía de identificación del vehículo y la distribución de tarjetas.

| Pantalla | ID de pantalla | Archivo HTML |
| --- | --- | --- |
| Tablero ciudadano | e431bb3b0b464651b56f9e04e7dac8de | 7214092633840263831 |
| Selección tipo de cita | 4c4714e1f918496f98dd0c2954e448c6 | 2568326809875499657 |
| Detalle de cita | 6e4d1551936d493c9eb3e4fe4fdf90b6 | 13629175924000037703 |
| Historial de citas | 3896f5b48d104d86a10853401c452ceb | 17224780653925074299 |
| Validación de vehículo | 6bc976ded81948d4b9e6180e2ea785ff | 3904806019154861037 |
| Búsqueda administrativa | 6b402c2cf9e441a7ae8f7c76e9c12e86 | 1213177697283472879 |

El delta de catálogo conserva las tarjetas, tablas, controles y etiquetas del sistema de diseño. El registro y las solicitudes de catálogo carecen de un prototipo específico, por lo que se verificaron con los primitivos compartidos. La regresión local Chromium cubrió búsqueda sin coincidencias, reenvío de solicitud, conservación de la página de solicitudes, alta, edición y archivo. Queda pendiente la comparación visual del registro en todos los anchos y la comprobación en hardware táctil real.

## Alta administrativa de catálogo · PR #17 (21/12/2026)

Se consultó mediante Stitch MCP el HTML `3251291070081069420` de Alta de centro (`1f01aedae23b49c7833065031ce720da`, proyecto `11913831292782401288`). `/admin/catalogo-vehicular` comparte la jerarquía de encabezado y tarjeta, los controles etiquetados y la acción primaria, con campos propios del contrato de `autocheck-api#28`. La revisión cotejó la estructura del HTML y el código y examinó las capturas de Chromium con el backend integrado (`175c6332f14c6861224fe49a7855330779344d31`) a 390, 768, 1024 y 1440 px. `e2e/product-portal.spec.ts` conserva las capturas, verifica controles de al menos 44 px de alto y ausencia de desbordamiento horizontal, y comprueba las tres altas con la API real y consultas de persistencia.

## Remediación del portal · 21 de diciembre de 2026

| Uso | Pantalla Stitch | HTML consultado | Adaptación |
| --- | --- | --- | --- |
| Marco ciudadano y administrativo | `e431bb3b0b464651b56f9e04e7dac8de`, `dd1dba05e503435da645d879513badd2` | `7214092633840263831`, `7421688765282220352` | El lateral de escritorio llega al borde del viewport y el carril conserva su ancho de lectura. |
| Registro, acceso y confirmación | `654f5d06e389466d8ef3f703fd68efc2`, `2824e329f9d34843bbc4bdbc8d5961db`, `ab424e8a921d4732b7f50dd8a41661e2`, `094ba93dac514dc7b469519b53846ef3` | `2716291170263752888`, `2756779783425218980`, `4143551413628215723`, `14237430520605425295` | Se conserva la tarjeta de acceso y los dos pasos del alta. La confirmación usa el mismo marco y concentra confirmación, error y reenvío. |
| Perfil y contraseña | `4d595f09692d49898db0ad2a60aab4f2`, `97ce64b0415c4454addb12ca17f49a56`, `f8bdc38c7f454d3ea8f4802df81b09df`, `4d33d65df25544e2bce9700d57db3191` | `2213695939059046795`, `6633425883553055794`, `12592846582603489425`, `946670504841149645` | Se conserva el cambio por enlace autenticado según el contrato de revocación de sesiones. |
| Datos del vehículo | `6b402c2cf9e441a7ae8f7c76e9c12e86` | `1213177697283472879` | El alta usa las listas de rueda del portal para seleccionar marca, modelo y color. |
