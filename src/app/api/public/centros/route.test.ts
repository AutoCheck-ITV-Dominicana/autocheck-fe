// @vitest-environment node

import { beforeEach, describe, expect, it, vi } from "vitest";
import { GET } from "./route";

const pool = vi.hoisted(() => vi.fn());
vi.mock("@/shared/db/postgres", () => ({ getPostgresPool: pool }));
vi.mock("next/server", async importOriginal => ({
  ...await importOriginal<typeof import("next/server")>(),
  connection: vi.fn(),
}));

describe("directorio público de centros", () => {
  beforeEach(() => pool.mockReset());

  it("devuelve el catálogo sin base configurada y desactiva la caché", async () => {
    pool.mockReturnValue(null);
    const response = await GET();
    const data = await response.json();
    expect(response.headers.get("cache-control")).toBe("no-store");
    expect(data.source).toBe("catalog");
    expect(data.items).toHaveLength(6);
  });

  it("conserva un directorio vacío y distingue una consulta fallida", async () => {
    const query = vi.fn().mockResolvedValueOnce({ rows: [] }).mockRejectedValueOnce(new Error("interno"));
    pool.mockReturnValue({ query });
    expect(await (await GET()).json()).toEqual({ source: "database", items: [] });
    expect(await (await GET()).json()).toMatchObject({ source: "fallback" });
  });

  it("limita los campos públicos y conserva el conteo de cero rampas activas", async () => {
    const query = vi.fn().mockResolvedValue({ rows: [{
      id: "center-id", nombre: "Centro", direccion: "Santiago", rampas: 0, contactoInterno: "privado",
    }] });
    pool.mockReturnValue({ query });
    const data = await (await GET()).json();
    expect(data).toEqual({ source: "database", items: [{
      id: "center-id", nombre: "Centro", direccion: "Santiago", rampas: 0,
      provincia: "Santiago", municipio: "Santiago de los Caballeros",
      lat: 19.4586, lng: -70.6928,
    }] });
    expect(query).toHaveBeenCalledWith(expect.stringMatching(/FILTER \(WHERE r\."Active"\)[\s\S]*WHERE c\."Active" = true/));
  });
});
