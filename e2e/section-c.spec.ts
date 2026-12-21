import { expect, test, type Page } from "@playwright/test";
import { once } from "node:events";
import { createServer, type Server, type ServerResponse } from "node:http";
import { frontendProxy } from "./fixtures/frontend-proxy.mjs";
import { dominicanDay } from "../src/shared/dates/dominican";

const backend = "http://127.0.0.1:" + (process.env.AUTOCHECK_E2E_BACKEND_PORT ?? "3401");
const origin = "http://127.0.0.1:" + (process.env.AUTOCHECK_E2E_FRONTEND_PORT ?? "3400");
const id = (value: number) => "00000000-0000-4000-8000-" + String(value).padStart(12, "0");
const fallback = { respuesta: "El servicio de asistencia no está disponible temporalmente. Intenta de nuevo.",
  categoria: "NO_DETERMINADA", codigo: "SERVICIO_NO_DISPONIBLE" };

async function login(page: Page, account = "owner-c") {
  await page.goto("/login");
  await page.getByLabel("Correo electrónico").filter({ visible: true }).fill(account + "@example.invalid");
  await page.getByLabel("Contraseña", { exact: true }).filter({ visible: true }).fill("Fixture123");
  await page.getByRole("button", { name: "Iniciar sesión" }).click();
  const title = account === "ciudadano" ? "Área ciudadana" : account === "inspector" ? "Área de inspección" : "Área administrativa";
  await expect(page.getByRole("heading", { name: title })).toBeVisible();
}

test("PA-02 el reloj del servidor desbloquea a las 15:00 y un restablecimiento conserva el bloqueo", async ({ page, request }) => {
  const correo = "lock-c@example.invalid";
  await request.post(backend + "/__fixture/lock-clock", { data: { advanceMs: 0, reset: true } });
  const tryLogin = (contrasena: string) => request.post(backend + "/api/auth/login", { data: { correo, contrasena } });
  for (let attempt = 0; attempt < 4; attempt++) expect((await tryLogin("ClaveErrada1")).status()).toBe(401);
  expect((await tryLogin("Fixture123")).status()).toBe(200);
  for (let attempt = 0; attempt < 5; attempt++) expect((await tryLogin("ClaveErrada1")).status()).toBe(401);
  expect((await request.post(backend + "/api/auth/restablecimiento", {
    data: { token: "lock-fixture", nuevaContrasena: "Fixture456!" },
  })).status()).toBe(204);
  await request.post(backend + "/__fixture/lock-clock", { data: { advanceMs: 899_000 } });
  await page.goto("/login");
  await page.getByLabel("Correo electrónico").filter({ visible: true }).fill(correo);
  await page.getByLabel("Contraseña", { exact: true }).filter({ visible: true }).fill("Fixture456!");
  await page.getByRole("button", { name: "Iniciar sesión" }).click();
  await expect(page.getByRole("main").getByRole("alert")).toHaveText("Cuenta bloqueada. Vuelve a intentar en 1 s.");
  await request.post(backend + "/__fixture/lock-clock", { data: { advanceMs: 1000 } });
  await page.getByRole("button", { name: "Iniciar sesión" }).click();
  await expect(page.getByRole("heading", { name: "Área ciudadana" })).toBeVisible();
});

