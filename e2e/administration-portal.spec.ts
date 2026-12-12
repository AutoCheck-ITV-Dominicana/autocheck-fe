import { expect, test } from "@playwright/test";
import { randomUUID } from "node:crypto";
import { authorize, awaitPayment, createVehicle, endpoint, freeSlot, futureSlot, idem, loginPage, startPayment } from "./fixtures/fullstack";
import { actors, ids, testCedula } from "./fixtures/srs";
import type { Bloque, Centro, Pago, Rampa } from "../src/shared/api/contract.generated";
import { dominicanDay } from "../src/shared/dates/dominican";

test.use({ actionTimeout: 12000 });

test("admin cambia el acceso de una cuenta de prueba", async ({ page, request }) => {
  const admin = await authorize(request, "admin");
  const unique = randomUUID().slice(0, 8);
  const name = "Cuenta acceso " + unique;
  const correo = "acceso-" + unique + "@example.test";
  const cedula = testCedula();
  const created = await request.post(endpoint("/api/auth/registro"), {
    data: { correo, nombre: name, contrasena: actors.citizen.contrasena, cedula },
  });
  expect(created.status()).toBe(201);
  const { usuarioId } = await created.json();
  const userUrl = endpoint("/api/usuarios/" + usuarioId);
  const detail = await request.get(userUrl, { headers: admin });
  expect(detail.status()).toBe(200);
  expect(await detail.json()).toHaveProperty("cedula", cedula);
  await loginPage(page, "admin");
  await page.getByRole("navigation", { name: "Portal" }).getByRole("link", { name: "Usuarios y roles" }).click();
  await page.getByRole("combobox", { name: "Filtrar por rol" }).selectOption("Ciudadano");
  await page.getByRole("button", { name: "Filtrar" }).click();
  await expect(page).toHaveURL(/rol=Ciudadano/);
  const pages = page.getByRole("navigation", { name: "Paginación" });
  await expect(pages.getByText("Página 1", { exact: true })).toBeVisible();
  const entry = page.getByRole("main").getByText(name, { exact: true }).filter({ visible: true });
  for (let pageNumber = 1; pageNumber <= 8 && !await entry.isVisible(); pageNumber++) {
    const next = pages.getByRole("link", { name: "Siguiente" });
    if (!await next.isVisible()) break;
    await next.click();
    await expect(page).toHaveURL(new RegExp("pagina=" + (pageNumber + 1)));
    await expect(pages.getByText("Página " + (pageNumber + 1), { exact: true })).toBeVisible();
  }
  await entry.click();
  const form = page.locator("details[open]").filter({ hasText: name });
  await expect(form.getByText("Cédula: " + cedula, { exact: true })).toBeVisible();
  await form.getByRole("checkbox", { name: "Cuenta activa" }).uncheck();
  await form.getByRole("button", { name: "Guardar acceso" }).click();
  await expect(page.getByRole("main").getByText("Acceso actualizado.", { exact: true }).filter({ visible: true })).toBeVisible();
  const result = await request.get(endpoint("/api/usuarios?activo=false&tamano=20"), { headers: admin });
  expect(result.status()).toBe(200);
  expect((await result.json()).items).toEqual(expect.arrayContaining([expect.objectContaining({ id: usuarioId, activo: false, cedula })]));
  const access = await request.get(userUrl + "/acceso", { headers: admin });
  expect(access.status()).toBe(200);
  const { rol, permisos, centroId, version, ...otherAccess } = await access.json();
  expect(otherAccess).toMatchObject({ usuarioId, activo: false });
  expect(otherAccess).not.toHaveProperty("cedula");
  const mutation = await request.patch(userUrl + "/acceso", {
    headers: admin, data: { rol, permisos, centroId, version, activo: true },
  });
  expect(mutation.status()).toBe(200);
  const updated = await mutation.json();
  expect(updated).toMatchObject({ id: usuarioId, activo: true });
  expect(updated).not.toHaveProperty("cedula");
});

