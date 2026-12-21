import { expect, type APIRequestContext, type APIResponse, type Page, type Response } from "@playwright/test";
import { randomUUID } from "node:crypto";
import type { Bloque, Inspeccion, Pago, Session, Vehiculo } from "../../src/shared/api/contract.generated";
import { dominicanDay } from "../../src/shared/dates/dominican";
import { actors, ids } from "./srs";

const upstream = "http://127.0.0.1:" + (process.env.AUTOCHECK_E2E_BACKEND_PORT ?? "3401");
type Actor = keyof typeof actors;
const fixtureSessions = new Map<Actor, Session>();

export function endpoint(path: string) { return upstream + path; }

export async function retryAuthQuota<T extends APIResponse | Response>(action: () => Promise<T>): Promise<T> {
  const response = await action();
  if (response.status() !== 429 || (await response.json()).codigo === "CUENTA_BLOQUEADA") return response;
  const wait = Number(response.headers()["retry-after"] ?? 60);
  if (!Number.isFinite(wait) || wait < 1 || wait > 60) return response;
  await new Promise(resolve => setTimeout(resolve, (wait + 1) * 1000));
  return action();
}

export async function loginPage(page: Page, actor: Actor | { correo: string; contrasena: string }, retryRateLimit = false) {
  const credentials = typeof actor === "string" ? actors[actor] : actor;
  await page.goto("/login");
  await page.getByLabel("Correo electrónico").filter({ visible: true }).fill(credentials.correo);
  await page.getByLabel("Contraseña", { exact: true }).filter({ visible: true }).fill(credentials.contrasena);
  const login = () => page.getByRole("button", { name: "Iniciar sesión" }).click();
  if (!retryRateLimit) return login();
  await retryAuthQuota(async () => {
    const pending = page.waitForResponse(response => new URL(response.url()).pathname === "/api/session/login");
    await login();
    return pending;
  });
}

async function checked<T>(response: APIResponse, expected: number): Promise<T> {
  expect(response.status(), response.url()).toBe(expected);
  return response.json();
}

export async function authorize(request: APIRequestContext, actor: Actor) {
  let session = fixtureSessions.get(actor);
  if (!session || Date.parse(session.expiraUtc) - Date.now() < 60_000) {
    session = await checked<Session>(await request.post(endpoint("/api/auth/login"), { data: actors[actor] }), 200);
    fixtureSessions.set(actor, session);
  }
  return { Authorization: "Bearer " + session.accessToken };
}

export function idem(headers: Record<string, string>, key = randomUUID()) {
  return { ...headers, "Idempotency-Key": key };
}

export async function createVehicle(request: APIRequestContext, headers: Record<string, string>) {
  const suffix = randomUUID().replaceAll("-", "").slice(0, 12).toUpperCase().replaceAll("I", "1");
  return checked<Vehiculo>(await request.post(endpoint("/api/vehiculos"), {
    headers, data: { matricula: "E2E-" + suffix, vin: "E2EAC" + suffix, anio: 2020, modeloId: ids.model, colorId: ids.color },
  }), 201);
}

export function futureSlot(offset: number) {
  const halfHour = 30 * 60_000;
  return new Date((Math.ceil(Date.now() / halfHour) + 48 + offset) * halfHour).toISOString();
}

export async function freeSlot(request: APIRequestContext, headers: Record<string, string>, earliest: string) {
  const minimum = Date.parse(earliest);
  for (let offset = 0; offset < 3; offset++) {
    const date = dominicanDay(new Date(minimum + offset * 86400000));
    const path = endpoint("/api/centros/" + ids.center + "/disponibilidad?fecha=" + date);
    const { bloques } = await checked<{ bloques: Bloque[] }>(await request.get(path, { headers }), 200);
    const block = bloques.find(({ rampaId, estado, inicioUtc }) =>
      rampaId === ids.ramp && estado === "LIBRE" && Date.parse(inicioUtc) >= minimum);
    if (block) return block.inicioUtc;
  }
  throw new Error("No hay horario libre en los próximos tres días para la rampa E2E.");
}

export async function startPayment(request: APIRequestContext, headers: Record<string, string>, vehicle: Vehiculo, starts: string) {
  const data = { vehiculoId: vehicle.id, centroId: ids.center, rampaId: ids.ramp, inicioUtc: starts, demoraSegundos: 4 };
  return checked<{ intentoId: string; retencionId: string; expiraUtc: string }>(
    await request.post(endpoint("/api/pagos/intentos"), { headers, data }), 201,
  );
}

export async function awaitPayment(request: APIRequestContext, headers: Record<string, string>, intentoId: string) {
  const path = endpoint("/api/pagos/intentos/" + intentoId);
  await expect.poll(async () => (await checked<Pago>(await request.get(path, { headers }), 200)).estado,
    { timeout: 25_000 }).toBe("APROBADO");
  return checked<Pago>(await request.get(path, { headers }), 200);
}

export async function prepareAssignedAppointment(request: APIRequestContext, offset: number) {
  const citizen = await authorize(request, "citizen");
  const admin = await authorize(request, "admin");
  const vehicle = await createVehicle(request, citizen);
  const starts = await freeSlot(request, citizen, futureSlot(offset));
  const attempt = await startPayment(request, idem(citizen), vehicle, starts);
  const payment = await awaitPayment(request, citizen, attempt.intentoId);
  expect(payment.citaId).toBeTruthy();
  const assignment = await request.put(endpoint("/api/citas/" + payment.citaId + "/inspector"), {
    headers: admin, data: { inspectorId: ids.inspector },
  });
  expect(assignment.status()).toBe(200);
  return { vehicle, payment, citizen };
}

export async function prepareInspection(request: APIRequestContext, offset: number) {
  const context = await prepareAssignedAppointment(request, offset);
  const inspector = await authorize(request, "inspector");
  const inspection = await checked<Inspeccion>(await request.post(endpoint("/api/inspecciones"), {
    headers: idem(inspector), data: { citaId: context.payment.citaId },
  }), 201);
  return { ...context, inspection, inspector };
}