test("PA-08 a–d filtra días dominicanos y ventanas de 21 con desempate y denominador fijo", async ({ page }) => {
  await login(page);
  const report = "/admin/reportes?desde=2026-11-25&hasta=2026-11-26&centroId=" + id(1);
  await page.goto(report + "&inspectorId=" + id(21));
  const daily = page.getByRole("table", { name: "Inspecciones por día y rampa" });
  await expect(daily.getByRole("row")).toHaveCount(4);
  await expect(daily.getByRole("row").filter({ hasText: "2026-11-26" })).toContainText("50%");
  await expect(daily.getByRole("row").filter({ hasText: id(11) })).toContainText("100%");
  await expect(page.getByText(/Última actualización:/).first()).toContainText("Santo Domingo");
  await page.getByRole("link", { name: "Ver alertas" }).click();
  const table = page.getByRole("table", { name: "Ventanas con alerta" });
  const noAlerts = page.getByRole("region", { name: "Ventanas con alerta", exact: true })
    .getByRole("status").filter({ hasText: "No hay alertas para este periodo." });
  await expect(table.getByText("20 de 21")).toHaveCount(2);
  await expect(table.getByText(/95[.,]24/)).toHaveCount(2);
  await expect(page.getByText("La alerta por sí sola no prueba fraude.", { exact: false })).toBeVisible();
  const evidence = table.locator("details").first();
  await evidence.locator("summary").click();
  await expect(evidence.getByRole("listitem")).toHaveCount(21);
  await expect(evidence.getByText(id(101), { exact: true })).toBeVisible();

  await page.getByRole("textbox", { name: "ID de la rampa" }).fill(id(11));
  await page.getByRole("button", { name: "Aplicar filtros" }).click();
  await expect(table.getByText("20 de 21")).toHaveCount(1);
  await expect(table.getByText("2026-11-26")).toBeVisible();
  await page.getByRole("link", { name: "Ver reportes" }).click();
  await expect(daily.getByRole("row")).toHaveCount(2);

  await page.goto(report + "&vista=alertas&inspectorId=" + id(22));
  await expect(table).toHaveCount(0);
  await expect(noAlerts).toBeVisible();
  await page.goto(report + "&vista=alertas&inspectorId=" + id(24));
  await expect(noAlerts).toBeVisible();
  await page.goto(report + "&vista=alertas&inspectorId=" + id(23));
  await expect(table.getByText("21 de 21")).toBeVisible();
  await expect(table.getByText(/100\s*%/)).toBeVisible();
  await page.goto("/admin/reportes?desde=2000-01-01&hasta=2000-01-01");
  await expect(page.getByText("Sin datos", { exact: true }).first()).toBeVisible();
  await expect(page.getByText("NaN", { exact: true })).toHaveCount(0);
});

test("PA-08 aplica el centro del administrador local al formulario y a ambos reportes", async ({ page }) => {
  await login(page, "local-c");
  await page.goto("/admin/reportes?desde=2026-11-25&hasta=2026-11-26&centroId=" + id(2));
  const center = page.getByRole("textbox", { name: "ID del centro" });
  await expect(center).toHaveValue(id(1));
  await expect(center).toHaveAttribute("readonly", "");
  await expect(page.getByRole("table", { name: "Inspecciones por día y rampa" })).toBeVisible();
  await page.getByRole("link", { name: "Ver alertas" }).click();
  await expect(page.getByRole("table", { name: "Ventanas con alerta" })).toBeVisible();
  await page.getByRole("button", { name: "Aplicar filtros" }).click();
  await expect(page).toHaveURL((url) => url.searchParams.get("centroId") === id(1));
});

