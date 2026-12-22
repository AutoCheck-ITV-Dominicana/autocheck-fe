# Correo de autenticación de AutoCheck

## Configuración de Supabase Auth

1. En **Authentication → URL Configuration**, fija **Site URL** al origen HTTPS canónico del portal, por ejemplo `https://autocheck-fe-chi.vercel.app` si ese es el origen del despliegue. Configura `AUTOCHECK_APP_ORIGIN` con el mismo origen cuando haya un proxy. Usa proyectos aislados para enlaces de entornos locales y de pruebas.
2. En **Redirect URLs**, permite `<origen>/auth/confirmar-correo` para `emailRedirectTo` del reenvío y `<origen>/auth/callback` para enlaces de recuperación. En despliegues adicionales, agrega sus URL exactas. El reenvío calcula `emailRedirectTo` en el servidor. La API actual inicia el alta y la recuperación usando Site URL como origen de sus plantillas.
3. Habilita **Confirm email** y configura SMTP de Supabase Auth. En el frontend de Vercel, define `NEXT_PUBLIC_SUPABASE_URL` y `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` del mismo proyecto que usa la API. La confirmación y el reenvío usan esa clave publicable desde el servidor. `AUTOCHECK_SUPABASE_AUTH_URL` permite una dirección interna para Auth en un entorno aislado.
4. Publica las dos plantillas siguientes. Configura estos recorridos para excluir las consultas de los registros de acceso del proxy, Vercel y observabilidad, y deshabilita el seguimiento de clics en los correos de Auth.

Consulta la documentación de Supabase. [URL permitidas](https://supabase.com/docs/guides/auth/redirect-urls), [plantillas](https://supabase.com/docs/guides/auth/auth-email-templates), [reenvío](https://supabase.com/docs/reference/javascript/auth-resend), [SMTP](https://supabase.com/docs/guides/auth/auth-smtp).

### Confirmar registro

Asunto **Confirma tu correo en AutoCheck**

```html
<html lang="es">
  <body>
    <h1>Confirma tu correo</h1>
    <p>Confirma esta dirección para iniciar sesión en AutoCheck.</p>
    <p><a href="{{ .SiteURL }}/auth/confirmar-correo?type=email&amp;token_hash={{ .TokenHash }}">Confirmar correo</a></p>
    <p>Si no solicitaste esta cuenta, puedes ignorar este mensaje.</p>
  </body>
</html>
```

### Restablecer contraseña

Asunto **Cambia tu contraseña de AutoCheck**

```html
<html lang="es">
  <body>
    <h1>Cambia tu contraseña</h1>
    <p>Abre el enlace para crear una nueva contraseña de AutoCheck.</p>
    <p><a href="{{ .SiteURL }}/auth/callback?type=recovery&amp;token_hash={{ .TokenHash }}">Cambiar contraseña</a></p>
    <p>Si no solicitaste el cambio, puedes ignorar este mensaje.</p>
  </body>
</html>
```

## Comportamiento y contratos

- **CU-01 / PA-01 / RS-09.** El alta mantiene `POST /api/auth/registro` con `correo`, `contrasena`, `nombre` y `cedula` en formato `XXX-XXXXXXX-X`. El portal revisa formato, dígito de cédula, contraseña y DNS del dominio antes del alta. El DNS contempla MX nulo y la entrega implícita por registros A/AAAA. Un fallo transitorio de DNS deja que Auth intente la entrega. `CORREO_EXISTENTE` y `CEDULA_EXISTENTE` conservan sus mensajes de campo.
- **CU-02 / PA-02 / RS-11.** El callback confirma el correo con Supabase y redirige a `/verificar-correo`. La tarjeta ofrece inicio de sesión o reenvío. El acceso al portal sigue usando `POST /api/auth/login` y `GET /api/usuarios/me` con la sesión registrada por AutoCheck.
- **IS-04 / RS-09 / RS-11.** Con `AUTOCHECK_AUTH_DIRECT_PASSWORD_CHANGE=1`, el perfil envía `{ contrasenaActual, nuevaContrasena }` a `POST /api/auth/cambio-contrasena` usando la sesión ciudadana. Al recibir 204 borra las cookies y vuelve al login. Con la opción deshabilitada, el perfil solicita el cambio al correo obtenido del perfil activo mediante `POST /api/auth/recuperacion`. El callback, incluidos los enlaces existentes de la forma `/restablecimiento?TokenHash=…`, guarda temporalmente el código en una cookie HttpOnly y abre `/restablecimiento` con la URL limpia. La API recibe `{ token, nuevaContrasena }` en `POST /api/auth/restablecimiento`, canjea el código, cambia la contraseña y revoca las sesiones anteriores. Los enlaces emitidos para un dominio incorrecto requieren un reenvío después de corregir Site URL.
- **IU-01 / RS-02.** `POST /api/vehiculos` y `PATCH /api/vehiculos/{id}` mantienen un año entero e identificadores de modelo y color. El portal admite un mínimo configurable con piso de 1900 y un máximo igual al año civil de Santo Domingo más `AUTOCHECK_VEHICLE_YEAR_OFFSET` (1 por defecto), limitado a 2100 por la API. Una edición puede conservar el año existente fuera del intervalo configurado. Las listas usan los endpoints paginados de catálogos.

## Despliegue coordinado

El [PR #29 de la API](https://github.com/EAVicioso/autocheck-api/pull/29) se integró en `33e5df9`. Despliega esa versión o posterior antes de activar el cambio directo. Conserva el enlace por correo como contingencia. La contraseña actual admite claves anteriores a la política nueva. La API cuenta los intentos fallidos y las cuentas sin verificar para el bloqueo de 15 minutos al quinto intento.

Publica las plantillas de esta guía con el frontend. Alinea `AUTOCHECK_VEHICLE_YEAR_OFFSET` con `Vehicles__MaxFutureYearOffset`. La API verifica el año también al editar vehículos existentes.

Verifica el envío real y ambos enlaces con un buzón desechable después de publicar las plantillas.
