import Link from "next/link";
import { z } from "zod";
import { notFound } from "next/navigation";
import { ArrowLeft, CarFront, CheckCircle2, ChevronRight, ClipboardList, Clock3, ShieldAlert } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { AlertBanner, EmptyState } from "@/components/ui/feedback";
import { Card, PageHeader, PortalNavigation } from "@/components/ui/layout";
import { requireRole } from "@/features/identity/guards";
import { portalError, portalRequest } from "@/features/inspections/backend";
import { inspectionIdSchema } from "@/features/inspections/defects";
import { InspectionCounts } from "@/features/inspections/summary";
import { CertificateRequestForm } from "@/features/certificates/request-form";
import { loadVehicleCatalogMaps } from "@/features/vehicles/catalogs";
import { readVehiclePhotos } from "@/features/vehicles/photo-store";
import { dominicanDateTime } from "@/shared/dates/dominican";

const historyPath = "/ciudadano/historial";
const inspectionPath = "/ciudadano/inspecciones/";
const pageSize = 20;
const count = z.number().int().nonnegative();
const vehicleHistorySchema = z.object({
  items: z.array(z.object({
    id: inspectionIdSchema,
    cierreUtc: z.iso.datetime({ offset: true }).nullable(),
    resultado: z.enum(["Aprobado", "Rechazado"]).nullable(),
    versionReglas: z.string(),
    centroId: inspectionIdSchema,
    inspeccionAnteriorId: inspectionIdSchema.nullable(),
    m: count,
    l: count,
    md: count,
    g: count,
  })).max(pageSize),
  pagina: z.number().int().positive().nullable().optional(),
  siguienteCursor: z.string().min(1).max(1024).nullable().optional(),
});
const linkStyle = "inline-flex min-h-11 items-center gap-1.5 font-semibold underline";

function pageNumber(value: string | string[] | undefined) {
  return typeof value === "string" && /^[1-9]\d{0,5}$/.test(value) ? Math.min(Number(value), 500_000) : 1;
}

export async function VehicleHistoryIndex({ searchParams }: Pick<PageProps<"/ciudadano/historial">, "searchParams">) {
  if (!await requireRole("Ciudadano")) return <AlertBanner variant="error">No se pudo validar la sesión.</AlertBanner>;
  const page = pageNumber((await searchParams).pagina);
  const [response, catalogMaps] = await Promise.all([
    portalRequest("GET /api/vehiculos", {
      query: { pagina: page, tamano: pageSize, orden: "matricula", incluirArchivados: true },
    }),
    loadVehicleCatalogMaps(),
  ]);
  if (!response?.ok) return <AlertBanner variant="error">{portalError(response)}</AlertBanner>;
  const { items } = response.body;
  const photos = await readVehiclePhotos(items.map((vehicle) => vehicle.id));
  return <>
    <PageHeader title="Historial vehicular" description="Selecciona un vehículo para consultar sus inspecciones y resultados previos." />
    {items.length ? <ul className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
      {items.map((vehicle) => {
        const photo = photos[vehicle.id];
        const meta = catalogMaps.resolve(vehicle);
        const vehicleTitle = meta.modeloNombre === vehicle.matricula
          ? `Vehículo ${vehicle.anio}`
          : `${meta.marcaNombre} ${meta.modeloNombre}`;
        const detailHref = `${historyPath}/${vehicle.id}`;
        return <li key={vehicle.id}>
          <Card className="group flex h-full flex-col overflow-hidden p-0 transition-all hover:border-brand-primary hover:shadow-panel sm:p-0">
            <div className="relative h-48 w-full overflow-hidden border-b border-border-soft bg-surface-soft">
              {photo ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={photo}
                  alt={`Foto del vehículo ${vehicle.matricula}`}
                  className="size-full object-cover transition-transform duration-300 group-hover:scale-105"
                />
              ) : (
                <div className="blueprint-grid flex size-full flex-col items-center justify-center gap-1.5 text-brand-primary">
                  <CarFront className="size-11 opacity-85" aria-hidden />
                  <span className="text-xs font-medium text-muted">Sin foto registrada</span>
                </div>
              )}
              <div className="absolute top-3 right-3">
                <Badge status={vehicle.archivadoUtc ? "Inactivo" : "Activo"} />
              </div>
              <span className="absolute bottom-3 left-3 rounded-full bg-surface-elevated/95 px-2.5 py-0.5 text-xs font-semibold text-primary shadow-xs backdrop-blur-sm">
                Año {vehicle.anio} · {meta.colorNombre}
              </span>
            </div>

            <div className="flex flex-1 flex-col justify-between gap-4 p-5">
              <div className="space-y-2">
                <h2 className="text-lg font-bold tracking-tight text-primary">{vehicleTitle}</h2>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-xs font-semibold tracking-wider text-muted uppercase">Matrícula</span>
                  <Link
                    href={detailHref}
                    className="inline-flex min-h-8 items-center rounded-control border border-border-soft bg-surface-soft px-2.5 py-0.5 font-mono text-sm font-bold text-brand-primary no-underline transition-colors hover:border-brand-primary hover:bg-brand-tint/40"
                  >
                    {vehicle.matricula}
                  </Link>
                </div>
                {vehicle.archivadoUtc && <p className="text-xs font-medium text-muted">Vehículo archivado</p>}
              </div>

              <div className="flex items-center justify-between gap-2 border-t border-border-soft pt-3 text-xs">
                <span className="truncate font-mono text-subtle">VIN {vehicle.vin}</span>
                <Link
                  href={detailHref}
                  className="inline-flex shrink-0 items-center gap-1 font-semibold whitespace-nowrap text-brand-primary hover:underline"
                >
                  Ver inspecciones <ChevronRight className="size-3.5" aria-hidden />
                </Link>
              </div>
            </div>
          </Card>
        </li>;
      })}
    </ul> : <EmptyState message="No hay vehículos en esta página." />}
    <nav aria-label="Páginas de vehículos" className="flex gap-4">
      {page > 1 && <Link className="font-semibold hover:underline" href={historyPath + "?pagina=" + (page - 1)}>Anterior</Link>}
      {items.length === pageSize && page < 500_000 && <Link className="font-semibold hover:underline" href={historyPath + "?pagina=" + (page + 1)}>Siguiente</Link>}
    </nav>
  </>;
}