test("PA-09 a–d valida en ambas fronteras y ofrece reintento explícito después de timeout, red o JSON inválido", async ({ page }) => {
  await login(page, "ciudadano");
  await page.getByRole("button", { name: "Abrir asistencia" }).click();
  const region = page.getByRole("dialog", { name: "Asistente de AutoCheck" });
  const input = region.getByRole("textbox", { name: "Consulta" });
  await input.fill(" ".repeat(3));
  await region.getByRole("button", { name: "Enviar consulta" }).click();
  await expect(region.getByText("Escribe una consulta.")).toBeVisible();
  await input.fill("x".repeat(2001));
  await region.getByRole("button", { name: "Enviar consulta" }).click();
  await expect(region.getByText("Usa hasta 2000 caracteres.")).toBeVisible();
  for (const consulta of ["  ", "x".repeat(2001)]) {
    const result = await page.request.post("/api/asistencia", { headers: { Origin: origin }, data: { consulta } });
    expect(result.status()).toBe(400);
    expect(await result.json()).toEqual({ respuesta: expect.stringMatching(/\S/), categoria: "NO_DETERMINADA", codigo: "SOLICITUD_INVALIDA" });
  }
  const stalled = await page.request.post("/api/asistencia", { headers: { Origin: origin }, data: { consulta: "Timeout" } });
  expect(stalled.status()).toBe(503);
  expect(await stalled.json()).toEqual(fallback);
  let sent = 0;
  page.on("request", (request) => {
    if (request.method() === "POST" && request.url().endsWith("/api/asistencia")) sent++;
  });
  for (const [index, consulta] of ["Timeout", "Error de conexión", "Respuesta inválida"].entries()) {
    await input.fill(consulta);
    const response = page.waitForResponse((result) => result.url().endsWith("/api/asistencia"));
    await region.getByRole("button", { name: index ? "Reintentar consulta" : "Enviar consulta" }).click();
    const result = await response;
    expect(result.status()).toBe(503);
    expect(await result.json()).toEqual(fallback);
    const elapsed = result.request().timing().responseEnd;
    expect(elapsed).toBeGreaterThan(0);
    expect(elapsed).toBeLessThan(3000);
    await expect(region.getByRole("alert")).toHaveText(fallback.respuesta);
    expect(sent).toBe(index + 1);
  }
  await input.fill("  ¿Qué es la ITV?  ");
  const response = page.waitForResponse((result) => result.url().endsWith("/api/asistencia"));
  await region.getByRole("button", { name: "Reintentar consulta" }).click();
  expect((await response).status()).toBe(200);
  await expect(region.getByText("Respuesta de prueba.")).toBeVisible();
  await expect(region.getByText("Inspección técnica vehicular", { exact: true })).toBeVisible();
  for (const [consulta, label] of [
    ["¿Cómo consulto mis citas?", "Uso de AutoCheck"],
    ["¿Cuál es mi resultado?", "Información insuficiente"],
    ["¿Qué tiempo hará mañana?", "Fuera de alcance"],
  ]) {
    await input.fill(consulta);
    await region.getByRole("button", { name: "Enviar consulta" }).click();
    await expect(region.getByRole("status")).toContainText(label);
  }
});

