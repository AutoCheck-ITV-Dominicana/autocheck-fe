import { render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { Historial, Inspeccion } from "@/shared/api/contract.generated";
import { CitizenInspection, VehicleHistory } from "./screens";

const { request } = vi.hoisted(() => ({ request: vi.fn() }));
vi.mock("@/features/identity/guards", () => ({ requireRole: async () => ({ rol: "Ciudadano" }) }));
vi.mock("@/features/inspections/backend", () => ({
  portalRequest: request,
  portalError: () => "El recurso no existe o no está disponible para tu cuenta.",
}));

const id = "fb63d19e-ffa4-4651-b0d5-db433868b269";
const inspection: Inspeccion = {
  id, vehiculoId: id, centroId: id, rampaId: id, inspectorId: id, inspeccionAnteriorId: null,
  inicioUtc: "2026-11-25T21:00:00Z", cierreUtc: "2026-11-25T22:00:00Z",
  estado: "CERRADA", resultado: "Rechazado", versionReglas: "V1", version: 3,
  defectos: [], m: 3, l: 4, md: 0, g: 0,
};
const entries: Historial[] = Array.from({ length: 20 }, (_, index) => ({
  id: "fb63d19e-ffa4-4651-b0d5-" + String(index).padStart(12, "0"), cierreUtc: inspection.cierreUtc, resultado: inspection.resultado,
  versionReglas: "V1", centroId: id, inspeccionAnteriorId: null, m: 3, l: 4, md: 0, g: 0,
}));

function route(query: Record<string, string> = {}) {
  return { params: Promise.resolve({ id }), searchParams: Promise.resolve(query) };
}

describe("historial y resultado ciudadano", () => {
  beforeEach(() => request.mockReset());

  it.each([
    { id, matricula: "PRUEBA-123" },
    { items: null },
    { items: [null] },
    { items: [{ ...entries[0], cierreUtc: "fecha inválida" }] },
  ])("muestra un aviso cuando la API devuelve un historial inválido (%j)", async (body) => {
    request.mockResolvedValue({ ok: true, body });
    render(await VehicleHistory(route()));

    expect(screen.getByRole("alert")).toHaveTextContent("No se pudo cargar el historial de inspecciones.");
    expect(screen.queryByText("No hay inspecciones cerradas para este filtro.")).not.toBeInTheDocument();
  });

  it("distingue un historial válido sin registros", async () => {
    request.mockResolvedValue({ ok: true, body: { items: [], pagina: 1, siguienteCursor: null } });
    render(await VehicleHistory(route()));
    expect(screen.getByText("No hay inspecciones cerradas para este filtro.")).toBeVisible();
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });

  it("conserva el filtro y avanza una página de 20 registros de una API sin metadatos", async () => {
    request.mockResolvedValue({ ok: true, body: { items: entries } });
    render(await VehicleHistory(route({ resultado: "Aprobado" })));
    expect(screen.queryByRole("link", { name: "Ver detalle" })).not.toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Siguiente página" })).toHaveAttribute("href", expect.stringContaining("pagina=2"));
    expect(screen.getByRole("link", { name: "Siguiente página" })).toHaveAttribute("href", expect.stringContaining("resultado=Aprobado"));
    expect(request).toHaveBeenCalledWith("GET /api/vehiculos/{id}/historial", {
      params: { id }, query: { cursor: undefined, estado: "CERRADA", resultado: "Aprobado", pagina: 1, tamano: 20 },
    });
  });

  it("prioriza el cursor devuelto y no inventa una página al terminar la secuencia", async () => {
    request.mockResolvedValueOnce({ ok: true, body: { pagina: 1, siguienteCursor: "next", items: entries } })
      .mockResolvedValueOnce({ ok: true, body: { pagina: null, siguienteCursor: null, items: entries } });
    const view = render(await VehicleHistory(route()));
    expect(screen.getByRole("link", { name: "Siguiente página" })).toHaveAttribute("href", expect.stringContaining("cursor=next"));
    view.rerender(await VehicleHistory(route({ cursor: "next", pagina: "8" })));
    expect(screen.queryByRole("link", { name: "Siguiente página" })).not.toBeInTheDocument();
    expect(request).toHaveBeenLastCalledWith("GET /api/vehiculos/{id}/historial", {
      params: { id }, query: { cursor: "next", estado: "CERRADA", resultado: undefined, tamano: 20 },
    });
  });

  it.each([403, 404])("presenta una respuesta de acceso genérica para HTTP %s", async (status) => {
    request.mockResolvedValue({ ok: false, status });
    render(await VehicleHistory(route()));
    expect(screen.getByText("El recurso no existe o no está disponible para tu cuenta.")).toBeVisible();
    expect(screen.queryByRole("link", { name: "Ver detalle" })).not.toBeInTheDocument();
  });

  it("ofrece reinspección vinculada para un rechazo y reserva la emisión para un aprobado", async () => {
    request.mockResolvedValueOnce({ ok: true, body: inspection })
      .mockResolvedValueOnce({ ok: true, body: { items: [] } })
      .mockResolvedValueOnce({ ok: true, body: { ...inspection, resultado: "Aprobado" } })
      .mockResolvedValueOnce({ ok: true, body: { items: [] } });
    const view = render(await CitizenInspection(route()));
    expect(screen.queryByRole("button", { name: "Solicitar certificado" })).not.toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Agendar reinspección" })).toHaveAttribute("href", "/ciudadano/citas/nueva?vehiculo=" + id + "&anterior=" + id);
    view.rerender(await CitizenInspection(route()));
    expect(screen.getByRole("button", { name: "Solicitar certificado" })).toBeVisible();
    expect(screen.queryByRole("link", { name: "Agendar reinspección" })).not.toBeInTheDocument();
  });
});
