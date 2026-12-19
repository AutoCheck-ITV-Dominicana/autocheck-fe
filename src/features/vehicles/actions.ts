"use server";

import { z } from "zod";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { citizenContext } from "@/features/citizen/server";
import { rejected, type Feedback } from "@/features/citizen/forms";
import { searchHref } from "@/core/search";
import { RequestFailure } from "@/shared/api/deadline";
import type { Version } from "@/shared/api/contract.generated";
import { vehicleForm } from "./validation";

type Edit = { id: string; version: Version };

export async function saveVehicle(edit: Edit | null, booking: boolean, input: unknown): Promise<Feedback> {
  const data = vehicleForm.safeParse(input);
  if (!data.success) return rejected(400, null);
  const body = { ...data.data, anio: Number(data.data.anio) };
  try {
    const { api } = await citizenContext();
    const result = edit
      ? await api.request("PATCH /api/vehiculos/{id}", { params: { id: edit.id }, body: { ...body, version: edit.version } })
      : await api.request("POST /api/vehiculos", { body });
    if (!result.ok) {
      if (result.status === 401) redirect("/login?renovar=1");
      return rejected(result.status, result.error);
    }
    revalidatePath("/ciudadano/vehiculos");
    if (booking && !edit) redirect(searchHref("/ciudadano/citas/nueva", { vehiculo: result.body.id }));
    redirect("/ciudadano/vehiculos/" + result.body.id);
  } catch (error) {
    if (!(error instanceof RequestFailure)) throw error;
    return rejected(503, null);
  }
}

export async function archiveVehicle({ id, version }: Edit): Promise<Feedback> {
  try {
    const { api } = await citizenContext();
    const result = await api.request("DELETE /api/vehiculos/{id}", { params: { id }, query: { version } });
    if (!result.ok) {
      if (result.status === 401) redirect("/login?renovar=1");
      return rejected(result.status, result.error);
    }
    revalidatePath("/ciudadano/vehiculos");
    redirect("/ciudadano/vehiculos");
  } catch (error) {
    if (!(error instanceof RequestFailure)) throw error;
    return rejected(503, null);
  }
}


const requestInput = z.object({
  tipo: z.enum(["modelos", "colores"]),
  nombre: z.string().trim().min(1).max(80),
  marcaId: z.guid().optional(),
  marca: z.string().trim().min(1).max(80).optional(),
});

export async function requestCatalogOption(input: unknown): Promise<Feedback> {
  const parsed = requestInput.safeParse(input);
  if (!parsed.success) return rejected(400, null);
  try {
    const { api } = await citizenContext();
    const result = await api.request("POST /api/catalogos/solicitudes", { body: parsed.data });
    if (!result.ok) return rejected(result.status, result.error);
    revalidatePath("/ciudadano/vehiculos");
    return {
      kind: "notice",
      message: result.body.estado === "DISPONIBLE"
        ? "La opción ya está disponible. Actualiza el selector o abre la solicitud en Mis vehículos."
        : "Solicitud recibida. Puedes seguirla en Mis vehículos.",
    };
  } catch (error) {
    if (!(error instanceof RequestFailure)) throw error;
    return rejected(503, null);
  }
}
