import { portalRequest } from "@/features/inspections/backend";
import { pageSize } from "@/shared/forms/portal-input";
import type { CatalogoItem, CatalogoTipo } from "@/shared/api/contract.generated";

async function loadCatalog(tipo: CatalogoTipo): Promise<CatalogoItem[] | null> {
  const items: CatalogoItem[] = [];
  for (let pagina = 1; pagina <= 500000; pagina++) {
    const result = await portalRequest("GET /api/catalogos/{tipo}", {
      params: { tipo },
      query: { pagina, tamano: pageSize },
    });
    if (!result?.ok) return null;
    items.push(...result.body.items);
    if (result.body.items.length < pageSize) return items;
  }
  return items;
}

export type VehicleCatalogMaps = {
  resolve: (vehicle: { modeloId: string; colorId: string; matricula: string }) => {
    marcaNombre: string;
    modeloNombre: string;
    colorNombre: string;
  };
};

export async function loadVehicleCatalogMaps(): Promise<VehicleCatalogMaps> {
  const [brands, models, colors] = await Promise.all([
    loadCatalog("marcas"),
    loadCatalog("modelos"),
    loadCatalog("colores"),
  ]);

  const brandMap = new Map(brands?.map((item) => [item.id, item.nombre]) ?? []);
  const modelMap = new Map(models?.map((item) => [item.id, item]) ?? []);
  const colorMap = new Map(colors?.map((item) => [item.id, item.nombre]) ?? []);

  return {
    resolve: ({ modeloId, colorId, matricula }) => {
      const model = modelMap.get(modeloId);
      const marcaNombre = model?.padreId ? (brandMap.get(model.padreId) ?? "Vehículo") : "Vehículo";
      return {
        marcaNombre,
        modeloNombre: model?.nombre ?? matricula,
        colorNombre: colorMap.get(colorId) ?? "No especificado",
      };
    },
  };
}
