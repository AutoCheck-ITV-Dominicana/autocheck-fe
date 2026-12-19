import { expect, test, type Page } from "@playwright/test";
import { randomUUID } from "node:crypto";
import { authorize, endpoint, freeSlot, futureSlot, loginPage } from "./fixtures/fullstack";
import { actors } from "./fixtures/srs";
import { dominicanDateTime, dominicanDay } from "../src/shared/dates/dominican";

async function chooseYear(page: Page, year: number) {
  const wheel = page.getByRole("spinbutton", { name: "Año", exact: true });
  const current = Number(await wheel.getAttribute("aria-valuetext"));
  for (let index = 0; index < Math.abs(current - year); index++) {
    await wheel.press(current > year ? "ArrowDown" : "ArrowUp");
  }
  await expect(wheel).toHaveAttribute("aria-valuetext", String(year));
}

test.use({ actionTimeout: 12000 });

test("portal ciudadano registra vehículo, consulta disponibilidad, confirma y cancela cita", async ({ page, request }) => {
  test.setTimeout(100000);
  const headers = await authorize(request, "citizen");
  const start = await freeSlot(request, headers, futureSlot(22));
  const day = dominicanDay(start);
  const suffix = randomUUID().slice(0, 8).toUpperCase();
  const plate = "WEB-" + suffix;
  await loginPage(page, "citizen", true);
  await expect(page.getByRole("heading", { name: "Área ciudadana" })).toBeVisible();
  await page.getByRole("navigation", { name: "Portal" }).getByRole("link", { name: "Mis vehículos" }).click();
  await page.getByRole("link", { name: "Registrar vehículo" }).click();
  await page.getByLabel("Matrícula").fill(plate);
  await page.getByLabel("VIN").fill("E2EACWEBX" + suffix);
  await chooseYear(page, 2024);
  await page.getByRole("spinbutton", { name: "Marca", exact: true }).press("ArrowDown");
  await expect(page.getByRole("spinbutton", { name: "Modelo", exact: true })).toHaveAttribute("aria-valuemax", /^[1-9]\d*$/);
  await page.getByRole("spinbutton", { name: "Modelo", exact: true }).press("ArrowDown");
  await page.getByRole("spinbutton", { name: "Color", exact: true }).press("ArrowDown");
  await page.getByRole("button", { name: "Guardar vehículo" }).click();
  await expect(page.getByRole("heading", { name: plate })).toBeVisible();
  const carId = new URL(page.url()).pathname.split("/").at(-1);
  const car = await request.get(endpoint("/api/vehiculos/" + carId), { headers });
  expect(car.status()).toBe(200);
  expect(await car.json()).toMatchObject({ matricula: plate, anio: 2024 });
  await page.getByRole("link", { name: "Editar vehículo" }).click();
  await expect(page.getByRole("heading", { name: "Editar vehículo", exact: true })).toBeVisible();
  await chooseYear(page, 2025);
  await page.getByRole("button", { name: "Guardar vehículo" }).click();
  await expect(page.getByRole("definition").filter({ hasText: /^2025$/ })).toBeVisible();
  const updated = await request.get(endpoint("/api/vehiculos/" + carId), { headers });
  expect(updated.ok()).toBe(true);
  expect(await updated.json()).toMatchObject({ anio: 2025 });
  await page.getByRole("link", { name: "Agendar inspección" }).click();
  await page.getByRole("listitem").filter({ has: page.getByRole("button", { name: /Centro E2E/ }) }).getByRole("link", { name: "Elegir" }).click();
  await page.getByLabel("Fecha (Santo Domingo)").fill(day);
  await page.getByRole("button", { name: "Consultar horarios" }).click();
  await page.getByRole("link", { name: dominicanDateTime(start) }).first().click();
  await expect(page.getByRole("heading", { name: "Resumen y pago de prueba" })).toBeVisible();
  const bookingSummary = page.url();
  await page.getByLabel("Escenario de prueba").selectOption("RECHAZADO");
  await page.getByRole("button", { name: "Simular pago" }).click();
  await expect(page.getByRole("heading", { name: "Pago rechazado" })).toBeVisible({ timeout: 25000 });
  const rejectedId = new URL(page.url()).pathname.split("/").at(-1);
  const rejected = await request.get(endpoint("/api/pagos/intentos/" + rejectedId), { headers });
  expect(rejected.status()).toBe(200);
  expect(await rejected.json()).toMatchObject({ estado: "RECHAZADO", citaId: null });
  await page.goto(bookingSummary);
  await page.getByRole("button", { name: "Simular pago" }).click();
  await expect(page.getByRole("heading", { name: "Pago aprobado" })).toBeVisible({ timeout: 25000 });
  await page.getByRole("link", { name: "Ver cita", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Confirmada", exact: true })).toBeVisible();
  const id = new URL(page.url()).pathname.split("/").at(-1);
  await page.getByRole("button", { name: "Cancelar cita", exact: true }).click();
  await page.getByLabel("Motivo de cancelación").fill("Prueba de cancelación del portal");
  await page.getByRole("button", { name: "Confirmar cancelación" }).click();
  await expect(page.getByRole("heading", { name: "Cancelada", exact: true })).toBeVisible();
  const appointment = await request.get(endpoint("/api/citas/" + id), { headers });
  expect(appointment.status()).toBe(200);
  expect(await appointment.json()).toMatchObject({ estado: "CANCELADA", vehiculoId: carId });
});

test("administración crea un centro y su rampa, configura horarios y consulta reportes", async ({ page, request }) => {
  test.setTimeout(100000);
  const headers = await authorize(request, "admin");
  await loginPage(page, "admin", true);
  await expect(page.getByRole("heading", { name: "Área administrativa" })).toBeVisible();
  const nav = page.getByRole("navigation", { name: "Portal" });
  await nav.getByRole("link", { name: "Centros y rampas" }).click();
  await page.getByRole("link", { name: "Agregar centro" }).click();
  const center = "Centro web " + randomUUID().slice(0, 8);
  await page.getByLabel("Nombre del centro").fill(center);
  await page.getByLabel("Dirección").fill("Santo Domingo");
  await page.getByRole("button", { name: "Crear centro" }).click();
  await expect(page.getByRole("heading", { name: center })).toBeVisible();
  const id = new URL(page.url()).pathname.split("/").at(-1);
  await page.getByLabel("Nombre de rampa").fill("Rampa web");
  await page.getByRole("button", { name: "Agregar rampa" }).click();
  await expect(page.getByRole("main").getByText("Rampa web · Activa").filter({ visible: true })).toBeVisible();
  const monday = page.getByRole("group", { name: "Lunes" });
  await monday.getByLabel("Apertura").fill("480");
  await monday.getByLabel("Cierre").fill("1020");
  await page.getByRole("button", { name: "Guardar horarios" }).click();
  await expect.poll(async () => {
    const response = await request.get(endpoint("/api/centros/" + id), { headers });
    return response.ok() ? await response.json() : null;
  }).toMatchObject({ centro: { nombre: center }, rampas: [{ nombre: "Rampa web" }],
    horarios: [{ dia: 1, aperturaMinutos: 480, cierreMinutos: 1020 }] });
  await nav.getByRole("link", { name: "Reportes y alertas" }).click();
  await expect(page.getByRole("heading", { name: "Reportes de inspección" })).toBeVisible();
  await page.getByRole("link", { name: "Ver alertas" }).click();
  await expect(page.getByRole("heading", { name: "Alertas operativas" })).toBeVisible();
  await nav.getByRole("link", { name: "Auditoría" }).click();
  await expect(page.getByRole("table", { name: "Registro de auditoría" })).toBeVisible();
  await nav.getByRole("link", { name: "Usuarios y roles" }).click();
  await expect(page.getByText(actors.admin.correo)).toBeAttached();
});
