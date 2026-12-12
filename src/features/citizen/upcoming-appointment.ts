import "server-only";
import type { ApiResult } from "@/shared/api/client";
import type { Cita, Operations } from "@/shared/api/contract.generated";
import { dominicanDay } from "@/shared/dates/dominican";
import { pageSize } from "@/shared/forms/portal-input";

type AppointmentList = "GET /api/citas";

export async function upcomingAppointment(
  now: Date,
  list: (input: Operations[AppointmentList]["input"]) => Promise<ApiResult<AppointmentList> | null>,
) {
  let next: Cita | null = null;
  const desde = dominicanDay(now);
  // ListarCitas orders by start time descending. Continue to the closest future appointment.
  for (let pagina = 1; ; pagina += 1) {
    const result = await list({ query: { pagina, tamano: pageSize, estado: "CONFIRMADA", desde } });
    if (!result?.ok) return { ok: false as const, failure: result };
    const items = result.body.items;
    for (const item of items) {
      if (Date.parse(item.inicioUtc) <= now.getTime()) return { ok: true as const, next };
      if (!next || Date.parse(item.inicioUtc) < Date.parse(next.inicioUtc)) next = item;
    }
    if (items.length < pageSize) return { ok: true as const, next };
  }
}
