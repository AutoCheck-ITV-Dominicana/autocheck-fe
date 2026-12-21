"use server";

import { z } from "zod";
import { readSectionPayload, requireAdminAccess, sectionData } from "@/core/section-server";
import { sectionAccess } from "@/core/access";
import { uuid } from "@/core/search";
import { RequestFailure } from "@/shared/api/deadline";
import type { AdminFeedback } from "./forms";
import { adminMutation, invalid } from "./mutation";

const entryInput = z.object({
  tipo: z.enum(["marcas", "modelos", "colores"]),
  nombre: z.string().trim().normalize().min(1).max(80)
    .refine((name) => /[\p{L}\p{Nd}]/u.test(name) && /^[\p{L}\p{Nd} .\/+()&'-]+$/u.test(name)
      && !/[\uD800-\uDFFF]/.test(name)),
  marcaId: uuid.transform((id) => id.toLowerCase()).optional(),
}).refine(({ tipo, marcaId }) => (tipo === "modelos") === Boolean(marcaId));

export async function createCatalogEntry(_previous: AdminFeedback, data: FormData): Promise<AdminFeedback> {
  const input = entryInput.safeParse({
    tipo: data.get("tipo"), nombre: data.get("nombre"), marcaId: data.get("marcaId") || undefined,
  });
  if (!input.success) return invalid("Escribe un nombre válido de hasta 80 caracteres y selecciona una marca si estás registrando un modelo.");
  try {
    const { api } = await requireAdminAccess(sectionAccess.vehicleCatalog);
    const { tipo, nombre } = input.data;
    return adminMutation(async () => {
      const result = await sectionData(api, "POST /api/catalogos/entradas", { body: input.data });
      return readSectionPayload(z.object({ id: uuid, nombre: z.literal(nombre),
        padreId: z.literal(input.data.marcaId ?? null) }), result);
    },
      "/admin/catalogo-vehicular", "«" + nombre + "» ya está disponible en " + tipo + ".");
  } catch (error) {
    if (error instanceof RequestFailure) return invalid("No se pudo validar el acceso. Vuelve a intentar.");
    throw error;
  }
}
