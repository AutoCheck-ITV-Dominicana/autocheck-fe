import { expect, test } from "@playwright/test";
import { randomUUID } from "node:crypto";
import { actors, testCedula } from "./fixtures/srs";
import { authorize, endpoint, loginPage } from "./fixtures/fullstack";

type NextTestWindow = Window & { next?: { router?: { push(path: string): void } } };

test("IU-01 permite volver al listado de vehículos y consultar el perfil legado", async ({ page }, info) => {
  test.skip(info.project.name === "inspector-tablet-touch", "Entrada del portal ciudadano.");
  await loginPage(page, "citizen");
  await expect(page).toHaveURL("/ciudadano");
  await page.goto("/ciudadano/vehiculos/nuevo");
  await expect(page.getByRole("heading", { name: "Registrar vehículo" })).toBeVisible();
  await page.getByRole("link", { name: "Volver" }).click();
  await expect(page).toHaveURL("/ciudadano/vehiculos");
  await expect(page.getByRole("heading", { name: "Mis vehículos" })).toBeVisible();
  await page.goto("/ciudadano/perfil");
  const cedula = page.getByRole("main").getByText("Cédula", { exact: true });
  await expect(cedula.locator("..").getByRole("definition")).toHaveText("Sin registrar");
});

test("PA-11 rechaza al ciudadano en entradas directas y navegaciones App Router", async ({ page }) => {
  await loginPage(page, "citizen");
  await expect(page).toHaveURL("/ciudadano");
  for (const [path, title] of [["/inspector", "Área de inspección"], ["/admin", "Área administrativa"]]) {
    await page.goto(path);
    await expect(page.getByRole("heading", { name: "Página no disponible" })).toBeVisible();
    await expect(page.getByRole("heading", { name: title })).toHaveCount(0);
    await page.goto("/ciudadano");
    await expect(page.getByRole("heading", { name: "Área ciudadana" })).toBeVisible();
    await page.waitForFunction(() => typeof (window as NextTestWindow).next?.router?.push === "function");
    const response = page.waitForResponse((res) => new URL(res.url()).pathname === path && res.request().headers().rsc === "1");
    await page.evaluate((href) => {
      (window as NextTestWindow).next?.router?.push(href);
    }, path);
    await response;
    await expect(page.getByRole("heading", { name: "Página no disponible" })).toBeVisible();
    await expect(page.getByRole("heading", { name: title })).toHaveCount(0);
    await expect(page).toHaveURL(path);
  }
});

test("PA-01 registra la cuenta por la UI y obtiene el perfil ciudadano", async ({ page }, info) => {
  test.skip(info.project.name !== "desktop-chromium", "El alta se verifica una vez contra los mismos datos.");
  const correo = "autocheck-alta-" + randomUUID() + "@gmail.com";
  const contrasena = "Áññññññ1!";
  const cedula = testCedula();
  const malformed = await page.request.post(endpoint("/api/auth/registro"), {
    data: { correo, contrasena, nombre: "Ciudadano E2E", cedula: "٩٠٠-٠٠٠٠١٠٠-١" },
  });
  expect(malformed.status()).toBe(400);
  expect(await malformed.json()).toMatchObject({
    codigo: "SOLICITUD_INVALIDA", errors: { Cedula: ["Indica una cédula dominicana válida de 11 dígitos."] },
  });
  await page.goto("/registro");
  await page.getByRole("button", { name: "Continuar" }).click();
  await expect(page.getByText("Escribe tu nombre.")).toBeVisible();
  await page.getByRole("textbox", { name: "Nombre", exact: true }).fill("Ciudadano E2E");
  await page.getByLabel("Cédula", { exact: true }).fill(cedula.replaceAll("-", ""));
  await expect(page.getByLabel("Cédula", { exact: true })).toHaveValue(cedula);
  await page.getByRole("button", { name: "Continuar" }).click();
  await page.getByRole("textbox", { name: "Correo electrónico" }).fill(correo);
  await page.getByLabel("Contraseña", { exact: true }).fill("Abc1234");
  await page.getByRole("button", { name: "Registrarme" }).click();
  await expect(page.getByLabel("Contraseña", { exact: true })).toHaveAttribute("aria-invalid", "true");
  await page.getByRole("button", { name: "Atrás", exact: true }).click();
  await expect(page.getByLabel("Nombre", { exact: true })).toHaveValue("Ciudadano E2E");
  await page.getByRole("button", { name: "Continuar" }).click();
  await expect(page.getByLabel("Correo electrónico")).toHaveValue(correo);
  await expect(page.getByLabel("Contraseña", { exact: true })).toHaveValue("Abc1234");
  await page.getByLabel("Contraseña", { exact: true }).fill(contrasena);
  await page.getByRole("button", { name: "Registrarme" }).click();
  await expect(page.getByText("Cuenta activa. Ya puedes iniciar sesión.")).toBeVisible();
  const duplicate = await page.request.post(endpoint("/api/auth/registro"), { data: { correo, contrasena, nombre: "Duplicado", cedula: testCedula() } });
  expect(duplicate.status()).toBe(409);
  expect(await duplicate.json()).toMatchObject({ codigo: "CORREO_EXISTENTE" });
  await page.goto("/registro");
  await page.getByLabel("Nombre", { exact: true }).fill("Documento duplicado");
  await page.getByLabel("Cédula", { exact: true }).fill(cedula);
  await page.getByRole("button", { name: "Continuar" }).click();
  await page.getByLabel("Correo electrónico").fill("duplicado-" + correo);
  await page.getByLabel("Contraseña", { exact: true }).fill(contrasena);
  const duplicateResponse = page.waitForResponse((response) => new URL(response.url()).pathname === "/api/session/registro");
  await page.getByRole("button", { name: "Registrarme" }).click();
  const conflict = await duplicateResponse;
  expect(conflict.status()).toBe(409);
  expect(await conflict.json()).toMatchObject({
    codigo: "CEDULA_EXISTENTE", errors: { cedula: ["La cédula ya está registrada."] },
  });
  expect(await conflict.text()).not.toContain(cedula);
  await expect(page.getByText("La cédula ya está registrada.", { exact: true })).toBeVisible();
  await expect(page.getByLabel("Cédula", { exact: true })).toBeFocused();
  await page.goto("/login");
  await expect(page.getByLabel("Cédula", { exact: true })).toHaveCount(0);
  await page.getByRole("textbox", { name: "Correo electrónico" }).fill(correo);
  await page.getByLabel("Contraseña", { exact: true }).filter({ visible: true }).fill(contrasena);
  await page.getByRole("button", { name: "Iniciar sesión" }).click();
  await expect(page.getByRole("heading", { name: "Área ciudadana" })).toBeVisible();
  const session = await page.request.post("/api/session/perfil", { headers: { Origin: new URL(page.url()).origin } });
  expect(session.status()).toBe(200);
  expect(await session.json()).not.toHaveProperty("cedula");
  await page.goto("/ciudadano/perfil");
  await expect(page.getByRole("main").getByText(cedula, { exact: true }).filter({ visible: true })).toBeVisible();
});

