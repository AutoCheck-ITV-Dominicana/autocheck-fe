import { expect, it, vi } from "vitest";
import type { ApiResult } from "@/shared/api/client";
import type { Cita } from "@/shared/api/contract.generated";
import { pageSize } from "@/shared/forms/portal-input";
import { upcomingAppointment } from "./upcoming-appointment";

const base: Cita = {
  id: "appointment", vehiculoId: "vehicle", centroId: "center", rampaId: "ramp", inspectorId: null,
  inicioUtc: "2026-12-14T10:00:00Z", estado: "CONFIRMADA", inspeccionAnteriorId: null,
};

function page(items: Cita[]): ApiResult<"GET /api/citas"> {
  return { ok: true, status: 200, body: { items }, headers: { retryAfter: null, location: null, contentDisposition: null } };
}

it("busca la próxima cita en orden descendente y usa el día de Santo Domingo", async () => {
  const next = { ...base, id: "next", inicioUtc: "2026-12-12T03:50:00Z", inspeccionAnteriorId: "previous-inspection" };
  const past = { ...base, id: "past", inicioUtc: "2026-12-12T03:30:00Z" };
  const list = vi.fn().mockResolvedValueOnce(page(Array.from({ length: pageSize }, () => base)))
    .mockResolvedValueOnce(page([next, past]));

  expect(await upcomingAppointment(new Date("2026-12-12T03:45:00Z"), list)).toEqual({ ok: true, next });
  expect(list).toHaveBeenLastCalledWith({ query: { pagina: 2, tamano: pageSize, estado: "CONFIRMADA", desde: "2026-12-11" } });
});