test("PA-11 a–b asigna, revoca y registra el cambio de acceso", async ({ page, request }) => {
  const session = await request.post(backend + "/api/auth/login", { data: { correo: "owner-c@example.invalid", contrasena: "Fixture123" } });
  expect(session.status()).toBe(200);
  const { accessToken } = await session.json();
  const readAccess = () => request.get(backend + "/api/usuarios/" + id(21) + "/acceso", {
    headers: { Authorization: "Bearer " + accessToken },
  });
  const signIn = async (account: string) => {
    const response = await request.post(backend + "/api/auth/login", { data: { correo: account + "@example.invalid", contrasena: "Fixture123" } });
    expect(response.ok()).toBe(true);
    return { Authorization: "Bearer " + (await response.json()).accessToken };
  };
  const limited = await signIn("limited-c");
  expect((await request.patch(backend + "/api/usuarios/" + id(21) + "/acceso", {
    headers: limited, data: { rol: "Administrador", permisos: ["auditoria.consultar"], activo: true, centroId: null, version: 1 },
  })).status()).toBe(403);
  expect(await (await readAccess()).json()).toMatchObject({ rol: "Ciudadano", permisos: [], version: 1 });
  await login(page);
  await page.getByRole("navigation", { name: "Portal" }).getByRole("link", { name: "Usuarios y roles" }).click();
  await page.getByText("Manuela Prueba", { exact: true }).click();
  await page.locator("details[open]").filter({ hasText: "Manuela Prueba" }).getByRole("link", { name: "Ver acceso detallado" }).click();
  const role = page.getByRole("radio", { name: "Administrador", exact: true });
  const auditPermission = page.getByRole("main").getByLabel("Consultar auditoría").filter({ visible: true });
  await expect(role).toBeEnabled();
  await role.check();
  await auditPermission.check();
  await expect(role).toBeChecked();
  await page.getByRole("button", { name: "Guardar acceso" }).click();
  await expect(page.getByText("Acceso actualizado.")).toBeVisible();
  expect(await (await readAccess()).json()).toMatchObject({ rol: "Administrador", permisos: ["auditoria.consultar"] });
  expect((await request.get(backend + "/api/auditorias", { headers: await signIn("manuela") })).status()).toBe(200);
  await page.reload();
  await expect(auditPermission).toBeChecked();
  await page.getByRole("radio", { name: "Ciudadano", exact: true }).check();
  await page.getByRole("button", { name: "Guardar acceso" }).click();
  await expect(page.getByText("Acceso actualizado.")).toBeVisible();
  expect(await (await readAccess()).json()).toMatchObject({ rol: "Ciudadano", permisos: [] });
  expect((await request.get(backend + "/api/auditorias", { headers: await signIn("manuela") })).status()).toBe(403);
  await page.reload();
  await expect(auditPermission).toBeVisible();
  await expect(auditPermission).not.toBeChecked();
  await page.goto("/admin/auditoria?operacion=CambiarAcceso");
  await expect(page.getByRole("cell", { name: "CambiarAcceso" })).toHaveCount(2);
});

test("PA-12 a–c cambia capacidad y rechaza interrupciones de citas y retenciones", async ({ page, request }) => {
  const limited = await request.post(backend + "/api/auth/login", {
    data: { correo: "limited-c@example.invalid", contrasena: "Fixture123" },
  });
  expect(limited.ok()).toBe(true);
  const forbidden = await request.patch(backend + "/api/centros/" + id(1), {
    headers: { Authorization: "Bearer " + (await limited.json()).accessToken },
    data: { nombre: "Centro de aceptación", direccion: "Santo Domingo", activo: false },
  });
  expect(forbidden.status()).toBe(403);
  await login(page);
  await page.goto("/admin/centros/" + id(1));
  await expect(page.getByText(/Capacidad simultánea/)).toContainText("1");
  await page.locator("summary").filter({ hasText: "Rampa con retención" }).click();
  const ramp = page.locator("details[open]").filter({ hasText: "Rampa con retención" });
  await ramp.getByLabel("Rampa activa").uncheck();
  await ramp.getByRole("button", { name: "Guardar rampa" }).click();
  await expect(ramp.getByRole("alert")).toHaveText("Resuelve las citas y retenciones antes de desactivar la rampa.");
  await page.getByRole("group", { name: "Lunes" }).getByRole("spinbutton", { name: "Cierre" }).fill("720");
  await page.getByRole("button", { name: "Guardar horarios" }).click();
  await expect(page.getByText("Resuelve las citas y retenciones antes de cambiar el horario.")).toBeVisible();
  await page.getByRole("checkbox", { name: "Centro activo" }).uncheck();
  await page.getByRole("button", { name: "Guardar centro" }).click();
  await expect(page.getByText("Resuelve las citas y retenciones antes de desactivar el centro.")).toBeVisible();
  await page.locator("summary").filter({ hasText: "Nueva rampa" }).click();
  await page.getByRole("textbox", { name: "Nombre de rampa" }).last().fill("Rampa adicional");
  await page.getByRole("button", { name: "Agregar rampa" }).click();
  await expect(page.getByText(/Capacidad simultánea/)).toContainText("2");
  await page.goto("/admin/centros/nuevo");
  await page.getByRole("textbox", { name: "Nombre del centro" }).fill("Nuevo centro E2E");
  await page.getByRole("textbox", { name: "Dirección" }).fill("Santiago");
  await page.getByRole("button", { name: "Crear centro" }).click();
  await expect(page.getByRole("heading", { name: "Nuevo centro E2E" })).toBeVisible();
});

