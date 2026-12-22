import { z } from "zod";
import { uuid } from "@/core/search";
import { dominicanDay } from "@/shared/dates/dominican";

const contractMinYear = 1900;
const contractMaxYear = 2100;

export type VehicleYearBounds = { minYear: number; maxYear: number };

export function currentVehicleYear(date = new Date()) {
  return Number(dominicanDay(date).slice(0, 4));
}

export function vehicleYearBounds(floor?: string, offset?: string, currentYear = currentVehicleYear()): VehicleYearBounds {
  const upper = /^\d+$/.test(offset ?? "") ? Number(offset) : 1;
  const lower = /^\d{4}$/.test(floor ?? "") ? Number(floor) : contractMinYear;
  const maxYear = Math.min(currentYear + upper, contractMaxYear);
  return { minYear: Math.min(Math.max(lower, contractMinYear), maxYear), maxYear };
}

export function vehicleForm({ minYear, maxYear }: VehicleYearBounds, existingYear?: number) {
  return z.object({
    matricula: z.string().trim().regex(/^[a-z0-9-]{1,20}$/i, "Usa hasta 20 letras, números o guiones."),
    vin: z.string().trim().regex(/^[A-HJ-NPR-Z0-9]{17}$/i, "El VIN debe tener 17 caracteres y omitir I, O y Q."),
    anio: z.string().refine((year) => {
      if (!/^[0-9]{4}$/.test(year)) return false;
      const number = Number(year);
      return number === existingYear || (number >= minYear && number <= maxYear);
    }, "Ingresa un año entre " + minYear + " y " + maxYear + "."),
    modeloId: uuid,
    colorId: uuid,
  });
}

export type VehicleValues = z.infer<ReturnType<typeof vehicleForm>>;

const catalogName = z.string().trim().min(1).max(80)
  .refine((value) => /[\p{L}\p{N}]/u.test(value) && /^[\p{L}\p{N} .\/+()&'-]+$/u.test(value));

export const catalogRequestInput = z.object({
  tipo: z.enum(["modelos", "colores"]),
  nombre: catalogName,
  marcaId: z.guid().nullable().optional(),
  marca: catalogName.nullable().optional(),
}).refine(({ tipo, marcaId, marca }) => tipo === "modelos"
  ? Boolean(marcaId) !== Boolean(marca)
  : marcaId == null && marca == null);