export async function VehicleHistory({ params, searchParams }: PageProps<"/ciudadano/historial/[id]">) {
  const [{ id }, { cursor, resultado, pagina }] = await Promise.all([params, searchParams]);
  if (!inspectionIdSchema.safeParse(id).success) notFound();
  if (!await requireRole("Ciudadano")) return <AlertBanner variant="error">No se pudo validar la sesión.</AlertBanner>;
  const filter = resultado === "Aprobado" || resultado === "Rechazado" ? resultado : undefined;
  const marker = typeof cursor === "string" && cursor.length > 0 && cursor.length <= 1024 ? cursor : undefined;
  const path = historyPath + "/" + id;
  const page = marker ? 1 : pageNumber(pagina);
  const response = await portalRequest("GET /api/vehiculos/{id}/historial", {
    params: { id },
    query: { cursor: marker, estado: "CERRADA", resultado: filter, ...(marker ? {} : { pagina: page }), tamano: pageSize },
  });
  const parsed = response?.ok ? vehicleHistorySchema.safeParse(response.body) : null;
  const history = parsed?.success ? parsed.data : null;
  // Older backend branches return only items and ignore the result filter.
  const paginatedByOffset = history !== null && !Object.hasOwn(history, "siguienteCursor");
  const inspections = history?.items.filter((item) => !filter || item.resultado === filter) ?? [];
  return <>
    <Link className={linkStyle} href={historyPath}><ArrowLeft className="size-4" aria-hidden /> Volver a vehículos</Link>
    <PageHeader title="Inspecciones del vehículo" description="Historial de inspecciones cerradas y conteos congelados." />
    <PortalNavigation horizontal label="Resultado de inspección" items={[
      { href: path, label: "Todas", current: !filter },
      { href: path + "?resultado=Aprobado", label: "Aprobadas", current: filter === "Aprobado" },
      { href: path + "?resultado=Rechazado", label: "Rechazadas", current: filter === "Rechazado" },
    ]} />
    {history ? <>
      {inspections.length === 0 && <EmptyState message={paginatedByOffset
        ? "No hay inspecciones que coincidan en esta página." : "No hay inspecciones cerradas para este filtro."} />}
      <ul className="grid gap-4 sm:grid-cols-2">{inspections.map((inspection) => <li key={inspection.id}>
        <Card className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-bold text-primary">{inspection.resultado ?? "Resultado pendiente"}</h2>
            {inspection.resultado && <Badge status={inspection.resultado} />}
          </div>
          <p className="text-sm text-muted">{inspection.cierreUtc ? dominicanDateTime(inspection.cierreUtc) : "Fecha de cierre no disponible"}</p>
          <InspectionCounts {...inspection} />
          <Link className={linkStyle} href={inspectionPath + inspection.id}>Ver detalle</Link>
        </Card>
      </li>)}</ul>
      <nav aria-label="Páginas del historial" className="flex flex-wrap gap-4">
        {page > 1 && <Link className={linkStyle} href={{
          pathname: path, query: { pagina: page - 1, resultado: filter },
        }}>Anterior</Link>}
        {history.siguienteCursor && <Link className={linkStyle} href={{
          pathname: path, query: { cursor: history.siguienteCursor, resultado: filter },
        }}>Siguiente página</Link>}
        {paginatedByOffset && history.items.length === pageSize && page < 500_000 &&
          <Link className={linkStyle} href={{ pathname: path, query: { pagina: page + 1, resultado: filter } }}>
            Siguiente página
          </Link>}
      </nav>
    </> : <AlertBanner variant="error">{response?.ok
      ? "No se pudo cargar el historial de inspecciones. Inténtalo de nuevo."
      : portalError(response)}</AlertBanner>}
  </>;
}

