import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import { limits } from "./fixtures/srs";
import { loginPage } from "./fixtures/fullstack";

const app = "http://127.0.0.1:" + (process.env.AUTOCHECK_E2E_FRONTEND_PORT ?? "3400");
const api = "http://127.0.0.1:" + (process.env.AUTOCHECK_E2E_BACKEND_PORT ?? "3401");
const certificateId = "00000000-0000-4000-8000-000000000002";
const missingCertificateId = "00000000-0000-4000-8000-000000000003";

test("comprueba la API configurada desde el servidor de Next", async ({ request }) => {
  const response = await request.get("/api/health/backend");
  expect(response.status()).toBe(200);
  expect(response.headers()["cache-control"]).toBe("no-store");
  expect(await response.json()).toEqual({ status: "ready" });
});

test("IH-01 / RS-02 mantiene visible la navegación pública y el catálogo de demostración", async ({ page }, info) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.route("https://maps.google.com/**", route => route.fulfill({ body: "Mapa de prueba" }));
  await page.goto("/");
  const nav = page.getByRole("navigation", { name: "Acceso público" });
  const centers = nav.getByRole("link", { name: "Centros", exact: true });
  await expect(page.getByText(/Catálogo de demostración/)).toBeVisible();
  for (const width of [390, 768, 1024, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    await centers.focus();
    await expect(centers).toBeFocused();
    expect((await centers.boundingBox())?.height).toBeGreaterThanOrEqual(44);
    const viewport = await page.evaluate(() => ({
      content: document.documentElement.scrollWidth,
      available: document.documentElement.clientWidth,
    }));
    expect(viewport.content, `Portada a ${width}px`).toBeLessThanOrEqual(viewport.available);
    await info.attach(`portada-${width}`, { body: await page.screenshot(), contentType: "image/png" });
  }
  await page.setViewportSize({ width: 390, height: 844 });
  await page.getByRole("link", { name: "Registrarme", exact: true }).focus();
  await page.keyboard.press("Tab");
  await expect(nav.getByRole("link", { name: "Inicio", exact: true })).toBeFocused();
  await centers.press("Enter");
  await expect(page).toHaveURL(/#centros$/);
  await expect(centers).toHaveAttribute("aria-current", "location");
  await expect(page.getByTitle(/Mapa de Google Maps/)).toHaveAttribute("sandbox", /allow-scripts/);
  await expect(page.getByRole("contentinfo").getByRole("link", { name: "Portal de soporte" })).toHaveAttribute("href", "/ciudadano/soporte");
});

async function login(page: Page, account: string) {
  await page.goto("/login");
  await page.getByLabel("Correo electrónico").filter({ visible: true }).fill(account + "@example.invalid");
  await page.getByLabel("Contraseña", { exact: true }).filter({ visible: true }).fill("Fixture123");
  await page.getByRole("button", { name: "Iniciar sesión" }).click();
}

async function accessCookie(page: Page) {
  const cookies = await page.context().cookies();
  const cookie = cookies.find(({ name }) => name === "__Host-autocheck-access");
  expect(cookie).toMatchObject({ httpOnly: true, secure: true, sameSite: "Lax" });
  return cookie!.value;
}

async function setSessionClock(page: Page, accessToken: string, data: { inactiveMs?: number; expireJwt?: boolean }) {
  const status = await page.request.post(api + "/__fixture/session", {
    headers: { Authorization: "Bearer " + accessToken }, data,
  });
  expect(status.ok()).toBe(true);
  return status.json();
}

test("landing, alta, recuperación y restablecimiento ejecutan el esqueleto", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { name: "AutoCheck" })).toBeVisible();
  await page.keyboard.press("Tab");
  await expect(page.getByRole("link", { name: "Ir al contenido principal" })).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(page.getByRole("main")).toBeFocused();
  await expect(page.getByRole("button", { name: "Enviar consulta" })).toHaveCount(0);
  await page.getByRole("link", { name: "Registrarme" }).click();
  await page.getByLabel("Nombre").filter({ visible: true }).fill("Fixture");
  await page.getByLabel("Cédula", { exact: true }).fill("90000001009");
  await page.getByRole("button", { name: "Continuar" }).click();
  await page.getByLabel("Correo electrónico").filter({ visible: true }).fill("autocheck-fixture@gmail.com");
  await page.getByLabel("Contraseña", { exact: true }).filter({ visible: true }).fill("Áññññññ1!");
  await page.getByRole("button", { name: "Registrarme" }).click();
  await expect(page.getByText("Confirma tu correo para iniciar sesión.")).toBeVisible();

  await page.goto("/recuperacion");
  await page.getByLabel("Correo electrónico").filter({ visible: true }).fill("nuevo@example.invalid");
  await page.getByRole("button", { name: "Solicitar recuperación" }).click();
  await expect(page.getByText("Si la cuenta existe, recibirás instrucciones de recuperación.")).toBeVisible();

  const reset = await page.goto("/auth/callback?type=recovery&token_hash=fixture");
  expect(reset?.status()).toBe(200);
  await expect(page).toHaveURL("/restablecimiento");
  await expect(page.locator('input[name="token"]')).toHaveCount(0);
  await page.getByLabel("Nueva contraseña").filter({ visible: true }).fill("Áññññññ1!");
  await page.getByRole("button", { name: "Restablecer contraseña" }).click();
  await expect(page.getByText("Contraseña restablecida. Inicia sesión de nuevo.")).toBeVisible();
  await expect(page).toHaveURL("/restablecimiento");
});

