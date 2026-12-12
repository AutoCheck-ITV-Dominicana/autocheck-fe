import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, expect, it, vi } from "vitest";
import { portalRequest } from "@/features/inspections/backend";
import type { Cita, Usuario } from "@/shared/api/contract.generated";
import { pageSize } from "@/shared/forms/portal-input";
import { assignInspector } from "./actions";
import { Assignments } from "./workspace";

const session = vi.hoisted(() => ({ permisos: ["centros.gestionar", "usuarios.gestionar"] }));
vi.mock("./access", () => ({ adminAccess: vi.fn(async () => session) }));
vi.mock("./actions", () => ({ assignInspector: vi.fn(), updateAccess: vi.fn() }));
vi.mock("@/features/identity/guards", () => ({ requireRole: vi.fn() }));
vi.mock("@/features/inspections/backend", () => ({ portalRequest: vi.fn(), portalError: vi.fn() }));

const center = "00000000-0000-4000-8000-000000000001";
const appointment: Cita = {
  id: "00000000-0000-4000-8000-000000000002",
  vehiculoId: "00000000-0000-4000-8000-000000000003",
  rampaId: "00000000-0000-4000-8000-000000000004",
  centroId: center,
  inicioUtc: "2026-12-12T15:00:00Z",
  estado: "CONFIRMADA",
  inspectorId: null,
  inspeccionAnteriorId: null,
};
const inspector: Usuario = {
  id: "00000000-0000-4000-8000-000000000005", centroId: center, nombre: "Inspectora del centro",
  correo: "inspectora@example.test", celular: "8095550100", rol: "Inspector", permisos: [],
  activo: true, version: 1, cedula: null, archivadoUtc: null,
};
const headers = { location: null, retryAfter: null, contentDisposition: null };

beforeEach(() => {
  vi.resetAllMocks();
  session.permisos = ["centros.gestionar", "usuarios.gestionar"];
  vi.mocked(portalRequest).mockResolvedValueOnce({ ok: true, status: 200, body: { items: [appointment] }, headers });
});

it("permite asignar una cita con un inspector de su centro que aparece en la segunda página", async () => {
  const firstPage = Array.from({ length: pageSize }, (_, index) => ({
    ...inspector, id: `00000000-0000-4000-8000-${String(index + 10).padStart(12, "0")}`,
    centroId: "00000000-0000-4000-8000-000000000006", nombre: "Inspector de otro centro",
  }));
  vi.mocked(portalRequest)
    .mockResolvedValueOnce({ ok: true, status: 200, headers, body: { items: firstPage, pagina: 1, siguienteCursor: null } })
    .mockResolvedValueOnce({ ok: true, status: 200, headers, body: { items: [inspector], pagina: 2, siguienteCursor: null } });
  vi.mocked(assignInspector).mockResolvedValue(null);
  const user = userEvent.setup();
  render(await Assignments({ search: {} }));

  expect(portalRequest).toHaveBeenCalledWith("GET /api/usuarios", {
    query: { rol: "Inspector", activo: true, pagina: 2, tamano: pageSize },
  });
  expect(screen.queryByRole("option", { name: "Inspector de otro centro" })).not.toBeInTheDocument();
  await user.selectOptions(screen.getByRole("combobox", { name: "Inspector" }), inspector.id);
  await user.click(screen.getByRole("button", { name: "Asignar inspector" }));
  expect(assignInspector).toHaveBeenCalledWith(appointment.id, null, expect.any(FormData));
  expect(vi.mocked(assignInspector).mock.calls[0][2].get("inspectorId")).toBe(inspector.id);
});

it("permite introducir el identificador cuando el administrador solo puede gestionar centros", async () => {
  session.permisos = ["centros.gestionar"];
  render(await Assignments({ search: {} }));

  expect(portalRequest).toHaveBeenCalledTimes(1);
  expect(screen.getByRole("textbox", { name: "Identificador del inspector" })).toBeRequired();
  expect(screen.getByRole("button", { name: "Asignar inspector" })).toBeEnabled();
});
