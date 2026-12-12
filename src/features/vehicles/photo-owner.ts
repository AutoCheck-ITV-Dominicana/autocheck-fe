import "server-only";
import type { ApiResult } from "@/shared/api/client";
import type { Operations, Vehiculo } from "@/shared/api/contract.generated";
import { pageSize } from "@/shared/forms/portal-input";

type VehicleList = "GET /api/vehiculos";

export async function checkPhotoOwner(
  vehicle: Vehiculo,
  list: (input: Operations[VehicleList]["input"]) => Promise<ApiResult<VehicleList> | null>,
) {
  // The plate filter is a substring search. Only the exact ID in the actor's list proves ownership.
  for (let pagina = 1; ; pagina += 1) {
    const result = await list({ query: { matricula: vehicle.matricula, pagina, tamano: pageSize } });
    if (!result?.ok) return { owned: false as const, failure: result };
    if (result.body.items.some(item => item.id === vehicle.id)) return { owned: true as const };
    if (result.body.items.length < pageSize) return { owned: false as const, failure: null };
  }
}