test("el portal fija el lateral al borde y conserva el menú compacto a 390 y 768 px", async ({ page }) => {
  await login(page, "ciudadano");
  await expect(page).toHaveURL("/ciudadano");
  for (const width of [390, 768, 1024, 1440, 1920]) {
    await page.setViewportSize({ width, height: 900 });
    const header = page.getByRole("banner");
    const nav = page.getByRole("navigation", { name: "Portal" });
    const menu = page.getByRole("button", { name: "Menú del portal" });
    const documentWidth = await page.evaluate(() => document.documentElement.clientWidth);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(documentWidth);
    if (width < 1024) {
      await expect(menu).toBeVisible();
      await menu.click();
      await expect(nav).toBeVisible();
      await menu.press("Escape");
      await expect(menu).toBeFocused();
      continue;
    }
    await expect(menu).toBeHidden();
    const lateral = (await nav.boundingBox())!;
    const topbar = (await header.boundingBox())!;
    const main = (await page.getByRole("main").boundingBox())!;
    expect(lateral.x).toBe(0);
    expect(topbar.x).toBe(0);
    expect(topbar.width).toBeCloseTo(documentWidth, 0);
    expect(main.width).toBeLessThanOrEqual(1280);
    if (width <= 1440) {
      expect(main.x - lateral.width).toBeCloseTo(documentWidth - main.x - main.width, 0);
    }
  }
});

test("distingue correo pendiente de credenciales incorrectas y permite reenviar el enlace", async ({ page }) => {
  await login(page, "pendiente");
  await expect(page.getByRole("main").getByRole("alert")).toHaveText("El correo aun no ha sido verificado");
  await expect(page.getByText("Detalle privado de login")).toHaveCount(0);
  await expect(page.getByLabel("Correo para confirmación")).toHaveValue("pendiente@example.invalid");
  await page.getByRole("button", { name: "Reenviar correo de verificación" }).click();
  await expect(page.getByText("Si tu cuenta está pendiente de confirmación, recibirás un nuevo enlace.")).toBeVisible();
  await page.getByLabel("Contraseña", { exact: true }).filter({ visible: true }).fill("Incorrecta1!");
  await page.getByRole("button", { name: "Iniciar sesión" }).click();
  await expect(page.getByRole("main").getByRole("alert")).toHaveText("Correo o contraseña incorrectos.");
  await expect(page.getByLabel("Correo para confirmación")).toHaveCount(0);
});

