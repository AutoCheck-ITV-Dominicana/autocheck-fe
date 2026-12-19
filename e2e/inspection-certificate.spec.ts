import { createHash } from "node:crypto";
import { expect, test, type Page } from "@playwright/test";
import type { CatalogoItem, Inspeccion, Items } from "../src/shared/api/contract.generated";
import { authorize, endpoint, freeSlot, futureSlot, idem, loginPage, prepareAssignedAppointment, prepareInspection } from "./fixtures/fullstack";
import { ids } from "./fixtures/srs";
import { dominicanDateTime, dominicanDay } from "../src/shared/dates/dominican";

async function openHistory(page: Page, plate: string) {
  await page.getByRole("navigation", { name: "Portal" }).getByRole("link", { name: "Historial de inspecciones", exact: true }).click();
  await expect(page).toHaveURL(/\/ciudadano\/historial(?:\?|$)/);
  const pages = page.getByRole("navigation", { name: "Páginas de vehículos" });
  const match = page.getByRole("link", { name: plate, exact: true });
  for (let index = 1; index <= 20; index++) {
    await expect(page.getByRole("heading", { name: "Historial vehicular", exact: true })).toBeVisible();
    if (await match.isVisible()) {
      await match.click();
      return;
    }
    const next = pages.getByRole("link", { name: "Siguiente" });
    if (!await next.count()) break;
    const href = await next.getAttribute("href", { timeout: 1500 });
    if (!href) break;
    await page.goto(href);
  }
  throw new Error("No se encontró el vehículo de prueba en el historial.");
}

test.use({ actionTimeout: 15000 });

test("un defecto grave rechaza la inspección y permite agendar y cerrar la reinspección", async ({ request, page, browser }, info) => {
  test.skip(info.project.name !== "desktop-chromium", "Los controles táctiles se cubren en el recorrido PA-05.");
  test.setTimeout(155000);
  const { payment, vehicle, citizen } = await prepareAssignedAppointment(request, 32);
  await loginPage(page, "inspector");
  const appointment = page.getByRole("listitem").filter({ hasText: payment.citaId! });
  await appointment.getByRole("button", { name: "Iniciar inspección" }).click();
  await expect(page).toHaveURL(/\/inspector\/inspecciones\/[\w-]+$/);
  const previous = new URL(page.url()).pathname.split("/").at(-1)!;
  await page.getByRole("checkbox", { name: /matrícula y el VIN/ }).check();
  await page.getByRole("button", { name: "Continuar al registro" }).click();
  await page.getByRole("button", { name: "Agregar defecto" }).click();
  await page.getByRole("combobox", { name: "Categoría", exact: true }).selectOption({ index: 1 });
  await page.getByRole("combobox", { name: "Subcategoría", exact: true }).selectOption({ index: 1 });
  await page.getByRole("combobox", { name: "Severidad", exact: true }).selectOption("Grave");
  await page.getByRole("textbox", { name: "Descripción", exact: true }).fill("Defecto de prueba");
  await page.getByRole("button", { name: "Guardar registro" }).click();
  await expect(page.getByRole("main").getByText("Registro guardado.", { exact: true }).filter({ visible: true })).toBeVisible();
  await page.getByRole("button", { name: "Cerrar inspección" }).click();
  await page.getByRole("button", { name: "Confirmar cierre" }).click();
  await expect(page.getByRole("heading", { name: "Decisión final: Rechazado" })).toBeVisible();
  const citizenPage = await browser.newPage({ baseURL: info.project.use.baseURL, ignoreHTTPSErrors: true });
  try {
    await loginPage(citizenPage, "citizen", true);
    await openHistory(citizenPage, vehicle.matricula);
    await citizenPage.getByRole("link", { name: "Ver detalle", exact: true }).click();
    await citizenPage.getByRole("link", { name: "Agendar reinspección", exact: true }).click();
    await expect(citizenPage).toHaveURL(new RegExp("anterior=" + previous));
    await expect(citizenPage.getByRole("main").getByText("Reinspección vinculada al resultado previo.", { exact: true }).filter({ visible: true })).toBeVisible();
    const slot = await freeSlot(request, citizen, futureSlot(36));
    await citizenPage.getByRole("listitem").filter({ has: citizenPage.getByRole("button", { name: /Centro E2E/ }) }).getByRole("link", { name: "Elegir" }).click();
    await citizenPage.getByLabel("Fecha (Santo Domingo)").fill(dominicanDay(slot));
    await citizenPage.getByRole("button", { name: "Consultar horarios" }).click();
    await citizenPage.getByRole("link", { name: dominicanDateTime(slot) }).first().click();
    await citizenPage.getByRole("button", { name: "Simular pago" }).click();
    await expect(citizenPage.getByRole("heading", { name: "Pago aprobado" })).toBeVisible({ timeout: 25000 });
    await citizenPage.getByRole("link", { name: "Ver cita", exact: true }).click();
    await expect(citizenPage.getByRole("link", { name: "Ver inspección anterior", exact: true })).toHaveAttribute("href", "/ciudadano/inspecciones/" + previous);
    const reassigned = new URL(citizenPage.url()).pathname.split("/").at(-1);
    const response = await request.get(endpoint("/api/citas/" + reassigned), { headers: citizen });
    expect(response.status()).toBe(200);
    expect(await response.json()).toMatchObject({ inspeccionAnteriorId: previous, vehiculoId: vehicle.id });

    const admin = await authorize(request, "admin");
    const assignment = await request.put(endpoint("/api/citas/" + reassigned + "/inspector"), {
      headers: admin, data: { inspectorId: ids.inspector },
    });
    expect(assignment.status()).toBe(200);
    await page.goto("/inspector");
    await page.getByRole("listitem").filter({ hasText: reassigned }).getByRole("button", { name: "Iniciar inspección" }).click();
    await expect(page).toHaveURL(/\/inspector\/inspecciones\/[\w-]+$/);
    const reinspection = new URL(page.url()).pathname.split("/").at(-1)!;
    await page.getByRole("checkbox", { name: /matrícula y el VIN/ }).check();
    await page.getByRole("button", { name: "Continuar al registro" }).click();
    await page.getByRole("button", { name: "Guardar registro" }).click();
    await expect(page.getByRole("main").getByText("Registro guardado.", { exact: true }).filter({ visible: true })).toBeVisible();
    await page.getByRole("button", { name: "Cerrar inspección" }).click();
    await page.getByRole("button", { name: "Confirmar cierre" }).click();
    await expect(page.getByRole("heading", { name: "Decisión final: Aprobado" })).toBeVisible();

    await citizenPage.goto("/ciudadano/inspecciones/" + previous);
    await expect(citizenPage.locator("main").getByRole("link", { name: /Aprobado/ })).toHaveAttribute("href", "/ciudadano/inspecciones/" + reinspection);
    const linked = await request.get(endpoint("/api/inspecciones/" + previous + "/reinspecciones"), { headers: citizen });
    expect(linked.status()).toBe(200);
    expect((await linked.json()).items).toEqual(expect.arrayContaining([expect.objectContaining({ id: reinspection })]));
  } finally {
    await citizenPage.close();
  }
});

