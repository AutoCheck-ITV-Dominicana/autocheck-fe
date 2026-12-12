// @vitest-environment node

import { NextRequest } from "next/server";
import sharp from "sharp";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { DELETE, PUT } from "./route";

const getPool = vi.hoisted(() => vi.fn());
vi.mock("@/shared/db/postgres", () => ({ getPostgresPool: getPool }));

const origin = "https://autocheck.test";
const id = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
const vehicle = { id, matricula: "ABC123" };
const context = () => ({ params: Promise.resolve({ id }) });

function request(method: string, options: { origin?: string; body?: string; anonymous?: boolean } = {}) {
  const headers = new Headers({ "content-type": "application/json", origin: options.origin ?? origin });
  if (!options.anonymous) headers.set("cookie", "autocheck-access=synthetic-session");
  return new NextRequest(`${origin}/api/vehiculos/${id}/foto`, { method, headers, body: options.body });
}

const upstream = vi.fn();

describe("fotos de vehículos", () => {
  beforeEach(() => {
    getPool.mockReset().mockReturnValue(null);
    upstream.mockReset();
    vi.stubEnv("AUTOCHECK_API_URL", "https://api.test");
    vi.stubEnv("AUTOCHECK_APP_ORIGIN", origin);
    vi.stubGlobal("fetch", upstream);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
  });

  function allowOwner() {
    upstream.mockResolvedValueOnce(Response.json(vehicle));
    upstream.mockResolvedValueOnce(Response.json({ items: [vehicle] }));
  }

  it.each([PUT, DELETE])("rechaza solicitudes de otro origen antes de consultar al backend", async handler => {
    expect((await handler(request(handler.name, { origin: "https://otro.test" }), context())).status).toBe(403);
    expect(upstream).not.toHaveBeenCalled();
    expect(getPool).not.toHaveBeenCalled();
  });

  it("requiere sesión y conserva el rechazo de una sesión expirada", async () => {
    expect((await DELETE(request("DELETE", { anonymous: true }), context())).status).toBe(401);
    upstream.mockResolvedValueOnce(Response.json({ codigo: "SESION_EXPIRADA" }, { status: 401 }));
    expect((await DELETE(request("DELETE"), context())).status).toBe(401);
    expect(getPool).not.toHaveBeenCalled();
  });

  it.each([PUT, DELETE])("rechaza a quien tiene acceso de lectura pero no es titular", async handler => {
    upstream.mockResolvedValueOnce(Response.json(vehicle));
    upstream.mockResolvedValueOnce(Response.json({ items: [] }));
    expect((await handler(request(handler.name), context())).status).toBe(403);
    expect(getPool).not.toHaveBeenCalled();
  });

  it.each([
    JSON.stringify({ dataUrl: "data:image/gif;base64,R0lGODlh" }),
    JSON.stringify({ dataUrl: "data:image/png;base64,AA==" }),
    JSON.stringify({ dataUrl: "data:image/png;base64,iVBORw0KGgo=" }),
    `{"dataUrl":"${"A".repeat(900_000)}"}`,
  ])("rechaza JSON o imágenes fuera de los límites admitidos", async body => {
    allowOwner();
    expect((await PUT(request("PUT", { body }), context())).status).toBe(400);
    expect(getPool).not.toHaveBeenCalled();
  });

  it("normaliza la imagen, guarda y elimina en memoria cuando falta DATABASE_URL", async () => {
    const { readVehiclePhotos } = await import("@/features/vehicles/photo-store");
    const png = await sharp({ create: { width: 2, height: 2, channels: 3, background: "#0040a2" } }).png().toBuffer();
    const body = JSON.stringify({ dataUrl: `data:image/png;base64,${png.toString("base64")}` });
    allowOwner();
    const saved = await PUT(request("PUT", { body }), context());
    expect(saved.status).toBe(200);
    expect(saved.headers.get("cache-control")).toBe("no-store");
    const { dataUrl } = await saved.json();
    expect(dataUrl).toMatch(/^data:image\/webp;base64,/);
    expect(await readVehiclePhotos([id])).toEqual({ [id]: dataUrl });

    allowOwner();
    expect((await DELETE(request("DELETE"), context())).status).toBe(200);
    expect(await readVehiclePhotos([id])).toEqual({});
  });

  it("devuelve 503 sanitizado si PostgreSQL falla y no borra en memoria", async () => {
    const query = vi.fn().mockRejectedValue(new Error("detalle interno de PostgreSQL"));
    getPool.mockReturnValue({ query });
    allowOwner();
    const response = await DELETE(request("DELETE"), context());
    expect(response.status).toBe(503);
    expect(await response.text()).toBe("");
    expect(query).toHaveBeenCalledWith(expect.stringContaining("$1::uuid"), [id]);
  });
});