test("RS-09 conserva los campos cerrados antes de hidratar el formulario", async ({ browser, baseURL }, info) => {
  test.skip(info.project.name !== "desktop-chromium", "La forma SSR se verifica una vez.");
  const context = await browser.newContext({ javaScriptEnabled: false, ignoreHTTPSErrors: true });
  try {
    const page = await context.newPage();
    await page.goto(baseURL + "/registro");
    await expect(page.getByLabel("Nombre", { exact: true })).toBeDisabled();
    await expect(page.getByLabel("Contraseña", { exact: true })).toHaveCount(0);
    await expect(page.locator("form")).toHaveAttribute("method", "post");
    await expect(page.getByRole("button", { name: "Continuar" })).toBeDisabled();
  } finally {
    await context.close();
  }
});

test("PA-02 el quinto fallo inicia el bloqueo y la siguiente solicitud recibe 429", async ({ request }, info) => {
  test.skip(info.project.name !== "desktop-chromium", "El bloqueo se verifica una vez contra la API.");
  const correo = "bloqueo-" + randomUUID() + "@example.test";
  const good = { correo, contrasena: actors.citizen.contrasena };
  const signup = await request.post(endpoint("/api/auth/registro"), { data: { ...good, nombre: "Prueba de bloqueo", cedula: testCedula() } });
  expect(signup.status()).toBe(201);
  for (let attempt = 1; attempt <= 5; attempt++) {
    const result = await request.post(endpoint("/api/auth/login"), { data: { ...good, contrasena: "IntentoFallido1" } });
    expect(result.status(), "Intento " + attempt).toBe(401);
  }
  const locked = await request.post(endpoint("/api/auth/login"), { data: good });
  expect(locked.status()).toBe(429);
  expect(await locked.json()).toMatchObject({ codigo: "CUENTA_BLOQUEADA" });
});

test("PA-02 / PA-11 protege inspector y admin y autentica con la API real", async ({ page, request }, info) => {
  await page.goto("/inspector");
  await expect(page.getByRole("heading", { name: "Iniciar sesión" })).toBeVisible();
  await loginPage(page, "inspector");
  await expect(page.getByRole("heading", { name: "Área de inspección" })).toBeVisible();
  const close = page.getByRole("button", { name: "Cerrar sesión" });
  const box = await close.boundingBox();
  expect(box?.height).toBeGreaterThanOrEqual(44);
  expect(box?.width).toBeGreaterThanOrEqual(44);
  if (info.project.name === "inspector-tablet-touch") await close.tap();
  else await close.click();
  await expect(page).toHaveURL(/\/login$/);

  if (info.project.name === "desktop-chromium") {
    const citizen = await authorize(request, "citizen");
    const legacy = await request.get(endpoint("/api/usuarios/me"), { headers: citizen });
    expect(legacy.status()).toBe(200);
    expect(await legacy.json()).toHaveProperty("cedula", null);
    const admin = await authorize(request, "admin");
    expect((await request.get(endpoint("/api/usuarios"), { headers: citizen })).status()).toBe(403);
    expect((await request.get(endpoint("/api/usuarios"), { headers: admin })).status()).toBe(200);
  }
});
