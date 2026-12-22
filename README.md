# AutoCheck Frontend

Next.js App Router, React, TypeScript estricto y Tailwind CSS v4.

## Desarrollo local

Usa la versión de Node de [.nvmrc](.nvmrc) y el lockfile de npm.

```sh
npm ci
npm run dev
```

Copia [.env.example](.env.example) a `.env.local` y ajusta `AUTOCHECK_API_URL` para usar identidad, asistencia y la verificación pública. La API debe poder validar los JWT e identificar la sesión registrada. Si Next está detrás de un proxy que modifica el origen, configura `AUTOCHECK_APP_ORIGIN` con el origen público exacto. Usa HTTPS en producción para las cookies Secure. Las variables públicas de Supabase solo se requieren para Broadcast y deben estar presentes al compilar el frontend. La disponibilidad también se actualiza por REST cada 30 segundos.

## Despliegue en Vercel y Azure Container Apps

El navegador consume las rutas del frontend en su propio origen. Next.js llama a la API de Azure desde el servidor y los flujos autenticados usan cookies Secure y HttpOnly en el frontend y Bearer en el salto hacia la API.

1. Conserva la integración Git de Vercel con `main`. Habilita el ingreso HTTPS externo en ACA y verifica el FQDN desde Vercel antes del corte. Mantén una réplica mínima con workers activos. El BFF llama a la API desde el servidor. Limita `AllowedOrigins` al dominio canónico para el acceso web directo.
2. En **Vercel → Project Settings → Environment Variables**, agrega `AUTOCHECK_API_URL` en Production con el origen HTTPS estable de ACA, obtenido de `properties.configuration.ingress.fqdn`. En producción se exige HTTPS para orígenes remotos incluso si Vercel no expone sus variables de sistema. HTTP queda reservado al desarrollo local y a los dobles aislados de pruebas. Usa la raíz sin `/api`, credenciales, consulta ni fragmento. Para Preview, usa el origen de una API de pruebas si está disponible. El presupuesto HTTP predeterminado es de 10 segundos y puede ajustarse con `AUTOCHECK_API_TIMEOUT_MS` dentro del límite de ejecución del proyecto. Si el proxy modifica el origen que ve Next, usa `AUTOCHECK_APP_ORIGIN` con el origen público exacto del entorno. Deja esta variable vacía para previews con URLs dinámicas cuyo origen Next reconoce. [Variables de Vercel](https://vercel.com/docs/environment-variables) · [Límites de Functions](https://vercel.com/docs/functions/limitations)
3. Configura Site URL y las plantillas en español de Supabase según [Correo de autenticación](docs/auth-email.md). Usa la misma URL y clave publicable de Supabase que la API de Azure para confirmación, reenvío y Realtime. Broadcast usa canales públicos por defecto y la disponibilidad también se refresca por REST. Los secretos de publicación y de la API se configuran en Azure.
4. Crea un nuevo despliegue de Vercel al guardar las variables. Comprueba `GET https://<api>/health/ready` (200, `{"status":"Ready"}`) y después `GET https://<frontend>/api/health/backend` (200, `{"status":"ready"}`). El segundo comprueba la conexión desde Next hasta la API y la disponibilidad de PostgreSQL y sus migraciones. Ambas respuestas del endpoint de Next (200 y 503) deben incluir `Cache-Control: no-store`. Este smoke comprueba conectividad y readiness; cada PA-01–PA-13 requiere su propia evidencia. Un 503 invita a revisar el origen configurado, la conectividad y la salud de Azure. Después, usa datos de prueba para iniciar sesión, listar vehículos y consultar disponibilidad. Para validar proveedores, comprueba también un pago sandbox, un PDF firmado y su QR, y una actualización Broadcast.

Para persistir fotos de vehículos, aplica [el SQL de fotos](scripts/sql/vehicle-photo.sql) después de las migraciones y configura `DATABASE_URL` en Vercel con una conexión TLS accesible y privilegios limitados a esa tabla. La variante sin base de datos usa memoria local a la instancia y puede perder fotos tras un reinicio o al cambiar de instancia. Verifica la conectividad TLS y los permisos de la conexión en cada entorno.

## Activación del QR web

En el entorno de **autocheck-api**, configura `Certificates__FrontendBaseUrl` con la base pública HTTPS de `autocheck-fe`. Los PDF nuevos enlazan a `/verificar/[id]?hash=…`. Conserva `Certificates__PublicBaseUrl` con la base pública del API. Se usa para el QR de respaldo que abre el JSON si falta `Certificates__FrontendBaseUrl`. Los PDF ya emitidos conservan sus bytes y el destino original. [PR #18 del API](https://github.com/EAVicioso/autocheck-api/pull/18)

En **autocheck-fe**, `AUTOCHECK_API_URL` indica la base del API que usa el servidor para la consulta anónima con el mismo ID y hash. La activación solo requiere configuración del API y no necesita migraciones.

## Verificación

```sh
npm run contract:check
npm run lint
npm run typecheck
npm run build
npm run test:unit
npx playwright install chromium
npm run test:e2e
```

El modo rápido de Playwright ejecuta el build de producción con un doble HTTP. Para regenerar el contrato usa `npm run contract:generate`. Consulta [AGENTS.md](AGENTS.md) para las reglas de trabajo y el estado de Stitch.

## E2E con la API real

[Frontend CI](.github/workflows/ci.yml) resuelve el SHA de `autocheck-api/main` una vez por ejecución y lo registra en el resumen. Todas las particiones prueban ese mismo commit con proveedores y certificados de prueba. El SHA puede adelantarse a producción. Si una pantalla depende de una API nueva, confirma primero el despliegue del backend y luego integra el frontend.

| Criterios | Evidencia actual |
| --- | --- |
| PA-01/02/11 | Navegador para registro, login, salida y rechazo de portales. HTTP para bloqueo y permisos de usuarios. |
| PA-03/04/12 | Navegador para crear vehículo, elegir horario, pagar, consultar y cancelar una cita. HTTP para disponibilidad, retención e idempotencia. El doble HTTP controla la pérdida de respuesta, el conflicto de horario y los estados terminales del pago. |
| PA-05/06/07/10 | HTTP para inspección, historial, emisión y PDF. Navegador para QR público. Los recorridos de inspección e historial requieren pantallas conectadas. |
| PA-08/09/11/12/13 | Navegador para reportes, asistencia, usuarios, centros y auditoría. Las pruebas rápidas controlan el reloj y el transporte con datos sintéticos. La suite con .NET verifica las lecturas y el flujo de asistencia. |

Los puertos locales se pueden ajustar con AUTOCHECK_E2E_FRONTEND_PORT y AUTOCHECK_E2E_BACKEND_PORT si ya hay otro entorno en ejecución.

Con Docker activo, coloca el checkout del backend en `.ci/autocheck-api` o ajusta `AUTOCHECK_API_CHECKOUT`. Desde la raíz, en PowerShell:

```powershell
docker compose -f docker-compose.e2e.yml up --build -d
curl.exe --fail --retry 60 --retry-all-errors --retry-delay 2 http://127.0.0.1:3401/health/ready
curl.exe --insecure --fail --retry 60 --retry-all-errors --retry-delay 2 https://127.0.0.1:3400/
npx playwright install chromium webkit
$env:AUTOCHECK_E2E_FULLSTACK = "1"
npx playwright test
Remove-Item Env:AUTOCHECK_E2E_FULLSTACK
docker compose -f docker-compose.e2e.yml down --volumes
```

PostgreSQL recibe migraciones del Dockerfile del backend y un seed local. Los tests de flujo que carecen de UI usan el cliente HTTP de Playwright contra la API real. Los fixtures de SRS identifican los límites faltantes de automatizar con el reloj real del backend.

## Reinspección desde el historial

El historial puede enlazar a `/ciudadano/citas/nueva?inspeccionAnteriorId=<id>`. El asistente consulta el rechazo y selecciona su vehículo activo. Si el historial también envía `vehiculo=<id>`, debe coincidir con el vehículo de la inspección.