test("PA-12 muestra el guardado y permite reintentar si no se pudo validar el acceso", async ({ page, request }) => {
  await login(page);
  const detail = "/admin/centros/" + id(1);
  await page.goto(detail);
  const save = page.getByRole("button", { name: "Guardar centro" });
  const active = page.getByRole("checkbox", { name: "Centro activo" });
  await active.uncheck();
  await save.click();
  const previousError = page.getByText("Resuelve las citas y retenciones antes de desactivar el centro.");
  await expect(previousError).toBeVisible();

  const access = (await page.context().cookies()).find((cookie) => cookie.name === "__Host-autocheck-access");
  const setProfileUnavailable = async (profileUnavailable: boolean) => {
    const result = await request.post(backend + "/__fixture/session", {
      headers: { Authorization: "Bearer " + access?.value }, data: { profileUnavailable },
    });
    expect(result.ok()).toBe(true);
  };
  const gate = Promise.withResolvers<void>();
  await page.route(origin + detail, async (route) => {
    if (route.request().method() === "POST") await gate.promise;
    await route.continue();
  });
  await setProfileUnavailable(true);
  try {
    await active.check();
    await save.click();
    await expect(page.getByRole("button", { name: "Guardando…" })).toBeDisabled();
    await expect(previousError).toHaveCount(0);
    gate.resolve();
    await expect(page.getByRole("main").getByRole("alert")).toHaveText("No se pudo validar el acceso. Vuelve a intentar.");
  } finally {
    gate.resolve();
    await setProfileUnavailable(false);
  }
  await save.click();
  await expect(page.getByText("Centro actualizado.")).toBeVisible();
});

test("PA-05b / RAE-02 crea una versión futura y conserva M anterior", async ({ page }) => {
  await login(page);
  await page.getByRole("link", { name: "Reglas de inspección" }).click();
  await expect(page.getByRole("cell", { name: "3", exact: true })).toBeVisible();
  await page.getByRole("spinbutton", { name: "Límite de defectos leves (M)" }).fill("4");
  await page.getByLabel("Vigencia (Santo Domingo)").filter({ visible: true })
    .fill(dominicanDay(new Date(Date.now() + 2 * 86_400_000)) + "T12:00");
  await page.getByRole("button", { name: "Crear versión" }).click();
  await expect(page.getByText("Nueva versión de M registrada.")).toBeVisible();
  const table = page.getByRole("table", { name: "Versiones de M" });
  await expect(table.getByRole("row").filter({ hasText: "regla-1" }).getByRole("cell")).toHaveText([
    "regla-1", "3", "4", "No disponible", /\d/,
  ]);
  await expect(table.getByRole("row").filter({ hasText: "inicial" })).toContainText("Sin versión anterior");
});

async function listen(server: Server) {
  server.listen(0, "127.0.0.1");
  await once(server, "listening");
  const address = server.address();
  if (!address || typeof address === "string") throw new Error("El servidor de prueba no tiene un puerto TCP.");
  return address.port;
}

test("el proxy E2E transmite respuestas completas y cierra las truncadas", async () => {
  let truncated: ServerResponse | undefined;
  const upstream = createServer((request, response) => {
    if (request.url !== "/truncated") {
      response.end("respuesta completa");
      return;
    }
    truncated = response;
    response.writeHead(200, { "Content-Length": 100 });
    response.write("respuesta parcial");
  });
  const proxy = createServer(frontendProxy("127.0.0.1", await listen(upstream)));
  try {
    const url = "http://127.0.0.1:" + await listen(proxy);
    expect(await (await fetch(url)).text()).toBe("respuesta completa");
    const signal = AbortSignal.timeout(2000);
    const partial = await fetch(url + "/truncated", { signal });
    expect(partial.status).toBe(200);
    truncated?.destroy();
    await expect(partial.text()).rejects.toThrow();
    expect(signal.aborted).toBe(false);
  } finally {
    for (const server of [proxy, upstream]) {
      server.close();
      server.closeAllConnections();
    }
  }
});

