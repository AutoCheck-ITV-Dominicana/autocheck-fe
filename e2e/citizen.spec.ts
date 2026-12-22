import { currentVehicleYear } from "../src/features/vehicles/validation";
import AxeBuilder from "@axe-core/playwright";
import { testCedula } from "./fixtures/srs";
import { expect, test, type Page } from "@playwright/test";
import { randomUUID } from "node:crypto";
import { dominicanDateTime, dominicanDay } from "../src/shared/dates/dominican";
import type { CatalogoItem, Inspeccion } from "../src/shared/api/contract.generated";
import { authorize, endpoint, freeSlot, futureSlot, idem, loginPage, prepareInspection } from "./fixtures/fullstack";

const fullStack = process.env.AUTOCHECK_E2E_FULLSTACK === "1";

async function chooseYear(page: Page, year: number) {
  const wheel = page.getByRole("spinbutton", { name: "Año", exact: true });
  const current = Number(await wheel.getAttribute("aria-valuetext"));
  for (let index = 0; index < Math.abs(current - year); index++) {
    await wheel.press(current > year ? "ArrowDown" : "ArrowUp");
  }
  await expect(wheel).toHaveAttribute("aria-valuetext", String(year));
}

async function login(page: Page) {
  if (fullStack) await loginPage(page, "citizen");
  else {
    await page.goto("/login");
    await page.getByLabel("Correo electrónico").filter({ visible: true }).fill("ciudadano@example.invalid");
    await page.getByLabel("Contraseña", { exact: true }).filter({ visible: true }).fill("Fixture123");
    await page.getByRole("button", { name: "Iniciar sesión" }).click();
  }
  await expect(page.getByRole("heading", { name: "Área ciudadana" })).toBeVisible();
}

async function createVehicle(page: Page) {
  const suffix = randomUUID().replaceAll("-", "").slice(0, 12).toUpperCase();
  const plate = "E2E-" + suffix;
  await page.getByLabel("Matrícula").filter({ visible: true }).fill(plate);
  await page.getByLabel("VIN").filter({ visible: true }).fill("E2EAC" + suffix);
  await chooseYear(page, 2020);
  await page.getByRole("spinbutton", { name: "Marca", exact: true }).press("ArrowDown");
  await expect(page.getByRole("spinbutton", { name: "Modelo", exact: true })).toHaveAttribute("aria-valuemax", /^[1-9]\d*$/);
  await page.getByRole("spinbutton", { name: "Modelo", exact: true }).press("ArrowDown");
  await page.getByRole("spinbutton", { name: "Color", exact: true }).press("ArrowDown");
  await page.getByRole("button", { name: "Guardar vehículo" }).click();
  return plate;
}

async function selectSlot(page: Page, starts?: string) {
  const center = starts
    ? page.getByRole("listitem").filter({ has: page.getByRole("button", { name: /Centro E2E/ }) })
    : page;
  await center.getByRole("link", { name: "Elegir" }).first().click();
  await page.getByLabel("Fecha (Santo Domingo)").fill(dominicanDay(starts ?? futureSlot(3)));
  await page.getByRole("button", { name: "Consultar horarios" }).click();
  const slots = page.getByRole("list", { name: "Horarios libres" });
  const slot = starts ? slots.getByRole("link", { name: dominicanDateTime(starts) }) : slots.getByRole("link");
  await slot.first().click();
}

test.beforeEach(async ({ request }) => {
  if (!fullStack) await request.post(endpoint("/__fixture/citizen"), { data: {} });
});

test("IH-01 cierra el menú móvil al seleccionar la acción Nueva cita", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await login(page);
  const menu = page.getByRole("button", { name: "Menú del portal" });
  await menu.click();
  const nav = page.getByRole("navigation", { name: "Portal" });
  await nav.getByRole("link", { name: "Nueva cita", exact: true }).click();
  await expect(page).toHaveURL(/\/ciudadano\/citas\/nueva/);
  await expect(menu).toHaveAttribute("aria-expanded", "false");
});