test("admin asigna cita e inspector encuentra el vehículo por referencia", async ({ page, request }) => {
  test.setTimeout(70000);
  const citizen = await authorize(request, "citizen");
  const vehicle = await createVehicle(request, citizen);
  const slot = await freeSlot(request, citizen, futureSlot(90));
  const attempt = await startPayment(request, idem(citizen), vehicle, slot);
  const payment = await awaitPayment(request, citizen, attempt.intentoId);
  await loginPage(page, "admin");
  await page.getByRole("main").getByRole("link", { name: "Asignar citas", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Asignación de citas" })).toBeVisible();
  const card = page.getByRole("main").getByText("Referencia " + payment.citaId, { exact: true }).filter({ visible: true }).locator("..");
  await expect(card.getByText("Pendiente de asignación", { exact: true })).toBeVisible();
  await card.getByRole("combobox", { name: "Inspector", exact: true }).selectOption(ids.inspector);
  await card.getByRole("button", { name: "Asignar inspector" }).click();
  await expect(page.getByRole("main").getByText("Inspector asignado.", { exact: true }).filter({ visible: true })).toBeVisible();
  await expect(card.getByRole("combobox", { name: "Inspector", exact: true })).toHaveValue(ids.inspector);
  const result = await request.get(endpoint("/api/citas/" + payment.citaId), { headers: citizen });
  expect(result.status()).toBe(200);
  expect(await result.json()).toMatchObject({ inspectorId: ids.inspector, estado: "CONFIRMADA" });
  await page.getByRole("button", { name: "Cerrar sesión" }).click();
  await expect(page).toHaveURL("/login");
  await loginPage(page, "inspector");
  const assigned = page.getByRole("listitem").filter({ hasText: payment.citaId! });
  await assigned.getByRole("link", { name: "Consultar vehículo" }).click();
  await expect(page.getByRole("heading", { name: vehicle.matricula, exact: true })).toBeVisible();
});

test("PA-12 admite dos reservas simultáneas y preserva retenciones y citas confirmadas", async ({ request }) => {
  const admin = await authorize(request, "admin");
  const citizen = await authorize(request, "citizen");
  const info = { nombre: "Capacidad " + randomUUID(), direccion: "Santo Domingo", activo: true };
  const creation = await request.post(endpoint("/api/centros"), { headers: admin, data: info });
  expect(creation.status()).toBe(201);
  const center: Centro = await creation.json();
  const path = endpoint("/api/centros/" + center.id);
  const ramps = await Promise.all(["Primera", "Segunda"].map(async (nombre) => {
    const created = await request.post(path + "/rampas", { headers: admin, data: { nombre, activa: true } });
    expect(created.status()).toBe(201);
    return created.json() as Promise<Rampa>;
  }));

  const date = dominicanDay(new Date(futureSlot(0)));
  const availability = path + "/disponibilidad?fecha=" + date;
  const dia = new Date(date + "T12:00:00Z").getUTCDay();
  const schedule = await request.put(path + "/horarios", {
    headers: admin, data: { horarios: [{ dia, aperturaMinutos: 480, cierreMinutos: 1020 }] },
  });
  expect(schedule.status()).toBe(200);
  const available = await request.get(availability, { headers: citizen });
  expect(available.status()).toBe(200);
  const { bloques }: { bloques: Bloque[] } = await available.json();
  const simultaneous = bloques.filter(({ inicioUtc }) => inicioUtc === bloques[0]?.inicioUtc);
  expect(simultaneous.map(({ rampaId }) => rampaId).sort()).toEqual(ramps.map(({ id }) => id).sort());
  const vehicles = await Promise.all(ramps.map(() => createVehicle(request, citizen)));
  const payments = await Promise.all(ramps.map(async (ramp, index) => {
    const attempt = await request.post(endpoint("/api/pagos/intentos"), { headers: idem(citizen), data: {
      vehiculoId: vehicles[index].id, centroId: center.id, rampaId: ramp.id, inicioUtc: simultaneous[0].inicioUtc, demoraSegundos: 8,
    } });
    expect(attempt.status()).toBe(201);
    return attempt.json() as Promise<Pick<Pago, "intentoId" | "estado">>;
  }));
  expect(payments.map(({ estado }) => estado)).toEqual(["RETENIDO", "RETENIDO"]);
  const rampConflict = await request.patch(path + "/rampas/" + ramps[0].id, {
    headers: admin, data: { nombre: ramps[0].nombre, activa: false },
  });
  expect(rampConflict.status()).toBe(409);
  expect(await rampConflict.json()).toMatchObject({ codigo: "RAMPA_CON_COMPROMISOS" });

  const confirmed = await Promise.all(payments.map(({ intentoId }) => awaitPayment(request, citizen, intentoId)));
  expect(new Set(confirmed.map(({ citaId }) => citaId)).size).toBe(2);
  const forbidden = await request.patch(path, { headers: citizen, data: { ...info, activo: false } });
  expect(forbidden.status()).toBe(403);
  const centerConflict = await request.patch(path, { headers: admin, data: { ...info, activo: false } });
  expect(centerConflict.status()).toBe(409);
  expect(await centerConflict.json()).toMatchObject({ codigo: "CENTRO_CON_COMPROMISOS" });
  const scheduleConflict = await request.put(path + "/horarios", { headers: admin, data: { horarios: [] } });
  expect(scheduleConflict.status()).toBe(409);
  expect(await scheduleConflict.json()).toMatchObject({ codigo: "HORARIO_CON_COMPROMISOS" });
  for (const { citaId } of confirmed) {
    const appointment = await request.get(endpoint("/api/citas/" + citaId), { headers: citizen });
    expect(appointment.status()).toBe(200);
    expect(await appointment.json()).toMatchObject({ estado: "CONFIRMADA" });
  }
});