test("PA-05 / PA-06 / PA-07 / PA-10 cierra, consulta historial y emite QR/PDF desde la interfaz", async ({ request, page }, info) => {
  test.setTimeout(100_000);
  const { vehicle, payment, citizen } = await prepareAssignedAppointment(request, info.project.name === "inspector-tablet-touch" ? 11 : 7);
  await loginPage(page, "inspector");
  const appointment = page.getByRole("listitem").filter({ hasText: payment.citaId! });
  const start = appointment.getByRole("button", { name: "Iniciar inspección" });
  await expect(start).toBeVisible();
  if (info.project.name === "inspector-tablet-touch") {
    const bounds = await start.boundingBox();
    expect(bounds?.width).toBeGreaterThanOrEqual(44);
    expect(bounds?.height).toBeGreaterThanOrEqual(44);
    await start.tap();
  } else {
    await start.click();
  }
  await expect(page).toHaveURL(/\/inspector\/inspecciones\/[\w-]+$/);
  const id = new URL(page.url()).pathname.split("/").at(-1)!;
  await page.getByRole("checkbox", { name: "Confirmo que la matrícula y el VIN corresponden al vehículo presente." }).check();
  await page.getByRole("button", { name: "Continuar al registro" }).click();
  const cancellation = await request.post(endpoint("/api/citas/" + payment.citaId + "/cancelacion"), {
    headers: idem(citizen), data: { motivo: "Inspección iniciada" },
  });
  expect(cancellation.status()).toBe(409);
  const close = page.getByRole("button", { name: "Cerrar inspección" });
  await expect(close).toBeDisabled();
  await page.getByRole("button", { name: "Guardar registro" }).click();
  await expect(page.getByRole("main").getByText("Registro guardado.", { exact: true }).filter({ visible: true })).toBeVisible();
  await close.focus();
  await page.keyboard.press("Enter");
  const confirmation = page.getByRole("dialog", { name: "Confirmar resultado" });
  await expect(confirmation.getByRole("button", { name: "Cerrar", exact: true })).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(confirmation).toBeHidden();
  await expect(close).toBeFocused();
  await page.keyboard.press("Enter");
  await confirmation.getByRole("button", { name: "Confirmar cierre" }).click();
  await expect(page.getByRole("heading", { name: "Decisión final: Aprobado", exact: true })).toBeVisible();

  await page.context().clearCookies();
  await loginPage(page, "citizen");
  await openHistory(page, vehicle.matricula);
  await page.getByRole("link", { name: "Rechazadas" }).click();
  await expect(page).toHaveURL(/resultado=Rechazado/);
  await expect(page.getByRole("main").getByText(/No hay inspecciones/).filter({ visible: true })).toBeVisible();
  await expect(page.getByRole("link", { name: "Ver detalle" })).toHaveCount(0);
  await page.getByRole("link", { name: "Aprobadas" }).click();
  await page.getByRole("link", { name: "Ver detalle" }).click();
  await expect(page).toHaveURL(new RegExp("/ciudadano/inspecciones/" + id + "$"));
  await page.getByRole("button", { name: "Solicitar certificado" }).click();
  await expect(page).toHaveURL(/\/ciudadano\/certificados\/[\w-]+$/);
  const certificateId = new URL(page.url()).pathname.split("/").at(-1)!;
  const download = page.getByRole("button", { name: "Descargar PDF" });
  await expect(download).toBeVisible({ timeout: 40_000 });
  const downloaded = page.waitForEvent("download");
  await download.click();
  const downloadEvent = await downloaded;
  expect(downloadEvent.suggestedFilename()).toBe("certificado-" + certificateId + ".pdf");
  await downloadEvent.saveAs(info.outputPath("certificado.pdf"));
  const pdfPath = "/api/certificados/" + certificateId + "/pdf";
  const pdf = await page.request.get(pdfPath);
  expect(pdf.status()).toBe(200);
  const pdfBytes = await pdf.body();
  expect(pdfBytes.subarray(0, 4).toString()).toBe("%PDF");
  const repeatedDownload = await page.request.get(pdfPath);
  expect(repeatedDownload.ok()).toBe(true);
  expect(await repeatedDownload.body()).toEqual(pdfBytes);
  const metadata = await request.get(endpoint("/api/certificados/" + certificateId), { headers: citizen });
  expect(metadata.ok()).toBe(true);
  expect(await metadata.json()).toMatchObject({
    id: certificateId, estado: "EMITIDO", hashPdf: createHash("sha256").update(pdfBytes).digest("hex"),
  });
  expect((await request.get(pdfPath)).status()).toBe(401);

  await page.getByRole("link", { name: "Abrir verificación pública" }).click();
  await expect(page).toHaveURL(new RegExp("/verificar/" + certificateId + "\\?hash=[0-9a-f]{64}$"));
  const url = new URL(page.url());
  const main = page.getByRole("main");
  await expect(main.getByText("Centro E2E")).toBeVisible();
  await expect(main.locator("dd")).toHaveCount(4);
  await expect(main.getByText(/ciudadano1@example\.test/)).toHaveCount(0);
  url.searchParams.set("hash", url.searchParams.get("hash") === "a".repeat(64) ? "b".repeat(64) : "a".repeat(64));
  await page.goto(url.href);
  await expect(main.getByText("Integridad no válida", { exact: true })).toBeVisible();
  await page.goto("/verificar/90000000-0000-4000-8000-000000000001?hash=" + "a".repeat(64));
  await expect(main.getByText("Certificado no encontrado", { exact: true })).toBeVisible();
});

