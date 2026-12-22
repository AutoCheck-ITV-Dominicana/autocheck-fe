# Inventario y verificación del frontend de AutoCheck

El portal usa las rutas disponibles en el checkout vecino de `autocheck-api`. Se contrastaron el OpenAPI de la API local, `API_CONTRACT.md`, el traspaso de dominio y los casos PA de `e2e/fixtures/srs.ts`. El proyecto de Stitch contiene diseños Hi‑Fi, variantes móviles y un documento de arquitectura de información. Se revisaron el HTML de las vistas y las capturas representativas de los paneles. No se encontró un enlace de Figma ni un conector de Figma. Las referencias aprobadas están en [SRS](autocheck-srs-aprobado.pdf) y [Arquitectura](arquitectura-autocheck.pdf).

| Pantalla / caso | Ruta y entrada | Diseño observado | Acciones y operación de la API | Evidencia de prueba |
| --- | --- | --- | --- | --- |
| Inicio público | `/` | [Stitch](https://stitch.google.com/projects/11913831292782401288?node-id=9661d3e97f674ce59d0898085f1273e7) y [Stitch](https://stitch.google.com/projects/11913831292782401288?node-id=d82a8e2c78e4430fb97d81cbab0476ff) móvil | Iniciar sesión, registrarse, entrar a consulta QR y a las secciones de ayuda. El catálogo de centros exige sesión. | Navegador en escritorio y 390 px |
| Login · CU-02 | `/login` desde inicio | [Stitch](https://stitch.google.com/projects/11913831292782401288?node-id=ab424e8a921d4732b7f50dd8a41661e2) | POST auth/login, GET usuarios/me, sesión por rol. | E2E real, escritorio y WebKit móvil |
| Registro · CU-01 | `/registro` desde inicio | [Stitch](https://stitch.google.com/projects/11913831292782401288?node-id=654f5d06e389466d8ef3f703fd68efc2), [Stitch](https://stitch.google.com/projects/11913831292782401288?node-id=2824e329f9d34843bbc4bdbc8d5961db), [Stitch](https://stitch.google.com/projects/11913831292782401288?node-id=094ba93dac514dc7b469519b53846ef3) | POST auth/registro después de validar Datos personales y Datos de acceso. Atrás conserva los valores de ambas secciones. | Pruebas de componente y navegador en [cierre del Bloque A](#verificación-del-bloque-a) |
| Recuperación · RS-09/11 | `/recuperacion` desde login o perfil | [Stitch](https://stitch.google.com/projects/11913831292782401288?node-id=f8bdc38c7f454d3ea8f4802df81b09df) | POST auth/recuperacion. | La API .NET acepta la solicitud con proveedor de pruebas. **PENDIENTE EN ENTORNO REAL** para la entrega al buzón |
| Restablecimiento · RS-09 | `/restablecimiento` desde enlace de correo | [Stitch](https://stitch.google.com/projects/11913831292782401288?node-id=4d33d65df25544e2bce9700d57db3191) | POST auth/restablecimiento con código de uso único. | E2E con API .NET y proveedor de prueba para rechazo, canje y rechazo de reutilización |
| Sesión expirada | `/sesion-expirada` desde guard o reloj local | [Stitch](https://stitch.google.com/projects/11913831292782401288?node-id=50341d1c91ab43dc9df8122aff50cc32) | Renovación y expiración con autoridad del servidor. | Unitarias de sesión y cobertura E2E de login, expiración por inactividad no repetida en full-stack |
| Acceso restringido | Página no disponible desde guard de rol o permiso | [Stitch](https://stitch.google.com/projects/11913831292782401288?node-id=498a6f468a7044ce8cc310cd91f48125) | Denegación sin revelar si el recurso existe. | E2E real de accesos entre roles |
| Panel ciudadano | `/ciudadano` tras login | [Stitch](https://stitch.google.com/projects/11913831292782401288?node-id=e431bb3b0b464651b56f9e04e7dac8de) | GET usuarios/me, vehículos y citas. Entradas a citas, historial y perfil. | E2E real y captura de escritorio |
| Perfil | `/ciudadano/perfil` → `/editar` | [Stitch](https://stitch.google.com/projects/11913831292782401288?node-id=4d595f09692d49898db0ad2a60aab4f2), [Stitch](https://stitch.google.com/projects/11913831292782401288?node-id=86bfda3ab90c4321bd8c615afdd00a25), [Stitch](https://stitch.google.com/projects/11913831292782401288?node-id=97ce64b0415c4454addb12ca17f49a56) | GET/PATCH usuarios/me. Restablecimiento por correo. | E2E real de edición y persistencia en móvil |
| Vehículos propios | `/ciudadano/vehiculos` y `/[id]` | Lenguaje visual del panel ciudadano | GET vehículos y catálogos, detalle y acceso a historial o reserva. | E2E real |
| Alta y edición de vehículo | `/ciudadano/vehiculos/nuevo`, `/[id]/editar` | Campos del dashboard y selección de vehículo de Stitch | POST/PATCH vehículos, GET modelos y colores. | E2E de alta y edición |
| Lista y detalle de citas · CU-03 | `/ciudadano/citas`, `/[id]` | [Stitch](https://stitch.google.com/projects/11913831292782401288?node-id=3896f5b48d104d86a10853401c452ceb), [Stitch](https://stitch.google.com/projects/11913831292782401288?node-id=6e4d1551936d493c9eb3e4fe4fdf90b6) | GET citas, filtros y páginas, POST cancelación. Puede elegirse horario nuevo tras cancelar. | E2E real de reserva, cancelación y confirmación del nuevo estado por API |
| Agendar · CU-03 | `/ciudadano/citas/nueva` desde panel, vehículo o resultado rechazado | [Stitch](https://stitch.google.com/projects/11913831292782401288?node-id=4c4714e1f918496f98dd0c2954e448c6), [Stitch](https://stitch.google.com/projects/11913831292782401288?node-id=de18e30f903c44e9853b02de2e0107b3), [Stitch](https://stitch.google.com/projects/11913831292782401288?node-id=3f1eb7ee825143188b7bc54ba37fe0e9), [Stitch](https://stitch.google.com/projects/11913831292782401288?node-id=a8b1249ea74d4fbdb2ce36b7bacda76e) | Selección de vehículo y centro, GET disponibilidad y reconciliación por REST. Resumen previo a la retención. | Dos sesiones y Broadcast local de Supabase con reconciliación REST. Ver [cierre del Bloque A](#verificación-del-bloque-a) |
| Pago sandbox y cita confirmada · CU-04 | `/ciudadano/pagos/[id]` desde resumen de reserva | [Stitch](https://stitch.google.com/projects/11913831292782401288?node-id=42f39b7b153d4e439a1d2f5aea3a4703), [Stitch](https://stitch.google.com/projects/11913831292782401288?node-id=61e02e8bdd664bc48296312a74742c74), [Stitch](https://stitch.google.com/projects/11913831292782401288?node-id=094fbf48bf974f24bbdc21df174dd5d3), [Stitch](https://stitch.google.com/projects/11913831292782401288?node-id=4e7a8f18818840eb8f4012ea8e47a39d), [Stitch](https://stitch.google.com/projects/11913831292782401288?node-id=c79591c84fc14e5f9caa19d18a8419a0) | POST intento con idempotencia, GET estado y cita confirmada, DELETE retención pendiente. Se omiten campos de tarjeta. | E2E real de rechazo sin cita, aprobación e idempotencia. El abandono se comprobó en Chromium y la API liberó el horario. El recorrido del vencimiento y la reversión tardía usa la API .NET y el plazo real de la retención |
| Soporte · CU-09 | `/ciudadano/soporte`, enlace a asistente | [Stitch](https://stitch.google.com/projects/11913831292782401288?node-id=f91a33dcfd944be0b48765a73ce630c6) | POST asistencia y reintento explícito. | E2E real de contingencia |
| Cola de inspección · CU-05 | `/inspector` después del login | [Stitch](https://stitch.google.com/projects/11913831292782401288?node-id=452cdaa8bf5c44028afc1ac45d682c1c) | GET citas asignadas/inspecciones, POST inicio. | E2E real en escritorio y tableta |
| Validación · CU-05 | `/inspector/inspecciones/[id]` tras iniciar | [Stitch](https://stitch.google.com/projects/11913831292782401288?node-id=6bc976ded81948d4b9e6180e2ea785ff) | GET vehículo dentro del alcance. Confirmación de matrícula y VIN en la UI. | E2E real en escritorio y tableta |
| Registro de defectos · CU-05 | Misma ruta, paso de registro | [Stitch](https://stitch.google.com/projects/11913831292782401288?node-id=93d0019fe55045eaa9d20eaa729e9e95) | GET catálogos, PUT registro con versión. | E2E real de registro y cierre. Validación de defectos cubierta por unitarias |
| Decisión y cierre · CU-05 | Misma ruta, estado cerrado | [Stitch](https://stitch.google.com/projects/11913831292782401288?node-id=1aae16fe858a442681ce25f93d97d6ba) | POST cierre idempotente, muestra veredicto del backend. | E2E real de aprobación y de rechazo por defecto grave |
| Historial · CU-10 | `/ciudadano/historial`, `/[id]` | Patrón de historial de Stitch | GET vehículos, historial por vehículo, filtro y paginación compatibles con el checkout. | E2E real |
| Resultado y reinspecciones · CU-10 | `/ciudadano/inspecciones/[id]` desde historial | [Stitch](https://stitch.google.com/projects/11913831292782401288?node-id=1aae16fe858a442681ce25f93d97d6ba) adaptado a ciudadano | GET detalle y reinspecciones. En rechazo enlaza al agendamiento con el ID anterior. | E2E real de agendamiento y cierre de reinspección. El historial y la API devuelven el vínculo con la inspección original |
| Certificados · CU-06 | `/ciudadano/certificados` y `/[id]` | Componentes y tokens compartidos | GET certificados o inspecciones cerradas como entrada compatible. POST emisión, GET detalle y descarga PDF privada. | E2E real de emisión, PDF y autorización |
| Verificación · CU-07 | `/verificar`, `/verificar/[id]?hash=…` desde inicio o certificado | Tarjeta pública compartida | Pegado de enlace y GET verificación pública sin Bearer. Solo se muestran cuatro datos permitidos. | E2E real de éxito, 404 y 409, escaneo físico pendiente |
| Panel INTRANT · CU-08 | `/admin` tras login | [Stitch](https://stitch.google.com/projects/11913831292782401288?node-id=dd1dba05e503435da645d879513badd2) | GET métricas del día y últimos siete días. Navegación según permisos. | Navegador con API real |
| Centros · CU-12 | `/admin/centros`, `/nuevo`, `/[id]` | [Stitch](https://stitch.google.com/projects/11913831292782401288?node-id=a05fcb04e79f4aa689e646997c4983fc), [Stitch](https://stitch.google.com/projects/11913831292782401288?node-id=1f01aedae23b49c7833065031ce720da), [Stitch](https://stitch.google.com/projects/11913831292782401288?node-id=51034cd73cc0419a8244870dbda4fa74), [Stitch](https://stitch.google.com/projects/11913831292782401288?node-id=a77be84f9cce4ff9a89f230773dd2671) | GET lista y detalle, POST creación y PATCH actualización, incluida desactivación lógica. | E2E real de alta y detalle; desactivación con compromisos por probar |
| Rampas y horarios · CU-12 | `/admin/centros/[id]` | [Stitch](https://stitch.google.com/projects/11913831292782401288?node-id=51034cd73cc0419a8244870dbda4fa74) | POST/PATCH rampas, PUT horarios por día. | E2E real de alta de rampa y guardado de horario |
| Asignación · CU-05 | `/admin/citas` desde navegación | Tablero operativo y tabla de citas | GET citas confirmadas y PUT inspector. Selección de usuarios o UUID dentro del alcance. | E2E real de asignación y lectura de cita con el inspector asignado |
| Usuarios y roles · CU-11 | `/admin/usuarios` | Patrón de lista de administración | GET con filtros por rol/estado y PATCH acceso. Catálogo fijo contractual si la API carece de catálogo. | E2E real de filtro, desactivación y verificación por GET |
| Búsqueda de vehículos · CU-10 | `/admin/vehiculos`, `/inspector/vehiculos` | [Stitch](https://stitch.google.com/projects/11913831292782401288?node-id=6b402c2cf9e441a7ae8f7c76e9c12e86) | GET por ID o resolución por cita autorizada, GET historial. | E2E real de búsqueda por cita en la cola del inspector |
| Reportes y alertas · CU-08 | `/admin/reportes` y `?vista=alertas` | [Stitch](https://stitch.google.com/projects/11913831292782401288?node-id=dd1dba05e503435da645d879513badd2) | GET reportes de inspecciones y alertas, filtros por fecha y alcance. | E2E real de apertura y estado vacío |
| Auditoría · CU-13 | `/admin/auditoria` | Tabla compartida de operaciones | GET auditorías con filtros y paginación. | E2E real de lista y autorización |
| Reglas · RAE-02 | `/admin/reglas` | Formulario de administración compartido | GET y POST versiones con vigencia en Santo Domingo. | Alta de versión futura en Chromium y lectura posterior por API con la vigencia exacta |

## Límites del backend y del diseño

- El OpenAPI local no publica archivado de usuarios o vehículos, catálogos RBAC, detalle de auditoría ni la lista directa de certificados del contrato más reciente. Se usan las lecturas y cambios de acceso disponibles. En certificados se ofrece el acceso por inspección aprobada.
- La búsqueda administrativa por matrícula o VIN necesita una operación de búsqueda en alcance. El listado de vehículos publicado es del titular, y la búsqueda de backoffice usa referencia de vehículo o cita.
- La API fijada en CI canjea `TokenHash` con el proveedor de identidad. La prueba de Compose cubre el canje y el rechazo al reutilizarlo. El escenario alojado `SixModulesUseRealAuthHttpPersistenceAndSignedPdf` pasó con Supabase real y cuentas sintéticas. Confirmó que la API acepta la solicitud de recuperación, canjea un enlace generado para la cuenta de prueba, permite iniciar sesión con la contraseña nueva y revoca la sesión anterior. Queda por confirmar la recepción del correo en el buzón de prueba.
- Las vistas de Stitch incluyen variantes de documento, foto de perfil, cambio de contraseña con contraseña actual, tarjeta y billeteras, recibos, QR de cita, exportación, inventario y métricas de ingresos. Esos controles requieren operaciones y decisiones adicionales. El primer paso del alta recoge nombre y cédula según el contrato vigente. El flujo de contraseña usa el restablecimiento por correo y el pago usa los escenarios sandbox aprobados.
- El Compose configura el destino web del QR con `Certificates__FrontendBaseUrl`. El contrato admite el JSON como respaldo cuando falta esa variable. La verificación física requiere una URL alcanzable desde el teléfono.
- Compose ejecuta la API .NET, PostgreSQL y Supabase Realtime local con un canal público. Identidad, correo, asistencia y firma usan proveedores de pruebas. La entrega externa y Realtime alojado tienen verificaciones independientes.

## Verificación del Bloque A

- **CU-01/02 · PA-01/02.** Datos personales valida el nombre y la cédula antes de continuar. Datos de acceso valida correo y contraseña. El formulario vuelve a validar el conjunto al enviar y abre la sección correspondiente si .NET devuelve un error de campo. El registro envía nombre, cédula, correo y contraseña. El inicio de sesión conserva correo y contraseña. Consulte las [pruebas de componente](../src/features/identity/identity-form.test.tsx), [registro y duplicado](../e2e/auth-rbac.spec.ts) y [recuperación con la API .NET y proveedor de pruebas](../e2e/portal-navigation.spec.ts).
- **Reinspección desde un rechazo.** [La prueba de inspección](../e2e/inspection-certificate.spec.ts) recorre el enlace del Bloque B, la cita del Bloque A y el cierre vinculado. [La prueba del ciudadano](../e2e/citizen.spec.ts) comprueba el vehículo derivado del rechazo, el desacuerdo con un vehículo explícito y el rechazo de identificadores inválidos o contradictorios. La entrada admite tanto `inspeccionAnteriorId` como `anterior`.
- **IC-03 · PA-03/04.** [La prueba](../e2e/realtime-payment.spec.ts) registra las tramas del canal y las lecturas REST del navegador. Dos titulares compiten por la misma rampa, con un único `201` y un `409 BLOQUE_NO_DISPONIBLE`. La cancelación vuelve a liberar el bloque y el segundo navegador recupera su vista por REST al suscribirse de nuevo tras perder la trama de cancelación. Al vencer, se comprueba la liberación y su Broadcast sin intervención del titular.
- **PA-04.** El escenario demorado se inicia por la API de sandbox con `demoraSegundos: 325`. Chromium observa la cuenta regresiva, el vencimiento comunicado por la API y la reversión tardía sin cita. Los casos exactos de 299, 300 y 301 s pertenecen a las pruebas .NET con reloj controlado. La prueba del navegador espera la fecha `expiraUtc` del servidor y conserva el reloj real y la suite rápida.

### Resultados de la revisión local del 4 de diciembre de 2026

Se probó el frontend basado en `cb518d6` con la API `1cf7d180e3eff9522ed0ef0e35f8b4c873fc2f3c`, PostgreSQL y Supabase Realtime local. El caso de dos titulares, cancelación y reconexión pasó en 12,4 s. El escenario completo de vencimiento, liberación por Broadcast y reversión tardía pasó en 5,5 min.

| Verificación | Resultado |
| --- | --- |
| `npm.cmd run typecheck`, `npm.cmd run lint`, `npm.cmd run build`, `npm.cmd run contract:check` | Aprobadas |
| `npm.cmd run test:unit` | 122 aprobadas en 43 archivos |
| `npm.cmd run test:e2e -- --output=test-results/quick` | 33 aprobadas, 1 reservada a .NET. Puertos locales 3410/3411 |
| `npm.cmd run test:e2e -- --project desktop-chromium --output=test-results/full` | 26 aprobadas, 8 omitidas por modalidad. Incluye reinspección completa, perfil y vehículos, recuperación con proveedor de pruebas y los dos casos de Realtime/pago |
| `npm.cmd run test:e2e -- --project mobile-webkit --project inspector-tablet-touch --output=test-results/mobile-final` | 7 aprobadas, 8 omitidas por navegador. Puertos 3420/3421. Se repitió PA-11 en Chromium tras usar la disponibilidad del App Router para sincronizar esa prueba |
| Pruebas .NET con reloj controlado | 3 aprobadas. Aprobación a 299 s, readquisición a 300 s y reversión a 300/301 s |
| Registro por teclado | Chromium a 390, 768, 1024 y 1440 px. Avance, regreso, foco en la sección y conservación del nombre. Sin desbordamiento horizontal |

Para repetir las pruebas de reloj, usar PostgreSQL aislado en loopback y fijar `AUTOCHECK_TEST_POSTGRES` con la base `autocheck_tests`. Desde el frontend con el checkout de la API en `.ci/autocheck-api`:

```powershell
dotnet test .ci/autocheck-api/AutoCheck.Tests/AutoCheck.Tests.csproj -c Release --filter 'FullyQualifiedName~BusinessFlowTests.PA03bPaymentAt299SecondsConfirmsOnce|FullyQualifiedName~BusinessFlowTests.PA03cPA04c' --nologo
```

### Repetir Realtime y vencimiento

Con el checkout de API fijado en [CI](../.github/workflows/ci.yml), ejecutar en PowerShell:

```powershell
docker compose -p autocheck-bloque-a-e2e -f docker-compose.e2e.yml up --build -d
curl.exe --fail --retry 60 --retry-all-errors --retry-delay 2 http://127.0.0.1:3401/health/ready
curl.exe --insecure --fail --retry 60 --retry-all-errors --retry-delay 2 https://127.0.0.1:3400/
$env:AUTOCHECK_E2E_FULLSTACK = '1'
npm.cmd run test:e2e -- e2e/realtime-payment.spec.ts --project desktop-chromium
docker compose -p autocheck-bloque-a-e2e -f docker-compose.e2e.yml down --volumes
```

**BLOQUEADO POR ENTORNO · Realtime alojado.** Para repetir los mismos escenarios con un proyecto Supabase de pruebas dedicado, configurar `AUTOCHECK_E2E_REALTIME_URL`, `AUTOCHECK_E2E_REALTIME_PUBLISHABLE_KEY` y `AUTOCHECK_E2E_REALTIME_SECRET_KEY` antes de construir el stack. La clave de servidor se usa en el contenedor de proveedores y solo la clave publicable llega al navegador. Ejecutar el mismo comando. El proyecto de pruebas debe admitir canales públicos. La configuración local se basa en el [servicio Realtime de Supabase](https://supabase.com/docs/guides/realtime/broadcast).

### Recuperación en un buzón de pruebas

**PENDIENTE EN ENTORNO REAL.** La prueba de Compose acredita solicitud, canje de un solo uso, revocación de sesión anterior y acceso con la clave nueva. El proveedor HTTP de pruebas acepta la solicitud y usa un código conocido. El SMTP del backend se reserva para avisos de citas. En un entorno real el correo de recuperación lo envía Supabase Auth mediante su configuración SMTP y la plantilla debe usar el [callback de recuperación](auth-email.md). Véase la [configuración SMTP del backend](https://github.com/EAVicioso/autocheck-api/blob/1cf7d180e3eff9522ed0ef0e35f8b4c873fc2f3c/docs/smtp-setup.md) y la [guía de Supabase](https://supabase.com/docs/guides/auth/auth-smtp).

Ejecutar con una cuenta ciudadana desechable del entorno HTTPS de pruebas. Cuando llegue el mensaje, copiar el enlace al archivo temporal desde el buzón mientras corre la prueba. El archivo debe empezar vacío. El caso comprueba el enlace del mismo origen, restablece la clave y accede con una nueva clave generada para la prueba.

```powershell
$env:AUTOCHECK_E2E_FULLSTACK = '1'
$env:AUTOCHECK_RECOVERY_APP = 'https://frontend-de-pruebas.example'
$env:AUTOCHECK_RECOVERY_EMAIL = 'cuenta-desechable@example.test'
$env:AUTOCHECK_RECOVERY_LINK_FILE = Join-Path $env:TEMP "autocheck-recovery-$([guid]::NewGuid()).txt"
try {
  npm.cmd run test:e2e -- e2e/recovery-mailbox.spec.ts --project desktop-chromium
} finally {
  Remove-Item -LiteralPath $env:AUTOCHECK_RECOVERY_LINK_FILE -ErrorAction SilentlyContinue
}
```

### Cédula para CU-01/02

El registro exige `cedula` con 11 dígitos ASCII y guiones (`XXX-XXXXXXX-X`). En Datos personales, el campo usa teclado numérico, formatea al escribir o pegar y conserva el punto de edición al borrar separadores. El 400 de formato y el 409 `CEDULA_EXISTENTE` se muestran en el campo y devuelven el foco al primer paso. El perfil ciudadano y las vistas autorizadas de administración muestran la cédula en solo lectura. Las cuentas anteriores reciben `null` y la interfaz muestra «Sin registrar». El inicio de sesión recibe `{ correo, contrasena }`.

La API conserva la cédula en PostgreSQL y la excluye de las credenciales del proveedor y del estado de sesión del navegador. La comprobación de forma no acredita titularidad. El SRS no fija un dígito verificador ni un padrón para este prototipo académico. La PoC de PostgreSQL se revirtió tras comprobar que un índice único conservaba dos cuentas con documento nulo y rechazaba un documento repetido. La migración de EF también se comprobó con datos heredados del equipo. [Cambio coordinado de la API](https://github.com/EAVicioso/autocheck-api/pull/19).

### Stitch, accesibilidad y Next.js

Se consultaron directamente los HTML de registro por pasos, confirmación, perfil y pago con tarjeta del proyecto `11913831292782401288`. «Datos personales» incorpora el documento de la primera vista y «Datos de acceso» conserva la jerarquía de la segunda. El indicador de paso, los grupos de formulario etiquetados, el estado de guardado y los controles de 44 px conservan los componentes del portal. El formulario evita desplazamiento horizontal en pantallas estrechas y el perfil permite el ajuste de nombres y correos largos.

La pasarela académica de IS-03 conserva las salidas simuladas. Los campos de tarjeta, CVV y facturación que muestra Stitch quedan fuera de ese alcance. El registro usa los campos del contrato de identidad. Las variantes de pasaporte, dirección e invitaciones de equipo de los diseños requieren contratos o reglas adicionales.

Next.js y `eslint-config-next` pasan de `16.4.6` a `16.5.0`. La [política de soporte](https://nextjs.org/support-policy) marca 16.x como LTS activa y la [versión del registro oficial](https://www.npmjs.com/package/next/v/16.5.0) coincide con `latest`. React 19.3.0 cumple las dependencias pares. Se aplicaron parches a las dos dependencias transitivas de desarrollo detectadas por npm audit, sin alterar dependencias directas de producción adicionales. La verificación de registro cubre teclado, foco al cambiar de paso, ancho del documento, controles táctiles y las reglas evaluadas por axe-core en el contenido principal a 390, 768, 1024 y 1440 px.

Verificación local del HEAD original `bd0435d`: tipado, lint, build y contrato generado aprobados. Pasaron 135 pruebas unitarias y 37 E2E de la suite rápida, con un recorrido reservado a la API .NET. La auditoría npm quedó en cero hallazgos. La prueba de axe-core pasó también por separado en los cuatro anchos.

La prueba de reserva selecciona un bloque disponible del centro sembrado. CI ejecuta Chromium de escritorio en dos grupos con instancias separadas. Cuando los recorridos del portal o de captura reciben un 429 por la cuota de autenticación por IP, reintentan una sola vez después del plazo indicado por la API.

### Coordinación de los dos PR

1. [autocheck-api#19](https://github.com/EAVicioso/autocheck-api/pull/19) se integró en `main` con el SHA `79c1da878027e2b56e018afec1dd9592db8f983c`. CI del frontend construye la API desde ese checkout.
2. Tras verificar CI y obtener la aprobación humana del [frontend #11](https://github.com/EAVicioso/autocheck-fe/pull/11), coordinar los despliegues. El formulario anterior omite un campo que la API nueva exige. El formulario nuevo envía un campo que la API anterior rechaza. Usar una ventana de corte para el registro durante el intercambio de versiones.
3. En staging, registrar un ciudadano con una cédula sintética, repetir el documento con otro correo para verificar el error, entrar con correo y contraseña y consultar el perfil. Como administrador autorizado, comprobar la cédula en Usuarios y roles. Después, completar una cita sandbox, cerrar la inspección y abrir el certificado por QR. Un perfil legado debe seguir operativo y mostrar «Sin registrar».

## Verificación adicional

- RS-08 se ejecutó con el harness del backend fijado en CI, 10.000 inspecciones sintéticas y 100 clientes calibrados en loopback. El historial obtuvo p95 de 243 ms y 0 % de fallos durante la fase sostenida. Las 20 emisiones PDF finalizaron sin fallos, con un máximo de 1,061 s. Estos resultados corresponden al entorno aislado de desarrollo.
- Se verificó la firma CMS del PDF emitido con el certificado de prueba y se rechazó el PDF alterado. El QR decodificado desde un PDF de Compose abrió la vista pública en WebKit móvil sin sesión, con cuatro campos y sin desbordamiento horizontal. El caso PA-06c conservó el identificador tras un fallo inducido de emisión.
- El recorrido por teclado comprobó la navegación desde la portada, el inicio de sesión por rol, la validación del vehículo, la confirmación y cancelación del cierre con Escape, la consulta de historial, la descarga del PDF y la navegación entre reportes y auditoría. El foco vuelve a «Cerrar inspección» al cancelar el diálogo. El análisis con axe-core en diez rutas públicas y protegidas no detectó infracciones de las reglas WCAG A/AA evaluadas. Queda pendiente el escaneo con un teléfono contra un despliegue HTTPS accesible.

## Prueba manual local

Abre [AutoCheck](https://127.0.0.1:3400/). Las cuentas de los tres roles y sus credenciales de prueba están en `e2e/fixtures/srs.ts`.

1. Como ciudadano, registra o elige un vehículo y abre **Agendar inspección**. Elige **Centro E2E**, un horario libre y el escenario **Aprobar pago**. Guarda la referencia de la cita.
2. Como administrador, abre **Asignar citas**, busca esa referencia y asigna el inspector de prueba. El mismo panel ofrece centros y rampas, usuarios y roles, reportes, alertas y auditoría.
3. Como inspector, abre la cita asignada en **Mesa de inspección**. Valida matrícula y VIN, guarda el registro y confirma el cierre. Puedes rechazar una segunda cita agregando un defecto grave. El ciudadano podrá iniciar una reinspección vinculada desde el resultado rechazado.
4. Como ciudadano, abre **Historial de inspecciones**, busca la matrícula, entra al resultado aprobado, emite el certificado y descarga el PDF.
5. Abre **Verificación pública** desde el certificado y repite con una sesión privada. También puedes pegar el enlace del QR en `/verificar`. La página muestra el estado del certificado y los campos permitidos por el contrato.

El contenedor E2E sirve el build optimizado detrás del proxy HTTPS de Compose, con cookies seguras.

Para repetir Playwright con la API local, establece `AUTOCHECK_E2E_FULLSTACK=1` en PowerShell. Si ejecutas la cobertura completa, deja un minuto entre grupos para respetar las 30 solicitudes de autenticación por minuto del checkout local.

```powershell
$env:AUTOCHECK_E2E_FULLSTACK = "1"
npm.cmd run test:e2e -- --project desktop-chromium administration-portal appointments-payment auth-rbac dashboard-audit-chatbot inspection-certificate
Start-Sleep -Seconds 60
npm.cmd run test:e2e -- --project desktop-chromium portal-navigation product-portal
Start-Sleep -Seconds 60
npm.cmd run test:e2e -- --project mobile-webkit --project inspector-tablet-touch
```