export async function CitizenInspection({ params, searchParams }: PageProps<"/ciudadano/inspecciones/[id]">) {
  const [{ id }, { pagina }] = await Promise.all([params, searchParams]);
  if (!inspectionIdSchema.safeParse(id).success) notFound();
  if (!await requireRole("Ciudadano")) return <AlertBanner variant="error">No se pudo validar la sesión.</AlertBanner>;
  const response = await portalRequest("GET /api/inspecciones/{id}", { params: { id } });
  if (!response?.ok) return <AlertBanner variant="error">{portalError(response)}</AlertBanner>;
  const inspection = response.body;
  const page = pageNumber(pagina);
  const related = await portalRequest("GET /api/inspecciones/{id}/reinspecciones", {
    params: { id }, query: { pagina: page, tamano: pageSize },
  });
  return <>
    <Link className={linkStyle} href={historyPath + "/" + inspection.vehiculoId}><ArrowLeft className="size-4" aria-hidden /> Volver al historial</Link>
    <PageHeader title="Resultado de inspección" description={"Reglas de inspección " + inspection.versionReglas}
      actions={<Badge status={inspection.resultado ?? "En curso"} />} />
    <Card className="space-y-5">
      <div className="rounded-panel border border-border-soft bg-surface-soft/50 p-6 text-center">
        <span className={inspection.resultado === "Aprobado"
          ? "mx-auto grid size-14 place-items-center rounded-full bg-status-approved-bg text-status-approved"
          : inspection.resultado === "Rechazado"
            ? "mx-auto grid size-14 place-items-center rounded-full bg-status-rejected-bg text-status-rejected"
            : "mx-auto grid size-14 place-items-center rounded-full bg-surface-soft text-brand-primary"}>
          {inspection.resultado === "Aprobado" ? <CheckCircle2 aria-hidden className="size-7" />
            : inspection.resultado === "Rechazado" ? <ShieldAlert aria-hidden className="size-7" /> : <Clock3 aria-hidden className="size-7" />}
        </span>
        <h2 className="mt-3 text-2xl font-bold text-primary">{inspection.resultado ?? "En curso"}</h2>
        {inspection.cierreUtc && <p className="mt-1 text-sm text-muted">Cierre {dominicanDateTime(inspection.cierreUtc)}</p>}
        <p className="text-xs text-muted">Reglas de inspección {inspection.versionReglas}</p>
      </div>
      <InspectionCounts {...inspection} />
      <div className="rounded-control border border-border-soft bg-surface-soft/40 p-4">
        <p className="flex items-center gap-2 font-semibold text-primary"><ClipboardList className="size-4 text-brand-primary" aria-hidden /> Detalle de defectos</p>
        {inspection.defectos?.length ? <ul className="mt-3 space-y-2">{inspection.defectos.map((defect, index) =>
          <li key={index} className="rounded-control border border-border-soft bg-surface-elevated p-3 text-sm">
            {defect.descripcion} · {defect.severidad} · {defect.cantidad}
          </li>,
        )}</ul> : inspection.defectos && <p className="mt-2 text-sm text-muted">Sin defectos registrados.</p>}
      </div>
      <div className="flex flex-wrap gap-3">
        {inspection.estado === "CERRADA" && inspection.resultado === "Aprobado" && <CertificateRequestForm inspectionId={id} />}
        {inspection.estado === "CERRADA" && inspection.resultado === "Rechazado" && <Link className={linkStyle} href={{
          pathname: "/ciudadano/citas/nueva", query: { vehiculo: inspection.vehiculoId, anterior: inspection.id },
        }}>Agendar reinspección</Link>}
        {inspection.inspeccionAnteriorId && <Link className={linkStyle} href={inspectionPath + inspection.inspeccionAnteriorId}>
          Ver inspección anterior
        </Link>}
      </div>
    </Card>
    <Card className="space-y-3">
      <h2 className="text-lg font-semibold text-primary">Reinspecciones vinculadas</h2>
      {related?.ok ? <>
        {related.body.items.length ? <ul className="space-y-2">{related.body.items.map((item) => <li key={item.id}>
          <Link className={linkStyle} href={inspectionPath + item.id}>
            {dominicanDateTime(item.inicioUtc)} · {item.resultado ?? "En curso"}
          </Link>
        </li>)}</ul> : <EmptyState message="No hay reinspecciones vinculadas en esta página." />}
        <nav aria-label="Páginas de reinspecciones" className="flex flex-wrap gap-4">
          {page > 1 && <Link href={inspectionPath + id + "?pagina=" + (page - 1)}>Anterior</Link>}
          {related.body.items.length === pageSize && page < 500_000 &&
            <Link href={inspectionPath + id + "?pagina=" + (page + 1)}>Siguiente</Link>}
        </nav>
      </> : <AlertBanner variant="error">{portalError(related)}</AlertBanner>}
    </Card>
  </>;
}