test("PA-05 / PA-06 / PA-10 muestra el rechazo y ofrece una reinspección vinculada", async ({ request, page }, info) => {
  test.setTimeout(90_000);
  const offset = info.project.name === "inspector-tablet-touch" ? 17 : 15;
  const { inspection, vehicle, inspector } = await prepareInspection(request, offset);
  const catalog = async (type: string, query?: Record<string, string>) => {
    const resource = await request.get(endpoint("/api/catalogos/" + type), { headers: inspector, params: query });
    expect(resource.ok()).toBeTruthy();
    const body: Items<CatalogoItem> = await resource.json();
    expect(body.items.length).toBeGreaterThan(0);
    return body.items[0];
  };
  const category = await catalog("defectos-categorias-v1");
  const subcategory = await catalog("defectos-subcategorias-v1", { padreId: category.id });
  const path = endpoint("/api/inspecciones/" + inspection.id);
  const record = await request.put(path + "/registro", {
    headers: inspector, data: { versionEsperada: inspection.version, defectos: [{
      categoria: category.nombre, subcategoria: subcategory.nombre, descripcion: "Defecto grave de prueba",
      severidad: "Grave", cantidad: 1,
    }] },
  });
  expect(record.status()).toBe(200);
  const saved: Inspeccion = await record.json();
  const close = await request.post(path + "/cierre", {
    headers: idem(inspector), data: { versionEsperada: saved.version },
  });
  expect(close.status()).toBe(200);
  expect(await close.json()).toMatchObject({
    estado: "CERRADA", resultado: "Rechazado", g: 1, m: inspection.m, versionReglas: inspection.versionReglas,
  });
  const edit = await request.put(path + "/registro", {
    headers: inspector, data: { versionEsperada: saved.version, defectos: [] },
  });
  expect(edit.status()).toBe(409);

  await loginPage(page, "citizen");
  await expect(page).toHaveURL(/\/ciudadano\/?$/);
  await openHistory(page, vehicle.matricula);
  await page.getByRole("link", { name: "Rechazadas" }).click();
  await page.getByRole("link", { name: "Ver detalle" }).click();
  await expect(page.getByRole("heading", { name: "Rechazado", exact: true })).toBeVisible();
  await expect(page.getByRole("button", { name: "Solicitar certificado" })).toHaveCount(0);
  await expect(page.getByRole("link", { name: "Agendar reinspección" })).toHaveAttribute("href",
    "/ciudadano/citas/nueva?vehiculo=" + vehicle.id + "&anterior=" + inspection.id,
  );
});
