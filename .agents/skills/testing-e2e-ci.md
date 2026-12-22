# Pruebas y CI

Ejecuta desde la raíz `npm ci`, `npx next typegen`, `npx tsc --noEmit`, `npx eslint . --max-warnings=0`, `npm run test:unit` y `npm run build`. Agrega Vitest y RTL co-localizados para todo feature o fix. Actualiza E2E según PA-01 a PA-13. Usa fixtures, reloj controlado cuando proceda, proveedores aislados y datos sintéticos. Prohíbe tests vacíos, supresiones de lint/tipado y claims de aceptación sin evidencia.

- `npm run test:e2e` ejecuta la suite rápida con HTTP simulado. El modo `AUTOCHECK_E2E_FULLSTACK=1` conecta Next a la API .NET real con Compose. Prueba UI con Chromium, WebKit móvil y Chromium en tableta táctil. Los casos de negocio sin pantalla se prueban por Playwright APIRequestContext.
- Usa la [matriz de trazabilidad](../memories/traceability-matrix.md) y el [backlog QA](../tasks/99-qa-pa-e2e-matrix.md) para seleccionar escenarios, vectores y evidencia.
- El job `resolve-api` obtiene el SHA de la rama pública `main` una vez por ejecución. Cada partición de E2E usa ese SHA sin PAT. Nunca ejecuta el job con credenciales en PRs de forks. Consulta la matriz de evidencia de navegador y HTTP en [README.md](../../README.md#e2e-con-la-api-real). Los fallos adjuntan diagnósticos de Compose.
- Aísla puertos, PostgreSQL, Mongo y dobles de Supabase Auth, SMTP y Gemini. El SMTP del backend actual reemplaza la integración directa con SendGrid. Configura firma PDF efímera. Verifica la matriz y los logs antes de declarar éxito full-stack. Cierra el stack con `docker compose -f docker-compose.e2e.yml down --volumes`.