test("PA-13 a–b protege registro y detalle, omite secretos y usa cursores", async ({ page }) => {
  await login(page, "local-c");
  await expect(page.getByRole("link", { name: "Auditoría" })).toHaveCount(0);
  await page.goto("/admin/auditoria");
  await expect(page.getByRole("heading", { name: "Página no disponible" })).toBeVisible();
  await page.goto("/admin/centros/nuevo");
  await expect(page.getByRole("heading", { name: "Página no disponible" })).toBeVisible();
  await page.goto("/admin");
  await page.getByRole("button", { name: "Cerrar sesión" }).click();
  await expect(page).toHaveURL("/login");
  await login(page, "limited-c");
  await expect(page.getByRole("link", { name: "Usuarios y roles" })).toHaveCount(0);
  await page.goto("/admin/usuarios");
  await expect(page.getByRole("heading", { name: "Página no disponible" })).toBeVisible();
  await page.goto("/admin");
  await page.getByRole("button", { name: "Cerrar sesión" }).click();
  await expect(page).toHaveURL("/login");
  await login(page);
  const document = await page.goto("/admin/auditoria?desde=2026-11-26&hasta=2026-11-26");
  const table = page.getByRole("table", { name: "Registro de auditoría" });
  await expect(table.getByRole("columnheader")).toHaveCount(7);
  await expect(table.getByRole("cell", { name: "Proceso del sistema" })).toBeVisible();
  await expect(table.getByRole("cell", { name: "corr-fixture-01" })).toBeVisible();
  expect(await document?.text()).not.toContain("fixture-only-snapshot");
  await expect(table.getByRole("button")).toHaveCount(0);
  await table.getByRole("link", { name: "Ver evento" }).click();
  const detail = await page.request.get(page.url());
  expect(await detail.text()).not.toMatch(/fixture-only-(key|snapshot)/);
  await expect(page.getByRole("heading", { name: "Detalle del evento" })).toBeVisible();
  await page.getByRole("link", { name: "Volver al registro" }).click();
  const audit = page.getByRole("region", { name: "Registro de auditoría" });
  await audit.getByRole("textbox", { name: "Operación", exact: true }).fill("No existe");
  await audit.getByRole("button", { name: "Filtrar auditoría" }).click();
  await expect(audit.getByText("Sin datos", { exact: true })).toBeVisible();
  await page.goto("/admin/auditoria?desde=2026-11-24&hasta=2026-11-24");
  await expect(table.getByRole("row")).toHaveCount(21);
  await page.getByRole("link", { name: "Siguiente" }).click();
  await expect(page).toHaveURL((url) => url.searchParams.get("cursor") === "fixture/next+=");
  await expect(table.getByRole("row")).toHaveCount(2);
  await expect(table.getByRole("cell", { name: "corr-page-0" })).toBeVisible();
  await page.getByRole("link", { name: "Primera página" }).click();
  await expect(table.getByRole("row")).toHaveCount(21);
  await page.goto("/admin/auditoria?desde=2026-11-24&hasta=2026-11-24&cursor=caducado");
  await expect(page.getByRole("main").getByRole("alert")).toContainText("cursor actual");
  await expect(page.getByLabel("Desde (Santo Domingo)").filter({ visible: true })).toHaveValue("2026-11-24");
  await page.getByRole("link", { name: "Volver a la primera página" }).click();
  await expect(page).toHaveURL((url) => !url.searchParams.has("cursor") && url.searchParams.get("desde") === "2026-11-24");
  await expect(table.getByRole("row")).toHaveCount(21);
});

