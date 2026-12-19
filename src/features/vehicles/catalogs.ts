import type { Vehiculo } from "@/shared/api/contract.generated";

export function vehicleLabels(vehicle: Pick<Vehiculo, "catalogo" | "matricula">) {
  return {
    marcaNombre: vehicle.catalogo?.marca ?? "Vehículo",
    modeloNombre: vehicle.catalogo?.modelo ?? vehicle.matricula,
    colorNombre: vehicle.catalogo?.color ?? "No especificado",
  };
}
