import { beforeEach, expect, it, vi } from "vitest";
import { readSectionPayload, requireAdminAccess, sectionData } from "@/core/section-server";
import { sectionAccess } from "@/core/access";
import { createCatalogEntry } from "./vehicle-catalog-action";
import { adminMutation } from "./mutation";
import { RequestFailure } from "@/shared/api/deadline";

vi.mock("@/core/section-server", () => ({ requireAdminAccess: vi.fn(), sectionData: vi.fn(), readSectionPayload: vi.fn() }));
vi.mock("./mutation", () => ({
  adminMutation: vi.fn(),
  invalid: (message: string) => ({ kind: "error", message }),
}));

const brandId = "20000000-0000-4000-8000-000000000001";

function entry(tipo: string, nombre: string, marcaId?: string) {
  const data = new FormData();
  data.set("tipo", tipo);
  data.set("nombre", nombre);
  if (marcaId) data.set("marcaId", marcaId);
  return data;
}

beforeEach(() => vi.clearAllMocks());

it.each([
  entry("marcas", "  "), entry("marcas", "!!!"), entry("colores", "Azul 💙"),
  entry("modelos", "Raize"), entry("modelos", "Raize", "00000000-0000-0000-0000-000000000000"),
  entry("colores", "Caoba", brandId), entry("marcas", "A".repeat(81)),
])("rechaza una entrada incompatible con el contrato antes del alta", async (data) => {
  expect(await createCatalogEntry(null, data)).toMatchObject({ kind: "error" });
  expect(requireAdminAccess).not.toHaveBeenCalled();
  expect(sectionData).not.toHaveBeenCalled();
});

it("exige la guarda global con un nombre válido en Unicode", async () => {
  const denied = new Error("NEXT_NOT_FOUND");
  vi.mocked(requireAdminAccess).mockRejectedValueOnce(denied);
  await expect(createCatalogEntry(null, entry("modelos", "  Citroe\u0308n C3  ", brandId))).rejects.toBe(denied);
  expect(requireAdminAccess).toHaveBeenCalledWith(sectionAccess.vehicleCatalog);
  expect(sectionData).not.toHaveBeenCalled();
});

it("normaliza el nombre y exige que el modelo confirmado corresponda a la marca elegida", async () => {
  const api = {} as Awaited<ReturnType<typeof requireAdminAccess>>["api"];
  vi.mocked(requireAdminAccess).mockResolvedValueOnce({ api } as Awaited<ReturnType<typeof requireAdminAccess>>);
  vi.mocked(sectionData).mockResolvedValueOnce({ id: brandId, nombre: "Citroën C3", padreId: null });
  vi.mocked(readSectionPayload).mockImplementation((schema, body) => {
    const parsed = schema.safeParse(body);
    if (!parsed.success) throw new RequestFailure("protocol");
    return parsed.data;
  });
  vi.mocked(adminMutation).mockImplementationOnce(async (execute) => {
    await expect(execute()).rejects.toBeInstanceOf(RequestFailure);
    return { kind: "error", message: "No se pudo confirmar el resultado." };
  });

  await expect(createCatalogEntry(null, entry("modelos", "  Citroe\u0308n C3  ", brandId))).resolves.toMatchObject({ kind: "error" });
  expect(sectionData).toHaveBeenCalledWith(api, "POST /api/catalogos/entradas", {
    body: { tipo: "modelos", nombre: "Citroën C3", marcaId: brandId },
  });
});