test("IH-01 / RS-02 mide los tres portales y verifica teclado y tacto", async ({ page }, info) => {
  test.setTimeout(90_000);
  const widths = info.project.name === "tablet-touch-section-c" ? [768, 1024] : [390, 768, 1024, 1440, 720];
  const evidence = [];

  for (const account of ["ciudadano", "inspector", "owner-c"]) {
    await login(page, account);
    for (const width of widths) {
      await page.setViewportSize({ width, height: 900 });
      const menu = page.getByRole("button", { name: "Menú del portal" });
      const nav = page.getByRole("navigation", { name: "Portal" });
      if (width < 1024) {
        await expect(nav).toBeHidden();
        await menu.focus();
        await page.keyboard.press("Enter");
        await expect(menu).toHaveAttribute("aria-expanded", "true");
        await expect(nav.locator('a[aria-current="page"]')).toBeVisible();
        await page.keyboard.press("Tab");
        await expect(nav.getByRole("link").first()).toBeFocused();
        await page.keyboard.press("Escape");
        await expect(menu).toBeFocused();
        await expect(nav).toBeHidden();
      } else {
        await expect(menu).toBeHidden();
        await expect(nav).toBeVisible();
        const lateral = (await nav.boundingBox())!;
        const main = (await page.getByRole("main").boundingBox())!;
        expect(lateral.width).toBe(280);
        expect(main.x - lateral.x - lateral.width).toBe(24);
      }
      const metrics = await page.evaluate(() => {
        const main = document.querySelector("main")!.getBoundingClientRect();
        const header = document.querySelector("header")!.getBoundingClientRect();
        const logout = Array.from(document.querySelectorAll("button")).find((button) => button.textContent === "Cerrar sesión")!;
        return { viewport: window.innerWidth, documentWidth: document.documentElement.scrollWidth,
          mainTop: main.top + scrollY, headerBottom: header.bottom + scrollY, target: logout.getBoundingClientRect().height };
      });
      expect(metrics.documentWidth).toBeLessThanOrEqual(metrics.viewport);
      expect(metrics.mainTop).toBeGreaterThanOrEqual(metrics.headerBottom);
      if (account === "inspector") expect(metrics.target).toBeGreaterThanOrEqual(44);
      evidence.push({ account, width, ...metrics });
      await page.evaluate(() => scrollTo(0, 0));
      await info.attach(account + "-" + width, { body: await page.screenshot({ animations: "disabled" }), contentType: "image/png" });
    }
    if (account === "ciudadano") {
      await page.goto("/ciudadano/soporte");
      const main = page.getByRole("main");
      const card = main.getByRole("heading", { name: "Asistente de AutoCheck" }).locator("..");
      const bounds = (await main.boundingBox())!;
      const panel = (await card.boundingBox())!;
      expect(Math.abs((panel.x + panel.width / 2) - (bounds.x + bounds.width / 2))).toBeLessThan(2);
      const trigger = main.getByRole("button", { name: "Abrir asistencia" });
      await trigger.focus();
      await page.keyboard.press("Enter");
      const drawer = page.getByRole("dialog", { name: "Asistente de AutoCheck" });
      await expect(drawer.getByRole("button", { name: "Cerrar", exact: true })).toBeFocused();
      await page.keyboard.press("Tab");
      await expect(drawer.getByRole("textbox", { name: "Consulta" })).toBeFocused();
      await info.attach("soporte-drawer", { body: await page.screenshot(), contentType: "image/png" });
      await page.keyboard.press("Escape");
      await expect(drawer).toBeHidden();
      await expect(trigger).toBeFocused();
    }
    await page.getByRole("button", { name: "Cerrar sesión" }).click();
    await expect(page).toHaveURL("/login");
  }
  await info.attach("medidas", { body: JSON.stringify(evidence, null, 2), contentType: "application/json" });
});