test("CU-05 el inspector asignado abre, registra y cierra la inspección de demostración", async ({ page, request }) => {
  test.skip(fullStack, "Verifica la cuenta y las operaciones de la API simulada.");
  test.setTimeout(60_000);
  await login(page);
  await page.getByRole("main").getByRole("link", { name: "Agendar inspección" }).click();
  await page.getByRole("link", { name: "Registrar vehículo para agendar" }).click();
  const plate = await createVehicle(page);
  await selectSlot(page);
  await page.getByRole("button", { name: "Simular pago" }).click();
  await page.getByRole("link", { name: "Ver cita" }).click();
  await expect(page.getByRole("heading", { name: "Detalle de la cita" })).toBeVisible();
  const id = new URL(page.url()).pathname.split("/").at(-1);
  const appointmentEndpoint = endpoint(`/api/citas/${id}`);

  const fixtureAccount = (account: string) => ({ correo: `${account}@example.invalid`, contrasena: "Fixture123" });
  const limitedSession = await request.post(endpoint("/api/auth/login"), { data: fixtureAccount("limited-c") });
  expect(limitedSession.status()).toBe(200);
  const { accessToken } = await limitedSession.json();
  expect((await request.put(`${appointmentEndpoint}/inspector`, {
    headers: { Authorization: `Bearer ${accessToken}` }, data: { inspectorId: randomUUID() },
  })).status()).toBe(403);

  await page.getByRole("button", { name: "Cerrar sesión" }).click();
  await expect(page).toHaveURL("/login");
  await loginPage(page, fixtureAccount("limited-c"));
  await expect(page.getByRole("heading", { name: "Área administrativa" })).toBeVisible();
  await expect(page.getByRole("main").getByRole("link", { name: "Asignar citas", exact: true })).toHaveCount(0);
  await page.getByRole("button", { name: "Cerrar sesión" }).click();
  await expect(page).toHaveURL("/login");
  await loginPage(page, fixtureAccount("admin"));
  const assignmentLink = page.getByRole("main").getByRole("link", { name: "Asignar citas", exact: true });
  for (const width of [390, 768, 1024, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    const bounds = await assignmentLink.boundingBox();
    expect(bounds?.height).toBeGreaterThanOrEqual(44);
    expect(bounds?.width).toBeGreaterThanOrEqual(44);
  }
  const headerContrast = await new AxeBuilder({ page }).include('main a[href="/admin/citas"]').withRules(["color-contrast"]).analyze();
  expect(headerContrast.violations).toEqual([]);
  await assignmentLink.focus();
  await expect(assignmentLink).toBeFocused();
  await page.keyboard.press("Enter");
  const card = page.getByRole("group", { name: `Cita ${id}`, exact: true });
  const selectInspector = card.getByRole("combobox", { name: "Inspector", exact: true });
  await expect(selectInspector).toBeVisible();
  const cardContrast = await new AxeBuilder({ page }).include('[role="group"][aria-label^="Cita "]')
    .withRules(["color-contrast"]).analyze();
  expect(cardContrast.violations).toEqual([]);
  expect((await selectInspector.boundingBox())?.height).toBeGreaterThanOrEqual(44);
  expect((await card.getByRole("button", { name: "Asignar inspector" }).boundingBox())?.height).toBeGreaterThanOrEqual(44);
  await selectInspector.selectOption({ label: "Inspector de demostración" });
  await card.getByRole("button", { name: "Asignar inspector" }).click();
  await expect(card.getByText("Inspector asignado: Inspector de demostración", { exact: true })).toBeVisible();

  await page.getByRole("button", { name: "Cerrar sesión" }).click();
  await expect(page).toHaveURL("/login");
  await loginPage(page, fixtureAccount("inspector"));
  const assigned = page.getByRole("listitem").filter({ hasText: `Cita ${id}` });
  await assigned.getByRole("link", { name: "Consultar vehículo" }).click();
  await expect(page.getByRole("heading", { name: plate, exact: true })).toBeVisible();

  const startsPath = endpoint("/api/inspecciones");
  const startHeaders = { "Idempotency-Key": `inspection-start:${id}` };
  expect((await request.post(startsPath, {
    headers: { ...startHeaders, Authorization: `Bearer ${accessToken}` }, data: { citaId: id },
  })).status()).toBe(403);
  await page.goto("/inspector");
  await assigned.getByRole("button", { name: "Iniciar inspección" }).click();
  await expect(page.getByRole("heading", { name: "Detalle de inspección" })).toBeVisible();
  const inspectionId = new URL(page.url()).pathname.split("/").at(-1);
  await page.getByRole("checkbox", { name: /matrícula y el VIN/ }).check();
  await page.getByRole("button", { name: "Continuar al registro" }).click();
  await expect(page.getByRole("button", { name: "Agregar defecto" })).toBeVisible();

  const inspectorSession = await request.post(endpoint("/api/auth/login"), { data: fixtureAccount("inspector") });
  expect(inspectorSession.status()).toBe(200);
  const inspectorToken = (await inspectorSession.json()).accessToken;
  const replay = await request.post(startsPath, {
    headers: { ...startHeaders, Authorization: `Bearer ${inspectorToken}` }, data: { citaId: id },
  });
  expect(replay.status()).toBe(201);
  expect(replay.headers().location).toBe(`/api/inspecciones/${inspectionId}`);
  expect(await replay.json()).toMatchObject({ id: inspectionId, estado: "ABIERTA" });

  const inspectionPath = `${startsPath}/${inspectionId}`;
  const inspectorHeaders = { Authorization: `Bearer ${inspectorToken}` };
  const closePath = `${inspectionPath}/cierre`;
  const firstClose = await request.post(closePath, {
    headers: { ...inspectorHeaders, "Idempotency-Key": `inspection-close:${inspectionId}:0` }, data: { versionEsperada: 0 },
  });
  expect(firstClose.status()).toBe(400);
  await page.getByRole("button", { name: "Agregar defecto" }).click();
  await page.getByRole("combobox", { name: "Categoría", exact: true }).selectOption({ index: 1 });
  await page.getByRole("combobox", { name: "Subcategoría", exact: true }).selectOption({ index: 1 });
  await page.getByLabel("Cantidad", { exact: true }).fill("2");
  await page.getByLabel("Descripción", { exact: true }).fill("Defecto leve de demostración");
  await page.getByRole("button", { name: "Guardar registro" }).click();
  await expect(page.getByText("Registro guardado.", { exact: true })).toBeVisible();
  await expect(page.getByRole("button", { name: "Cerrar inspección" })).toBeEnabled();

  expect((await request.put(`${inspectionPath}/registro`, {
    headers: { Authorization: `Bearer ${accessToken}` }, data: { versionEsperada: 1, defectos: [] },
  })).status()).toBe(403);
  const stale = await request.put(`${inspectionPath}/registro`, {
    headers: inspectorHeaders, data: { versionEsperada: 0, defectos: [] },
  });
  expect(stale.status()).toBe(409);
  expect(await stale.json()).toMatchObject({ codigo: "VERSION_DESACTUALIZADA" });
  const saved = await request.get(inspectionPath, { headers: inspectorHeaders });
  expect(saved.status()).toBe(200);
  const registeredInspection = await saved.json();
  expect(registeredInspection).toMatchObject({ version: 1, l: 2, md: 0, g: 0,
    defectos: [{ descripcion: "Defecto leve de demostración", severidad: "Leve", cantidad: 2 }],
  });

  await page.getByRole("link", { name: "Volver a inspecciones" }).click();
  await expect(assigned).toHaveCount(0);
  await page.getByRole("link", { name: "Abiertas", exact: true }).click();
  await page.getByRole("link", { name: "Continuar inspección" }).click();
  await expect(page).toHaveURL(`/inspector/inspecciones/${inspectionId}`);
  await page.reload();
  await page.getByRole("checkbox", { name: /matrícula y el VIN/ }).check();
  await page.getByRole("button", { name: "Continuar al registro" }).click();
  await expect(page.getByLabel("Descripción", { exact: true })).toHaveValue("Defecto leve de demostración");

  const outsiderSession = await request.post(endpoint("/api/auth/login"), { data: fixtureAccount("inspector-ajeno") });
  expect(outsiderSession.status()).toBe(200);
  const outsiderHeaders = { Authorization: `Bearer ${(await outsiderSession.json()).accessToken}` };
  const closeKey = `inspection-close:${inspectionId}:1`;
  const closeRequest = { headers: { ...inspectorHeaders, "Idempotency-Key": closeKey }, data: { versionEsperada: 1 } };
  const outsiderList = await request.get(startsPath, { headers: outsiderHeaders });
  expect(outsiderList.status()).toBe(200);
  expect(await outsiderList.json()).toEqual({ items: [] });
  expect((await request.get(inspectionPath, { headers: outsiderHeaders })).status()).toBe(403);
  expect((await request.put(`${inspectionPath}/registro`, {
    headers: outsiderHeaders, data: { versionEsperada: 1, defectos: [] },
  })).status()).toBe(403);
  expect((await request.post(closePath, {
    ...closeRequest, headers: { ...outsiderHeaders, "Idempotency-Key": closeKey },
  })).status()).toBe(403);

  await page.getByRole("button", { name: "Cerrar inspección" }).click();
  await page.getByRole("button", { name: "Confirmar cierre" }).click();
  await expect(page.getByRole("heading", { name: "Decisión final: Aprobado" })).toBeVisible();
  const closeReplay = await request.post(closePath, closeRequest);
  expect(closeReplay.status()).toBe(200);
  expect(await closeReplay.json()).toMatchObject({ id: inspectionId, version: 2, estado: "CERRADA", resultado: "Aprobado" });
  const closedEdit = await request.put(`${inspectionPath}/registro`, {
    headers: inspectorHeaders, data: { versionEsperada: 2, defectos: [] },
  });
  expect(closedEdit.status()).toBe(409);
  expect(await closedEdit.json()).toMatchObject({ codigo: "INSPECCION_CERRADA" });
  const completed = await request.get(appointmentEndpoint, { headers: inspectorHeaders });
  expect(completed.status()).toBe(200);
  expect(await completed.json()).toMatchObject({ estado: "COMPLETADA" });
  const history = await request.get(endpoint(`/api/vehiculos/${registeredInspection.vehiculoId}/historial`), { headers: inspectorHeaders });
  expect(history.status()).toBe(200);
  expect(await history.json()).toMatchObject({ items: [{ id: inspectionId, resultado: "Aprobado" }] });

  await page.getByRole("link", { name: "Finalizar y volver al tablero" }).click();
  await page.getByRole("link", { name: "Cerradas", exact: true }).click();
  await page.getByRole("link", { name: "Ver resultado" }).click();
  await expect(page.getByRole("heading", { name: "Detalle de inspección" })).toBeVisible();
  await expect(page.getByText("Defecto leve de demostración · Leve · 2", { exact: true })).toBeVisible();
});

test("PA-03/04/12a crea vehículo, reserva, confirma el pago y cancela la cita", async ({ page, browser, request }, info) => {
  await login(page);
  await page.getByRole("link", { name: "Mis vehículos" }).click();
  await page.getByRole("link", { name: "Registrar vehículo" }).click();
  const plate = await createVehicle(page);
  await expect(page.getByRole("heading", { name: plate, exact: true })).toBeVisible();
  await page.getByRole("main").getByRole("link", { name: "Agendar inspección" }).click();
  const starts = fullStack ? await freeSlot(request, await authorize(request, "citizen"), futureSlot(3)) : undefined;
  await selectSlot(page, starts);
  await page.getByRole("button", { name: "Simular pago" }).click();
  await expect(page.getByRole("main").getByText("Cita confirmada", { exact: true }).filter({ visible: true })).toBeVisible({ timeout: 25000 });
  await page.getByRole("link", { name: "Ver cita" }).click();
  await expect(page.getByRole("heading", { name: "Detalle de la cita" })).toBeVisible();
  const progress = page.getByRole("list", { name: "Estado de la cita" });
  await expect(progress.locator("[aria-current=step]")).toHaveText(/Confirmada/);
  const appointmentUrl = page.url();
  await expect(page.getByRole("definition").filter({ hasText: plate })).toBeVisible();
  await page.getByRole("button", { name: "Cancelar cita", exact: true }).click();
  await page.getByLabel("Motivo de cancelación").filter({ visible: true }).fill("Cambio de planes");
  await page.getByRole("button", { name: "Confirmar cancelación" }).click();
  await expect(page.getByRole("main").getByText("Cancelada", { exact: true }).filter({ visible: true })).toBeVisible();

  await page.getByRole("link", { name: "Reservar otro horario" }).click();
  await expect(page.getByRole("link", { name: "Elegir" }).first()).toBeVisible();

  if (fullStack && info.project.name === "desktop-chromium") {
    const other = await browser.newContext({ ignoreHTTPSErrors: true });
    try {
      const visitor = await other.newPage();
      await visitor.goto(new URL("/registro", appointmentUrl).href);
      const email = "autocheck-cita-ajena-" + randomUUID() + "@gmail.com";
      const password = "Fixture123!";
      await visitor.getByLabel("Nombre").filter({ visible: true }).fill("Otro Ciudadano");
      await visitor.getByLabel("Cédula", { exact: true }).fill(testCedula());
      await visitor.getByRole("button", { name: "Continuar" }).click();
      await visitor.getByLabel("Correo electrónico").filter({ visible: true }).fill(email);
      await visitor.getByLabel("Contraseña", { exact: true }).filter({ visible: true }).fill(password);
      await visitor.getByRole("button", { name: "Registrarme" }).click();
      await expect(visitor.getByRole("main").getByText("Cuenta activa. Ya puedes iniciar sesión.").filter({ visible: true })).toBeVisible();
      await visitor.goto(new URL("/login", appointmentUrl).href);
      await visitor.getByLabel("Correo electrónico").filter({ visible: true }).fill(email);
      await visitor.getByLabel("Contraseña", { exact: true }).filter({ visible: true }).fill(password);
      await visitor.getByRole("button", { name: "Iniciar sesión" }).click();
      await expect(visitor.getByRole("heading", { name: "Área ciudadana" })).toBeVisible();
      await visitor.goto(appointmentUrl);
      await expect(visitor.getByRole("main").getByRole("alert")).toHaveText("El recurso no existe o no está disponible para tu cuenta.");
      await expect(visitor.getByText(plate, { exact: true })).toHaveCount(0);
    } finally { await other.close(); }
  }
});

for (const [scenario, message] of [
  ["RECHAZADO", "Pago rechazado. Elige otro horario."],
  ["ERROR", "El pago simulado falló. Elige otro horario."],
  ["VENCIDO", "La retención venció. Elige otro horario."],
  ["REVERTIDO", "El pago simulado fue revertido. Elige otro horario."],
  ["PENDIENTE", "La retención fue liberada."],
] as const) {
  test("PA-04 muestra el estado " + scenario, async ({ page, request }) => {
    test.skip(fullStack, "Escenario controlado con el doble HTTP.");
    await request.post(endpoint("/__fixture/citizen"), { data: { scenario: scenario === "REVERTIDO" ? "VENCIDO" : scenario } });
    await login(page);
    await page.getByRole("main").getByRole("link", { name: "Agendar inspección" }).click();
    await page.getByRole("link", { name: "Registrar vehículo para agendar" }).click();
    const plate = await createVehicle(page);
    await expect(page.getByRole("link", { name: "Elegir" }).first()).toBeVisible();
    await selectSlot(page);
    await expect(page.getByRole("definition").filter({ hasText: plate })).toBeVisible();
    await page.getByRole("button", { name: "Simular pago" }).click();
    if (scenario === "REVERTIDO") {
      await expect(page.getByRole("main").getByText("La retención venció. Elige otro horario.").filter({ visible: true })).toBeVisible();
      const id = new URL(page.url()).pathname.split("/").at(-1);
      await request.post(endpoint("/__fixture/citizen-outcome"), { data: { id, estado: "REVERTIDO" } });
      await page.getByRole("button", { name: "Consultar estado" }).click();
      await expect(page.getByRole("link", { name: "Ver cita" })).toHaveCount(0);
    }
    if (scenario === "PENDIENTE") {
      await expect(page.getByRole("timer")).toBeVisible();
      await page.reload();
      await page.getByRole("button", { name: "Abandonar retención" }).click();
    }
    await expect(page.getByRole("main").getByText(message, { exact: true }).filter({ visible: true })).toBeVisible();
  });
}

test("PA-03 recupera un envío incierto con el mismo cuerpo y clave, incluso tras recargar", async ({ page }) => {
  test.skip(fullStack, "Se simula una respuesta perdida en el navegador.");
  await login(page);
  await page.getByRole("main").getByRole("link", { name: "Agendar inspección" }).click();
  await page.getByRole("link", { name: "Registrar vehículo para agendar" }).click();
  await expect(page.getByRole("link", { name: "Volver", exact: true })).toHaveAttribute("href", "/ciudadano/citas/nueva");
  await createVehicle(page);
  await selectSlot(page);
  const starts: string[] = [];
  await page.route("**/api/ciudadano", async (route) => {
    const payload = route.request().postDataJSON();
    if (payload.action !== "start") return route.continue();
    starts.push(route.request().postData() ?? "");
    if (starts.length === 1) {
      await route.fetch();
      await route.abort();
    } else await route.continue();
  });
  await page.getByRole("button", { name: "Simular pago" }).click();
  await expect(page.getByRole("main").getByText("No se pudo confirmar el inicio. Reintenta el mismo envío.").filter({ visible: true })).toBeVisible();
  await page.reload();
  await page.getByRole("button", { name: "Reintentar el mismo envío" }).click();
  await expect(page.getByRole("main").getByText("Cita confirmada", { exact: true }).filter({ visible: true })).toBeVisible();
  expect(starts).toHaveLength(2);
  expect(starts[0]).toBe(starts[1]);
});

test("PA-03 muestra un horario ocupado y permite volver a elegir", async ({ page, request }) => {
  test.skip(fullStack, "Conflicto inyectado por el doble HTTP.");
  await request.post(endpoint("/__fixture/citizen"), { data: { scenario: "OCUPADO" } });
  await login(page);
  await page.getByRole("main").getByRole("link", { name: "Agendar inspección" }).click();
  await page.getByRole("link", { name: "Registrar vehículo para agendar" }).click();
  await createVehicle(page);
  await selectSlot(page);
  await page.getByRole("button", { name: "Simular pago" }).click();
  await expect(page.getByRole("main").getByText("Ese horario ya no está libre. Selecciona otro.").filter({ visible: true })).toBeVisible();
  await page.getByRole("link", { name: "Cambiar horario" }).click();
  await expect(page.getByRole("list", { name: "Horarios libres" })).toBeVisible();
});

test("DF-05 selecciona solo el vehículo activo de un rechazo propio", async ({ page, request }, info) => {
  test.skip(!fullStack || info.project.name !== "desktop-chromium", "Utiliza una inspección cerrada por la API .NET.");
  const { inspection, vehicle, inspector } = await prepareInspection(request, 20);
  const categories = await request.get(endpoint("/api/catalogos/defectos-categorias-v1"), { headers: inspector });
  expect(categories.status()).toBe(200);
  const { items: [category] } = await categories.json() as { items: CatalogoItem[] };
  const subcategories = await request.get(endpoint("/api/catalogos/defectos-subcategorias-v1?padreId=" + category.id), {
    headers: inspector,
  });
  expect(subcategories.status()).toBe(200);
  const { items: [subcategory] } = await subcategories.json() as { items: CatalogoItem[] };
  const path = endpoint("/api/inspecciones/" + inspection.id);
  const registration = await request.put(path + "/registro", {
    headers: inspector,
    data: { versionEsperada: inspection.version, defectos: [{
      descripcion: "Defecto grave de prueba", severidad: "Grave", categoria: category.nombre, subcategoria: subcategory.nombre,
    }] },
  });
  expect(registration.status()).toBe(200);
  const { version } = await registration.json() as Inspeccion;
  const close = await request.post(path + "/cierre", { headers: idem(inspector), data: { versionEsperada: version } });
  expect(close.status()).toBe(200);
  expect(await close.json()).toMatchObject({ resultado: "Rechazado" });

  await login(page);
  const link = "/ciudadano/citas/nueva?inspeccionAnteriorId=" + inspection.id;
  for (const invalid of [
    "/ciudadano/citas/nueva?inspeccionAnteriorId=invalido",
    link + "&anterior=" + randomUUID(),
  ]) {
    await page.goto(invalid);
    await expect(page.getByRole("main").getByRole("alert")
      .filter({ hasText: "El enlace de reinspección es inválido." })).toBeVisible();
  }
  for (const invalidVehicle of [randomUUID(), inspection.id]) {
    await page.goto(link + "&vehiculo=" + invalidVehicle);
    await expect(page.getByRole("main").getByRole("alert")
      .filter({ hasText: "La inspección indicada no está disponible para reinspección." })).toBeVisible();
  }
  await page.goto(link);
  await expect(page.getByRole("main").getByText("Reinspección vinculada al resultado previo.", { exact: true }).filter({ visible: true })).toBeVisible();
  await page.goto(link + "&anterior=" + inspection.id.toUpperCase() + "&vehiculo=" + vehicle.id.toUpperCase());
  await expect(page.getByRole("main").getByText("Reinspección vinculada al resultado previo.", { exact: true }).filter({ visible: true })).toBeVisible();
  const centers = page.getByRole("link", { name: "Elegir" });
  await expect(centers.first()).toHaveAttribute("href", new RegExp("vehiculo=" + vehicle.id));
  await expect(page.getByRole("heading", { name: "Selecciona el vehículo" })).toHaveCount(0);
});

test("edita el perfil, solicita un modelo y crea, actualiza y archiva un vehículo propio", async ({ page }, info) => {
  test.skip(info.project.name !== "desktop-chromium", "El CRUD se verifica una vez por entorno.");
  await login(page);
  await page.getByRole("navigation", { name: "Portal" }).getByRole("link", { name: "Mi perfil", exact: true }).click();
  await page.getByRole("link", { name: "Editar perfil" }).click();
  await page.getByLabel("Celular").filter({ visible: true }).fill("8095550101");
  await page.getByRole("button", { name: "Guardar perfil" }).click();
  await expect(page.getByRole("main").getByText("Perfil actualizado.").filter({ visible: true })).toBeVisible();
  await page.reload();
  await expect(page.getByLabel("Celular").filter({ visible: true })).toHaveValue("8095550101");
  await page.goto("/ciudadano/vehiculos/nuevo");
  await page.getByRole("spinbutton", { name: "Marca", exact: true }).press("ArrowDown");
  await expect(page.getByRole("textbox", { name: /Buscar (marca|modelo|color)/ })).toHaveCount(0);
  await expect(page.getByRole("spinbutton", { name: "Año" })).toHaveAttribute("aria-valuemax", String(currentVehicleYear() + 1));
  await expect(page.getByRole("spinbutton", { name: "Año" })).toHaveAttribute("aria-valuemin", "1900");
  await page.getByRole("button", { name: "Solicitar incorporación" }).click();
  await page.getByRole("textbox", { name: "Nombre del modelo que solicitas" }).fill("Modelo Ausente E2E");
  await page.getByRole("button", { name: "Enviar solicitud" }).click();
  await expect(page.getByText("Solicitud recibida. Puedes seguirla en Mis vehículos.")).toBeVisible();
  await page.getByRole("button", { name: "Enviar solicitud" }).click();
  await expect(page.getByText("Solicitud recibida. Puedes seguirla en Mis vehículos.")).toBeVisible();
  await page.goto("/ciudadano/vehiculos");
  const row = page.getByRole("listitem").filter({ hasText: "Modelo Ausente E2E" });
  await expect(row).toHaveCount(1);
  await expect(row).toContainText("Pendiente");
  await expect(row.getByRole("link", { name: "Registrar con esta opción" })).toHaveCount(0);
  await page.goto("/ciudadano/vehiculos?pagina=2&solicitudesPagina=2");
  await expect(page.getByRole("navigation", { name: "Paginación" }).getByRole("link", { name: "Anterior" })).toHaveAttribute("href", /solicitudesPagina=2/);
  await page.goto("/ciudadano/vehiculos/nuevo");
  const plate = await createVehicle(page);
  await expect(page.getByRole("heading", { name: plate, exact: true })).toBeVisible();
  await page.getByRole("link", { name: "Editar vehículo" }).click();
  await chooseYear(page, 2024);
  await page.getByRole("button", { name: "Guardar vehículo" }).click();
  await expect(page.getByRole("definition").filter({ hasText: /^2024$/ })).toBeVisible();
  await page.getByRole("link", { name: "Editar vehículo" }).click();
  await page.getByRole("button", { name: "Archivar vehículo" }).click();
  await page.getByRole("button", { name: "Confirmar archivo" }).click();
  await expect(page.getByRole("heading", { name: "Mis vehículos" })).toBeVisible();
  await expect(page.getByRole("row").filter({ hasText: plate })).toHaveCount(0);
});

for (const malformed of [false, true]) {
  test("PA-10 abre el historial de un vehículo propio " + (malformed ? "con una respuesta inválida" : "sin inspecciones"),
    async ({ page, request }, info) => {
      test.skip(info.project.name !== "desktop-chromium" || (malformed && fullStack), "La respuesta inválida se simula en Chromium.");
      if (malformed) {
        const fixture = await request.post(endpoint("/__fixture/citizen"), { data: { scenario: "HISTORIAL_INVALIDO" } });
        expect(fixture.status()).toBe(204);
      }
      await login(page);
      await page.goto("/ciudadano/vehiculos/nuevo");
      const plate = await createVehicle(page);
      await expect(page.getByRole("heading", { name: plate, exact: true })).toBeVisible();
      await page.getByRole("navigation", { name: "Portal" }).getByRole("link", { name: "Historial de inspecciones" }).click();
      await page.getByRole("main").getByRole("link", { name: plate, exact: true }).click();
      await expect(page.getByRole("heading", { name: "Inspecciones del vehículo" })).toBeVisible();
      const empty = page.getByText("No hay inspecciones cerradas para este filtro.");
      if (malformed) {
        await expect(page.getByRole("alert").filter({ hasText: "No se pudo cargar el historial de inspecciones." })).toBeVisible();
        await expect(empty).toHaveCount(0);
      } else {
        await expect(empty).toBeVisible();
      }
    });
}

test("PA-05/10 los fixtures conservan el acceso, el día local y la idempotencia por inspección", async ({ request }) => {
  test.skip(fullStack, "Verifica el comportamiento del fixture HTTP.");
  async function session(account: string) {
    const reply = await request.post(endpoint("/api/auth/login"), {
      data: { correo: account + "@example.invalid", contrasena: "Fixture123" },
    });
    expect(reply.status()).toBe(200);
    const { accessToken } = await reply.json();
    return { Authorization: "Bearer " + accessToken };
  }

  const admin = await session("admin");
  const citizen = await session("ciudadano");
  const centers = await request.get(endpoint("/api/centros"), { headers: citizen });
  const { items: [{ id: centroId }] } = await centers.json();
  const center = await request.get(endpoint("/api/centros/" + centroId), { headers: citizen });
  const { rampas: [{ id: rampaId }] } = await center.json();
  const users = await request.get(endpoint("/api/usuarios?nombre=Manuela"), { headers: admin });
  const { items: [{ id: inspectorId }] } = await users.json();
  const accessUrl = endpoint("/api/usuarios/" + inspectorId + "/acceso");
  const access = await request.get(accessUrl, { headers: admin });
  const original = await access.json();
  const change = { rol: "Inspector", centroId, permisos: [], activo: true, version: original.version };
  const promoted = await request.patch(accessUrl, { headers: admin, data: change });
  expect(promoted.status()).toBe(200);
  const { version } = await promoted.json();

  try {
    const inspector = await session("manuela");
    const candidates = await request.get(endpoint("/api/usuarios?rol=Inspector&activo=true"), { headers: admin });
    expect(await candidates.json()).toMatchObject({ items: expect.arrayContaining([expect.objectContaining({ id: inspectorId })]) });
    const registered = await request.post(endpoint("/api/vehiculos"), { headers: citizen, data: {} });
    expect(registered.status()).toBe(201);
    const { id: vehiculoId } = await registered.json();
    const closeKey = idem(inspector);
    for (const offset of [1, 2]) {
      const attempt = await request.post(endpoint("/api/pagos/intentos"), {
        headers: idem(citizen), data: { vehiculoId, centroId, rampaId, inicioUtc: futureSlot(offset) },
      });
      expect(attempt.status()).toBe(201);
      const { intentoId } = await attempt.json();
      const payment = await request.get(endpoint("/api/pagos/intentos/" + intentoId), { headers: citizen });
      const { citaId } = await payment.json();
      const assignment = await request.put(endpoint("/api/citas/" + citaId + "/inspector"), {
        headers: admin, data: { inspectorId },
      });
      expect(assignment.status()).toBe(200);
      const started = await request.post(endpoint("/api/inspecciones"), {
        headers: idem(inspector), data: { citaId },
      });
      expect(started.status()).toBe(201);
      const { id, inicioUtc } = await started.json() as Inspeccion;
      const pending = await request.patch(accessUrl, {
        headers: admin, data: { ...change, version, activo: false },
      });
      expect(pending.status()).toBe(409);
      expect(await pending.json()).toMatchObject({ codigo: "ASIGNACIONES_PENDIENTES" });
      const inspection = endpoint("/api/inspecciones/" + id);
      const saved = await request.put(inspection + "/registro", {
        headers: inspector, data: { versionEsperada: 0, defectos: [] },
      });
      expect(saved.status()).toBe(200);
      const closeInput = { headers: closeKey, data: { versionEsperada: 1 } };
      const closed = await request.post(inspection + "/cierre", closeInput);
      expect(closed.status()).toBe(200);
      const closedBody = await closed.json();
      expect(closedBody).toMatchObject({ id, estado: "CERRADA", resultado: "Aprobado" });
      const replay = await request.post(inspection + "/cierre", closeInput);
      expect(replay.status()).toBe(200);
      expect(await replay.json()).toEqual(closedBody);

      const day = dominicanDay(inicioUtc);
      const paths = [endpoint("/api/inspecciones"), endpoint("/api/vehiculos/" + vehiculoId + "/historial")];
      for (const path of paths) {
        const included = await request.get(path + "?desde=" + day + "&hasta=" + day, { headers: inspector });
        expect(included.status()).toBe(200);
        expect(await included.json()).toMatchObject({ items: expect.arrayContaining([expect.objectContaining({ id })]) });
        const excluded = await request.get(path + "?hasta=2020-01-01", { headers: inspector });
        expect(excluded.status()).toBe(200);
        expect(await excluded.json()).toMatchObject({ items: [] });
      }
    }
  } finally {
    const restored = await request.post(endpoint("/__fixture/citizen"), { data: { resetAccess: true } });
    expect(restored.status()).toBe(204);
  }
});