test("las rutas de correo muestran confirmación, enlace vencido y contingencia sin 404", async ({ page }) => {
  const verified = await page.goto("/auth/confirmar-correo?type=email&token_hash=fixture-confirmation");
  expect(verified?.status()).toBe(200);
  await expect(page).toHaveURL("/verificar-correo?estado=confirmado");
  await expect(page.getByRole("heading", { name: "Correo verificado" })).toBeVisible();
  expect(await verified?.text()).not.toContain("fixture-provider-access");
  await page.getByRole("link", { name: "Iniciar sesión" }).click();
  await expect(page).toHaveURL("/login");

  const expired = await page.goto("/auth/callback?type=email&token_hash=fixture-expired");
  expect(expired?.status()).toBe(200);
  await expect(page.getByRole("main").getByRole("alert")).toHaveText("El enlace es inválido o venció.");
  await expect(page.getByText("Detalle privado del proveedor")).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Reenviar correo de verificación" })).toBeVisible();

  const offline = await page.goto("/auth/confirmar-correo?type=email&token_hash=service-offline");
  expect(offline?.status()).toBe(200);
  await expect(page.getByRole("main").getByRole("alert")).toContainText("No se pudo confirmar tu correo.");
});

test("protege el inicio de cambio desde el perfil y conserva un enlace de recuperación legado", async ({ page }) => {
  const attempt = () => page.request.post("/api/session/cambiar-contrasena", {
    headers: { Origin: app },
  });
  expect((await attempt()).status()).toBe(401);
  await login(page, "ciudadano");
  await expect(page).toHaveURL("/ciudadano");
  await page.goto("/ciudadano/perfil/seguridad");
  await expect(page.getByRole("heading", { name: "Cambiar contraseña" })).toBeVisible();
  await page.getByText("Cambiar por correo", { exact: true }).click();
  await page.getByRole("button", { name: "Enviar enlace de cambio" }).click();
  await expect(page.getByText("Revisa tu correo. Te enviamos un enlace para cambiar tu contraseña.")).toBeVisible();

  const legacy = await page.goto("/restablecimiento?TokenHash=fixture-expired");
  expect(legacy?.status()).toBe(200);
  await expect(page).toHaveURL("/restablecimiento");
  expect(await legacy?.text()).not.toContain("fixture-expired");
  await page.getByLabel("Nueva contraseña").filter({ visible: true }).fill("Nueva12!");
  await page.getByRole("button", { name: "Restablecer contraseña" }).click();
  await expect(page.getByRole("main").getByRole("alert")).toContainText("El enlace es inválido o venció.");
  await expect(page.getByRole("link", { name: "Solicitar un nuevo enlace" })).toBeVisible();
  await expect(page.getByText("Detalle privado de recuperación")).toHaveCount(0);
});

test("el cambio directo exige sesión ciudadana y permite ingresar con la nueva contraseña", async ({ page, request }) => {
  expect((await request.post(api + "/__fixture/password-change")).status()).toBe(204);
  const attempt = () => page.request.post("/api/session/cambio-directo", {
    headers: { Origin: app }, data: { contrasenaActual: "Fixture123", nuevaContrasena: "CambioE2e1!" },
  });
  expect((await attempt()).status()).toBe(401);
  await login(page, "admin");
  await expect(page).toHaveURL("/admin");
  expect((await attempt()).status()).toBe(403);
  await page.context().clearCookies();

  await login(page, "cambio-e2e");
  await expect(page).toHaveURL("/ciudadano");
  await page.goto("/ciudadano/perfil/seguridad");
  const current = page.getByLabel("Contraseña actual", { exact: true }).filter({ visible: true });
  await current.fill("Erronea123");
  await page.getByLabel("Nueva contraseña").filter({ visible: true }).fill("CambioE2e1!");
  await page.getByRole("button", { name: "Guardar contraseña" }).click();
  await expect(page.getByText("La contraseña actual es incorrecta.")).toBeVisible();
  await current.fill("Fixture123");
  await page.getByRole("button", { name: "Guardar contraseña" }).click();
  await expect(page).toHaveURL("/login?contrasena=cambiada");
  await expect(page.getByText("Contraseña actualizada. Inicia sesión de nuevo.").filter({ visible: true })).toBeVisible();
  expect((await page.context().cookies()).some(({ name }) => name === "__Host-autocheck-access")).toBe(false);

  await page.getByLabel("Correo electrónico").filter({ visible: true }).fill("cambio-e2e@example.invalid");
  await page.getByLabel("Contraseña", { exact: true }).filter({ visible: true }).fill("Fixture123");
  await page.getByRole("button", { name: "Iniciar sesión" }).click();
  await expect(page.getByRole("main").getByRole("alert")).toHaveText("Correo o contraseña incorrectos.");
  await page.getByLabel("Contraseña", { exact: true }).filter({ visible: true }).fill("CambioE2e1!");
  await page.getByRole("button", { name: "Iniciar sesión" }).click();
  await expect(page).toHaveURL("/ciudadano");
});

