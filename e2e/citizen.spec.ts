import { testCedula } from "./fixtures/srs";
import { expect, test, type Page } from "@playwright/test";
import { randomUUID } from "node:crypto";
import { dominicanDateTime, dominicanDay } from "../src/shared/dates/dominican";
import type { CatalogoItem, Inspeccion } from "../src/shared/api/contract.generated";
import { authorize, endpoint, freeSlot, futureSlot, idem, loginPage, prepareInspection } from "./fixtures/fullstack";

const fullStack = process.env.AUTOCHECK_E2E_FULLSTACK === "1";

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
  await page.getByLabel("Año").filter({ visible: true }).fill("2020");
  await page.getByLabel("Marca").filter({ visible: true }).selectOption({ index: 1 });
  await page.getByLabel("Modelo").filter({ visible: true }).selectOption({ index: 1 });
  await page.getByLabel("Color").filter({ visible: true }).selectOption({ index: 1 });
  await page.getByRole("button", { name: "Guardar vehículo" }).click();
  return plate;
}

async function selectSlot(page: Page, starts?: string) {
  const center = starts
    ? page.getByRole("heading", { name: "Centro E2E", exact: true }).locator("..")
    : page;
  await center.getByRole("link", { name: "Seleccionar centro" }).first().click();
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
  await expect(page.getByRole("link", { name: "Seleccionar centro" }).first()).toBeVisible();

  if (fullStack && info.project.name === "desktop-chromium") {
    const other = await browser.newContext({ ignoreHTTPSErrors: true });
    try {
      const visitor = await other.newPage();
      await visitor.goto(new URL("/registro", appointmentUrl).href);
      const email = "cita-ajena-" + randomUUID() + "@example.test";
      await visitor.getByLabel("Nombre").filter({ visible: true }).fill("Otro Ciudadano");
      await visitor.getByLabel("Cédula", { exact: true }).fill(testCedula());
      await visitor.getByRole("button", { name: "Continuar" }).click();
      await visitor.getByLabel("Correo electrónico").filter({ visible: true }).fill(email);
      await visitor.getByLabel("Contraseña", { exact: true }).filter({ visible: true }).fill("Fixture123");
      await visitor.getByRole("button", { name: "Registrarme" }).click();
      await expect(visitor.getByRole("main").getByText("Cuenta activa. Ya puedes iniciar sesión.").filter({ visible: true })).toBeVisible();
      await visitor.goto(new URL("/login", appointmentUrl).href);
      await visitor.getByLabel("Correo electrónico").filter({ visible: true }).fill(email);
      await visitor.getByLabel("Contraseña", { exact: true }).filter({ visible: true }).fill("Fixture123");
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
    await expect(page.getByRole("link", { name: "Seleccionar centro" }).first()).toBeVisible();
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
  const centers = page.getByRole("link", { name: "Seleccionar centro" });
  await expect(centers.first()).toHaveAttribute("href", new RegExp("vehiculo=" + vehicle.id));
  await expect(page.getByRole("heading", { name: "Selecciona el vehículo" })).toHaveCount(0);
});

test("edita el perfil y actualiza y archiva un vehículo propio", async ({ page }, info) => {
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
  const plate = await createVehicle(page);
  await expect(page.getByRole("heading", { name: plate, exact: true })).toBeVisible();
  await page.getByRole("link", { name: "Editar vehículo" }).click();
  await page.getByRole("textbox", { name: "Año", exact: true }).fill("2024");
  await page.getByRole("button", { name: "Guardar vehículo" }).click();
  await expect(page.getByRole("definition").filter({ hasText: /^2024$/ })).toBeVisible();
  await page.getByRole("link", { name: "Editar vehículo" }).click();
  await page.getByRole("button", { name: "Archivar vehículo" }).click();
  await page.getByRole("button", { name: "Confirmar archivo" }).click();
  await expect(page.getByRole("heading", { name: "Mis vehículos" })).toBeVisible();
  await expect(page.getByRole("row").filter({ hasText: plate })).toHaveCount(0);
});
