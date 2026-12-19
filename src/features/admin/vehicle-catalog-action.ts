"use server";

import { z } from "zod";
import { requireAdminAccess, sectionData } from "@/core/section-server";
import { sectionAccess } from "@/core/access";
import { RequestFailure } from "@/shared/api/deadline";
import type { AdminFeedback } from "./forms";
import { adminMutation, invalid } from "./mutation";

const entryInput = z.object({
  tipo: z.enum(["marcas", "modelos", "colores"]),
  nombre: z.string().trim().min(1).max(80),
  marcaId: z.guid().optional(),
}).refine(({ tipo, marcaId }) => (tipo === "modelos") === Boolean(marcaId));

export async function createCatalogEntry(_previous: AdminFeedback, data: FormData): Promise<AdminFeedback> {
  const input = entryInput.safeParse({
    tipo: data.get("tipo"), nombre: data.get("nombre"), marcaId: data.get("marcaId") || undefined,
  });
  if (!input.success) return invalid("Escribe un nombre y selecciona una marca si estás registrando un modelo.");
  try {
    const { api } = await requireAdminAccess(sectionAccess.vehicleCatalog);
    const { tipo, nombre } = input.data;
    return adminMutation(() => sectionData(api, "POST /api/catalogos/entradas", { body: input.data }),
      "/admin/catalogo-vehicular", "«" + nombre + "» ya está disponible en " + tipo + ".");
  } catch (error) {
    if (error instanceof RequestFailure) return invalid("No se pudo validar el acceso. Vuelve a intentar.");
    throw error;
  }
}