test("el registro admite teclado, objetivos táctiles y WCAG AA en cuatro anchos", async ({ page }) => {
  test.setTimeout(60_000);
  const scan = async () => {
    const result = await new AxeBuilder({ page }).include("main")
      .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"]).analyze();
    expect(result.violations).toEqual([]);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(page.viewportSize()!.width);
  };
  for (const width of [390, 768, 1024, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    await page.goto("/registro");
    await page.getByLabel("Nombre", { exact: true }).fill("Ciudadano de prueba");
    await page.getByLabel("Cédula", { exact: true }).fill("90000001009");
    const cedula = page.getByLabel("Cédula", { exact: true });
    const next = page.getByRole("button", { name: "Continuar" });
    for (const control of [cedula, next]) {
      expect((await control.boundingBox())?.height).toBeGreaterThanOrEqual(44);
      expect((await control.boundingBox())?.width).toBeGreaterThanOrEqual(44);
    }
    await scan();
    await expect(cedula).toBeFocused();
    await page.keyboard.press("Tab");
    await expect(next).toBeFocused();
    await page.keyboard.press("Enter");
    await expect(page.getByRole("heading", { name: "Datos de acceso" })).toBeFocused();
    await scan();
    const back = page.getByRole("button", { name: "Atrás", exact: true });
    const submit = page.getByRole("button", { name: "Registrarme", exact: true });
    for (const control of [back, submit]) {
      expect((await control.boundingBox())?.height).toBeGreaterThanOrEqual(44);
      expect((await control.boundingBox())?.width).toBeGreaterThanOrEqual(44);
    }
    await back.press("Enter");
    await expect(page.getByRole("heading", { name: "Datos personales" })).toBeFocused();
    await expect(page.getByLabel("Cédula", { exact: true })).toHaveValue("900-0000100-9");
  }
});

test("perfil legado y edición mantienen accesibilidad en cuatro anchos", async ({ page }) => {
  test.setTimeout(60_000);
  await login(page, "ciudadano");
  await expect(page).toHaveURL("/ciudadano");
  for (const width of [390, 768, 1024, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    await page.goto("/ciudadano/perfil");
    const cedula = page.getByText("Cédula", { exact: true });
    await expect(cedula.locator("..").getByRole("definition")).toHaveText("Sin registrar");
    for (const [role, name] of [
      ["link", "Editar perfil"], ["button", "Guardar perfil"],
    ] as const) {
      const control = page.getByRole(role, { name, exact: true });
      expect((await control.boundingBox())?.height).toBeGreaterThanOrEqual(44);
      expect((await control.boundingBox())?.width).toBeGreaterThanOrEqual(44);
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
      const result = await new AxeBuilder({ page }).include("main")
        .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"]).analyze();
      expect(result.violations).toEqual([]);
      if (role === "link") await control.press("Enter");
    }
    const back = page.getByRole("link", { name: "Volver al perfil" });
    expect((await back.boundingBox())?.height).toBeGreaterThanOrEqual(44);
    expect((await back.boundingBox())?.width).toBeGreaterThanOrEqual(44);
    await back.press("Enter");
    await expect(page.getByRole("heading", { name: "Mi perfil", exact: true })).toBeVisible();
  }
});

test("el login de la matriz espera Retry-After ante la cuota HTTP", async ({ page }) => {
  const attempts: number[] = [];
  await page.route("**/api/session/login", async (route) => {
    attempts.push(performance.now());
    if (attempts.length > 1) return route.continue();
    await route.fulfill({ status: 429, headers: { "Retry-After": "1" },
      json: { codigo: "SOLICITUD_RECHAZADA" } });
  });
  await loginPage(page, { correo: "ciudadano@example.invalid", contrasena: "Fixture123" }, true);
  await expect(page).toHaveURL("/ciudadano");
  expect(attempts).toHaveLength(2);
  expect(attempts[1] - attempts[0]).toBeGreaterThanOrEqual(1_000);
});

test("cada entrada protegida exige sesión ante acceso directo", async ({ page }) => {
  for (const path of ["/ciudadano", "/inspector", "/admin"]) {
    await page.goto(path);
    await expect(page).toHaveURL("/login");
    await expect(page.getByRole("heading", { name: "Iniciar sesión" })).toBeVisible();
  }
});

for (const { account, path, heading, rol, permisos, centroId } of [
  { account: "ciudadano", path: "/ciudadano", heading: "Área ciudadana", rol: "Ciudadano", permisos: [], centroId: null },
  { account: "inspector", path: "/inspector", heading: "Área de inspección", rol: "Inspector", permisos: [], centroId: "10000000-0000-4000-8000-000000000001" },
  { account: "admin", path: "/admin", heading: "Área administrativa", rol: "Administrador", permisos: ["auditoria.consultar", "centros.gestionar", "usuarios.gestionar"], centroId: null },
]) {
  test("el perfil " + rol + " accede a su área y se rechaza otra", async ({ page }) => {
    await login(page, account);
    await expect(page).toHaveURL(path);
    await expect(page.getByRole("heading", { name: heading })).toBeVisible();
    await accessCookie(page);
    const profile = await page.request.post("/api/session/perfil", { headers: { Origin: app } });
    const dto = await profile.json();
    expect(dto).toMatchObject({ rol, permisos, centroId });
    expect(Object.keys(dto).sort()).toEqual(["centroId", "id", "permisos", "rol"]);
    const other = path === "/admin" ? "/inspector" : "/admin";
    await page.goto(other);
    await expect(page.getByText("Página no disponible")).toBeVisible();
    await expect(page.getByRole("heading", { name: other === "/admin" ? "Área administrativa" : "Área de inspección" })).toHaveCount(0);
  });
}

test("deduplica dos refresh simultáneos y el polling no registra actividad", async ({ page }) => {
  await page.clock.install();
  await login(page, "ciudadano");
  await expect(page.getByRole("heading", { name: "Área ciudadana" })).toBeVisible();
  const stale = await accessCookie(page);
  await setSessionClock(page, stale, { inactiveMs: limits.inactivitySeconds[0] * 1000, expireJwt: true });
  const callProfile = () => page.request.post("/api/session/perfil", { headers: { Origin: app } });
  const responses = await Promise.all([callProfile(), callProfile()]);
  expect(responses.map((response) => response.status())).toEqual([200, 200]);
  const access = await accessCookie(page);
  expect(access).not.toBe(stale);
  expect(await setSessionClock(page, access, {})).toMatchObject({ refreshes: 1, activity: 0 });
  await expect(page.getByRole("button", { name: "Abrir asistencia" })).toBeVisible();

  await setSessionClock(page, access, { inactiveMs: limits.inactivitySeconds[1] * 1000 });
  await page.clock.fastForward(60_001);
  await expect(page).toHaveURL("/sesion-expirada");
  await expect(page.getByRole("button", { name: "Abrir asistencia" })).toHaveCount(0);
  expect((await page.context().cookies()).some(({ name }) => name === "__Host-autocheck-refresh")).toBe(false);
  expect(await setSessionClock(page, access, {})).toMatchObject({ refreshes: 1, activity: 0 });
});

test("un canje tardío con cookies antiguas conserva la sesión renovada", async ({ page }) => {
  await login(page, "ciudadano");
  await expect(page.getByRole("button", { name: "Abrir asistencia" })).toBeVisible();
  const access = await accessCookie(page);
  const oldCookies = (await page.context().cookies())
    .filter(({ name }) => name.startsWith("__Host-autocheck-"))
    .map(({ name, value }) => name + "=" + value).join("; ");
  await setSessionClock(page, access, { expireJwt: true });

  const current = await page.request.post("/api/session/perfil", { headers: { Origin: app } });
  expect(current.status()).toBe(200);
  const rotated = await accessCookie(page);
  expect(rotated).not.toBe(access);

  const late = await page.request.post("/api/session/perfil", { headers: { Origin: app, Cookie: oldCookies } });
  expect(late.status()).toBe(401);
  expect(late.headers()["set-cookie"]).toBeUndefined();
  expect(await accessCookie(page)).toBe(rotated);
  expect((await page.request.post("/api/session/perfil", { headers: { Origin: app } })).status()).toBe(200);
  expect(await setSessionClock(page, rotated, {})).toMatchObject({ refreshes: 1 });
});

test("la primera interacción tras vencer el JWT registra actividad de la sesión renovada", async ({ page }) => {
  await login(page, "ciudadano");
  const launcher = page.getByRole("button", { name: "Abrir asistencia" });
  await expect(launcher).toBeVisible();
  const stale = await accessCookie(page);
  await setSessionClock(page, stale, { inactiveMs: limits.inactivitySeconds[0] * 1000, expireJwt: true });

  const reported = page.waitForResponse((response) => response.url().endsWith("/api/session/actividad"));
  await launcher.press("Shift");
  expect((await reported).status()).toBe(204);
  const rotated = await accessCookie(page);
  expect(rotated).not.toBe(stale);
  expect(await setSessionClock(page, rotated, {})).toMatchObject({ refreshes: 1, activity: 1 });
});

test("una actividad expirada devuelve el error sin modificar las cookies", async ({ page }) => {
  await login(page, "ciudadano");
  await expect(page.getByRole("button", { name: "Abrir asistencia" })).toBeVisible();
  const access = await accessCookie(page);
  await setSessionClock(page, access, { inactiveMs: limits.inactivitySeconds[1] * 1000 });

  const activity = await page.request.post("/api/session/actividad", { headers: { Origin: app } });
  expect(activity.status()).toBe(401);
  expect(await activity.json()).toMatchObject({ codigo: "SESION_EXPIRADA" });
  expect(activity.headers()["set-cookie"]).toBeUndefined();
  await page.goto("/ciudadano");
  await expect(page).toHaveURL("/sesion-expirada");
});

test("el BFF rechaza CSRF y logout revoca y elimina cookies", async ({ page }) => {
  await login(page, "ciudadano");
  await expect(page).toHaveURL("/ciudadano");
  const access = await accessCookie(page);
  const rejected = await page.request.post("/api/session/logout", { headers: { Origin: "http://otro.example.invalid" } });
  expect(rejected.status()).toBe(403);
  await page.getByRole("button", { name: "Cerrar sesión" }).click();
  await expect(page).toHaveURL("/login");
  expect((await page.context().cookies()).some(({ name }) => name.startsWith("__Host-autocheck-"))).toBe(false);
  expect(await setSessionClock(page, access, {})).toMatchObject({ revoked: true });
});

test("una visita directa renueva el JWT sin registrar actividad", async ({ page }) => {
  await login(page, "inspector");
  await expect(page.getByRole("heading", { name: "Área de inspección" })).toBeVisible();
  const stale = await accessCookie(page);
  await setSessionClock(page, stale, { expireJwt: true });
  await page.goto("/inspector");
  await expect(page.getByRole("heading", { name: "Área de inspección" })).toBeVisible();
  const access = await accessCookie(page);
  expect(access).not.toBe(stale);
  expect(await setSessionClock(page, access, {})).toMatchObject({ refreshes: 1, activity: 0 });
});

test("conserva el hash del QR y maneja 200, 404 y 409", async ({ page }) => {
  await login(page, "ciudadano");
  await expect(page).toHaveURL("/ciudadano");
  const hash = "a".repeat(64);
  const verification = page.getByRole("main");
  await page.goto("/verificar/" + certificateId + "?hash=" + hash);
  await expect(page).toHaveURL("/verificar/" + certificateId + "?hash=" + hash);
  await expect(verification.getByText("Centro de prueba")).toBeVisible();
  await expect(verification.locator("dd")).toHaveText([certificateId, /Santo Domingo/, "Centro de prueba", "Aprobado"]);
  await expect(verification.locator("time")).toHaveAttribute("datetime", "2026-11-24T04:00:00Z");
  await expect(page.getByText("Dato interno de fixture")).toHaveCount(0);
  await page.goto("/verificar/" + missingCertificateId + "?hash=" + hash);
  await expect(verification.getByText("Certificado no encontrado")).toBeVisible();
  await page.goto("/verificar/" + certificateId + "?hash=invalido");
  await expect(verification.getByText("Integridad no válida")).toBeVisible();
  await page.goto("/verificar/" + certificateId + "?hash=" + "b".repeat(64));
  await expect(verification.getByText("No se pudo verificar el certificado.")).toBeVisible();
});

test("asistencia conserva la consulta después de renovar un JWT y exige reintento explícito", async ({ page }) => {
  await login(page, "ciudadano");
  await expect(page.getByRole("heading", { name: "Área ciudadana" })).toBeVisible();
  await page.getByRole("button", { name: "Abrir asistencia" }).click();
  const widget = page.getByRole("dialog", { name: "Asistente de AutoCheck" });
  await widget.getByRole("textbox", { name: "Consulta" }).fill("Consulta conservada");
  const stale = await accessCookie(page);
  await setSessionClock(page, stale, { expireJwt: true });
  let attempts = 0;
  page.on("request", (request) => {
    if (request.method() === "POST" && request.url().endsWith("/api/asistencia")) attempts++;
  });
  await widget.locator("form").evaluate((form: HTMLFormElement) => form.requestSubmit());
  await expect(widget.getByText("Sesión verificada. Puedes reintentar la consulta.")).toBeVisible();
  await expect(page).toHaveURL("/ciudadano");
  await expect(widget.getByRole("textbox")).toHaveValue("Consulta conservada");
  expect(await accessCookie(page)).not.toBe(stale);
  expect(attempts).toBe(1);
  await widget.getByRole("button", { name: "Reintentar consulta" }).click();
  await expect(widget.getByText("Respuesta de prueba.")).toBeVisible();
  expect(attempts).toBe(2);
});

test("asistencia elimina cookies si el perfil confirma que la sesión expiró", async ({ page }) => {
  await login(page, "ciudadano");
  await expect(page.getByRole("heading", { name: "Área ciudadana" })).toBeVisible();
  await page.getByRole("button", { name: "Abrir asistencia" }).click();
  const widget = page.getByRole("dialog", { name: "Asistente de AutoCheck" });
  await widget.getByRole("textbox", { name: "Consulta" }).fill("Consulta sin sesión");
  await setSessionClock(page, await accessCookie(page), { inactiveMs: limits.inactivitySeconds[1] * 1000 });
  const profile = page.waitForResponse((response) => response.url().endsWith("/api/session/perfil") && response.status() === 401);
  await widget.locator("form").evaluate((form: HTMLFormElement) => form.requestSubmit());
  await profile;
  await expect(page).toHaveURL("/sesion-expirada");
  await expect.poll(async () => (await page.context().cookies()).filter(({ name }) => name.startsWith("__Host-autocheck-")).length).toBe(0);
});

test("asistencia muestra la contingencia y cabe en el ancho móvil del esqueleto", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await login(page, "inspector");
  await expect(page).toHaveURL("/inspector");
  await page.getByRole("button", { name: "Abrir asistencia" }).click();
  const input = page.getByRole("textbox", { name: "Consulta" });
  await input.fill("Timeout");
  await input.press("Tab");
  const send = page.getByRole("button", { name: "Enviar consulta" });
  await expect(send).toBeFocused();
  await send.press("Enter");
  await expect(page.getByText("El servicio de asistencia no está disponible temporalmente. Intenta de nuevo.")).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
});
