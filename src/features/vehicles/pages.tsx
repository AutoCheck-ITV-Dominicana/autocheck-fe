import { notFound } from "next/navigation";
import { CarFront, Plus } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { ButtonLink } from "@/components/ui/controls";
import { DataTable } from "@/components/ui/data-table";
import { Card } from "@/components/ui/layout";
import { pageNumber, pageSize, searchHref, uuid } from "@/core/search";
import { sectionData } from "@/core/section-server";
import { CitizenPage } from "@/features/citizen/server";
import type { CatalogoItem } from "@/shared/api/contract.generated";
import type { citizenContext } from "@/features/citizen/server";
import { archiveVehicle, requestCatalogOption, saveVehicle } from "./actions";
import { ArchiveVehicle, VehicleForm } from "./form";
import { currentVehicleYear } from "./validation";
import { configuredVehicleYears } from "./year-config";

const path = "/ciudadano/vehiculos";

async function catalog(api: Awaited<ReturnType<typeof citizenContext>>["api"], tipo: "marcas" | "colores") {
  const entries: CatalogoItem[] = [];
  for (let pagina = 1; pagina <= 500000; pagina++) {
    const { items } = await sectionData(api, "GET /api/catalogos/{tipo}", { params: { tipo }, query: { pagina, tamano: pageSize, orden: "frecuencia", direccion: "desc" } });
    entries.push(...items);
    if (items.length < pageSize) break;
  }
  return entries;
}

export function VehiclesPage({ page }: { page: unknown }) {
  const pagina = pageNumber.parse(page);
  return <CitizenPage title="Mis vehículos" render={async ({ api }) => {
    const { items } = await sectionData(api, "GET /api/vehiculos", { query: { pagina, tamano: pageSize } });
    return <>
      <div className="flex justify-end">
        <ButtonLink href={path + "/nuevo"}><Plus className="size-4" aria-hidden /> Registrar vehículo</ButtonLink>
      </div>
      <Card>
        <DataTable caption="Vehículos activos" page={pagina} pageHref={(next) => searchHref(path, { pagina: next })}
          state={{ status: "ready", rows: items, hasNext: items.length === pageSize && pagina < 500000 }}
          rowKey={(row) => row.id} columns={[
            { id: "matricula", heading: "Matrícula", render: (row) => <span className="font-bold text-primary">{row.matricula}</span> },
            { id: "vin", heading: "VIN", render: (row) => <span className="font-mono text-xs text-muted">{row.vin}</span> },
            { id: "anio", heading: "Año", render: (row) => row.anio },
            { id: "estado", heading: "Estado", render: () => <Badge status="Activo" /> },
            { id: "acciones", heading: "Acciones", render: (row) => <ButtonLink href={path + "/" + row.id}>Editar {row.matricula}</ButtonLink> },
          ]} />
      </Card>
    </>;
  }} />;
}

export function VehicleEditor({ id, booking = false, requestId }: { id?: string; booking?: boolean; requestId?: unknown }) {
  if (id !== undefined && !uuid.safeParse(id).success) notFound();

  return <CitizenPage title={id ? "Editar vehículo" : "Registrar vehículo"} render={async ({ api }) => {
    const [vehicle, brands, colors, requests] = await Promise.all([
      id ? sectionData(api, "GET /api/vehiculos/{id}", { params: { id } }) : null,
      catalog(api, "marcas"), catalog(api, "colores"),
      !id && uuid.safeParse(requestId).success
        ? api.request("GET /api/catalogos/solicitudes", { query: { id: String(requestId) } })
        : null,
    ]);
    const selected = requests?.ok ? requests.body.items.find((item) =>
      item.id === requestId && item.estado === "DISPONIBLE" && item.catalogoId) : undefined;
    const entry = selected?.opcion;
    const labels = vehicle?.catalogo;
    const brandId = labels?.marcaId ?? entry?.padreId;
    if (brandId && !brands.some((item) => item.id === brandId)) {
      brands.unshift({ id: brandId, nombre: labels?.marca ?? selected?.marca ?? "Marca", padreId: null });
    }
    const models: CatalogoItem[] = [];
    if (vehicle && labels && brandId) {
      models.push({ id: vehicle.modeloId, nombre: labels.modelo, padreId: brandId });
    } else if (selected?.tipo === "modelos" && entry) {
      models.push(entry);
    }
    if (vehicle && labels && !colors.some((item) => item.id === vehicle.colorId)) {
      colors.unshift({ id: vehicle.colorId, nombre: labels.color, padreId: null });
    }
    const edit = vehicle ? { id: vehicle.id, version: vehicle.version } : null;
    const years = configuredVehicleYears();
    const defaultYear = Math.min(Math.max(currentVehicleYear(), years.minYear), years.maxYear);
    const values = vehicle
      ? { matricula: vehicle.matricula, vin: vehicle.vin, anio: String(vehicle.anio), modeloId: vehicle.modeloId, colorId: vehicle.colorId }
      : { matricula: "", vin: "", anio: String(defaultYear), modeloId: selected?.tipo === "modelos" ? entry?.id ?? "" : "",
        colorId: selected?.tipo === "colores" ? entry?.id ?? "" : "" };

    return <Card className="max-w-xl space-y-5">
      <div className="flex items-center gap-3 border-b border-border-soft pb-3">
        <span className="grid size-10 place-items-center rounded-control bg-surface-soft text-brand-primary"><CarFront className="size-5" aria-hidden /></span>
        <p className="text-sm text-muted">Completa la información técnica del vehículo según su matrícula y VIN.</p>
      </div>
      <VehicleForm values={values} yearBounds={years} existingYear={vehicle?.anio} brands={brands} models={models} colors={colors} requestOption={requestCatalogOption} save={saveVehicle.bind(null, edit, booking)} />
      <div className="flex flex-wrap items-center gap-3">
        {edit && <ArchiveVehicle archive={archiveVehicle.bind(null, edit)} />}
        <ButtonLink href={booking ? "/ciudadano/citas/nueva" : path}>Volver</ButtonLink>
      </div>
    </Card>;
  }} />;
}
