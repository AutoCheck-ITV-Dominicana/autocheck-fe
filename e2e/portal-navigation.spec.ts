import { expect, test } from "@playwright/test";
import { randomUUID } from "node:crypto";
import { actors, testCedula } from "./fixtures/srs";
import { endpoint, loginPage, retryAuthQuota } from "./fixtures/fullstack";

test.use({ actionTimeout: 15000 });

test("rechaza un enlace inválido y canjea una recuperación válida una sola vez", async ({ page, request }) => {
  const correo = "reset-" + randomUUID() + "@example.test";
  const contrasena = actors.citizen.contrasena;
  const signup = await request.post(endpoint("/api/auth/registro"), { data: { correo, contrasena, nombre: "Cuenta para recuperación", cedula: testCedula() } });
  expect(signup.status()).toBe(201);
  await page.goto("/recuperacion");
  await page.getByRole("textbox", { name: "Correo electrónico" }).fill(correo);
  await page.getByRole("button", { name: "Solicitar recuperación" }).click();
  await expect(page.getByRole("main").getByText(/Si la cuenta existe/).filter({ visible: true })).toBeVisible();
  await page.goto("/restablecimiento?TokenHash=codigo-invalido-de-prueba");
  const nueva = "Nueva-" + randomUUID();
  await page.getByLabel("Nueva contraseña").filter({ visible: true }).fill(nueva);
  await page.getByRole("button", { name: "Restablecer contraseña" }).click();
  await expect(page.getByRole("alert").filter({ hasText: /recuperación no es válido/ })).toBeVisible();
  const login = await request.post(endpoint("/api/auth/login"), { data: { correo, contrasena } });
  expect(login.status()).toBe(200);
  const { accessToken } = await login.json();

  const token = "e2e-reset:" + correo;
  await page.goto("/restablecimiento?" + new URLSearchParams({ TokenHash: token }));
  await page.getByLabel("Nueva contraseña").filter({ visible: true }).fill(nueva);
  await page.getByRole("button", { name: "Restablecer contraseña" }).click();
  await expect(page.getByRole("main").getByText("Contraseña restablecida. Inicia sesión de nuevo.").filter({ visible: true })).toBeVisible();
  expect((await request.post(endpoint("/api/auth/restablecimiento"), {
    data: { token, nuevaContrasena: contrasena },
  })).status()).toBe(401);
  const updatedLogin = await request.post(endpoint("/api/auth/login"), { data: { correo, contrasena: nueva } });
  expect(updatedLogin.status()).toBe(200);
  expect((await request.get(endpoint("/api/usuarios/me"), {
    headers: { Authorization: "Bearer " + accessToken },
  })).status()).toBe(401);
  expect((await request.post(endpoint("/api/auth/login"), { data: { correo, contrasena } })).status()).toBe(401);
});

test("el portal guarda un perfil ciudadano y mantiene navegación accesible en móvil", async ({ page, request }, info) => {
  const unique = randomUUID().slice(0, 12);
  const correo = "perfil-" + unique + "@example.test";
  const contrasena = actors.citizen.contrasena;
  const name = "Perfil web " + unique;
  const cedula = testCedula();
  const signup = await request.post(endpoint("/api/auth/registro"), {
    data: { correo, contrasena, nombre: name, cedula },
  });
  expect(signup.status()).toBe(201);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  await expect(page.getByRole("heading", { name: /Gestiona tu inspección/ })).toBeVisible();
  await expect(page.getByRole("img", { name: /centro moderno/ })).toBeVisible();
  await page.screenshot({ path: info.outputPath("inicio-movil.png"), fullPage: true });
  await page.getByRole("link", { name: "Iniciar sesión" }).click();
  await page.getByLabel("Correo electrónico").filter({ visible: true }).fill(correo);
  await page.getByLabel("Contraseña", { exact: true }).filter({ visible: true }).fill(contrasena);
  await page.getByRole("button", { name: "Iniciar sesión" }).click();
  const nav = page.getByRole("navigation", { name: "Portal" });
  const menu = page.getByRole("button", { name: "Menú del portal" });
  await expect(nav).toBeHidden();
  await menu.focus();
  await page.keyboard.press("Enter");
  await expect(nav.getByRole("link", { name: "Panel ciudadano" })).toHaveAttribute("aria-current", "page");
  await page.keyboard.press("Escape");
  await expect(nav).toBeHidden();
  await expect(menu).toBeFocused();
  await menu.click();
  await nav.getByRole("link", { name: "Mi perfil" }).click();
  await expect(page.getByRole("heading", { name, exact: true })).toBeVisible();
  await page.getByRole("link", { name: "Editar perfil" }).click();
  await page.getByLabel("Nombre", { exact: true }).fill(name + " actualizado");
  await page.getByLabel("Celular").fill("8095550100");
  await page.getByRole("button", { name: "Guardar perfil" }).click();
  await expect(page.getByRole("main").getByText("Perfil actualizado.", { exact: true }).filter({ visible: true })).toBeVisible();
  await page.getByRole("link", { name: "Volver al perfil" }).click();
  await expect(page.getByRole("main").getByText("8095550100", { exact: true }).filter({ visible: true })).toBeVisible();
  await expect(page.getByRole("main").getByText(cedula, { exact: true }).filter({ visible: true })).toBeVisible();
  const token = (await page.context().cookies()).find(({ name }) => name === "__Host-autocheck-access");
  expect(token).toBeDefined();
  const headers = { Authorization: "Bearer " + token!.value };
  const profile = await request.get(endpoint("/api/usuarios/me"), { headers });
  expect(profile.status()).toBe(200);
  const { version } = await profile.json();
  const mutation = await request.patch(endpoint("/api/usuarios/me"), {
    headers, data: { nombre: name + " actualizado", celular: "8095550101", version },
  });
  expect(mutation.status()).toBe(200);
  const updated = await mutation.json();
  expect(updated).toMatchObject({ nombre: name + " actualizado", celular: "8095550101" });
  expect(updated).not.toHaveProperty("cedula");
  await menu.click();
  await nav.getByRole("link", { name: "Mis certificados" }).click();
  await expect(page.getByRole("heading", { name: "Mis certificados" })).toBeVisible();
  await menu.click();
  await nav.getByRole("link", { name: "Soporte" }).click();
  const launch = page.getByRole("main").getByRole("button", { name: "Abrir asistencia" });
  await launch.focus();
  await page.keyboard.press("Enter");
  const drawer = page.getByRole("dialog", { name: "Asistente de AutoCheck" });
  await expect(drawer.getByRole("textbox", { name: "Consulta" })).toBeInViewport();
  await info.attach("soporte-movil", { body: await page.screenshot(), contentType: "image/png" });
  await page.keyboard.press("Escape");
  await expect(drawer).toBeHidden();
  await expect(launch).toBeFocused();
  const widths = await page.evaluate(() => ({ content: document.documentElement.scrollWidth, viewport: window.innerWidth }));
  expect(widths.content).toBeLessThanOrEqual(widths.viewport);
});

test("comparación visual de los tres paneles conectados", async ({ page }, info) => {
  test.setTimeout(100_000);
  await page.setViewportSize({ width: 1366, height: 900 });
  await page.goto("/");
  await expect(page.getByRole("link", { name: "Verificar certificado", exact: true })).toBeVisible();
  await page.screenshot({ path: info.outputPath("inicio.png"), fullPage: true });
  for (const [actor, title, width] of [
    ["citizen", "Área ciudadana", 1366],
    ["inspector", "Área de inspección", 1024],
    ["admin", "Área administrativa", 1366],
  ] as const) {
    await page.setViewportSize({ width, height: 900 });
    await loginPage(page, actor, true);
    await expect(page.getByRole("heading", { name: title, exact: true })).toBeVisible();
    await page.screenshot({ path: info.outputPath(actor + ".png"), fullPage: true });
    await page.getByRole("button", { name: "Cerrar sesión" }).click();
    await expect(page).toHaveURL("/login");
  }
});

test("CU-02 cambia la contraseña desde el perfil y exige la contraseña actual", async ({ page, request }) => {
  test.setTimeout(250_000);
  const correo = "change-" + randomUUID() + "@example.test";
  const contrasena = actors.citizen.contrasena;
  const nueva = "Nueva!" + randomUUID();
  const registration = { correo, contrasena, nombre: "Cuenta de cambio", cedula: testCedula() };
  const registered = await retryAuthQuota(() => request.post(endpoint("/api/auth/registro"), { data: registration }));
  expect(registered.status()).toBe(201);
  await loginPage(page, { correo, contrasena }, true);
  await expect(page.getByRole("heading", { name: "Área ciudadana" })).toBeVisible();
  await page.goto("/ciudadano/perfil/seguridad");
  const changePassword = () => retryAuthQuota(async () => {
    const pending = page.waitForResponse(response => new URL(response.url()).pathname === "/api/session/cambio-contrasena");
    await page.getByRole("button", { name: "Cambiar contraseña", exact: true }).click();
    return pending;
  });

  await page.getByLabel("Contraseña actual").fill("incorrecta");
  await page.getByLabel("Nueva contraseña").fill(nueva);
  expect((await changePassword()).status()).toBe(401);
  await expect(page.getByRole("alert").filter({ hasText: /contraseña actual no es válida/ })).toBeVisible();
  await page.getByLabel("Contraseña actual").fill(contrasena);
  expect((await changePassword()).status()).toBe(204);
  await expect(page).toHaveURL(/\/login$/);
  await loginPage(page, { correo, contrasena: nueva }, true);
  await expect(page.getByRole("heading", { name: "Área ciudadana" })).toBeVisible();
});
