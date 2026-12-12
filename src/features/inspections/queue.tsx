import Link from "next/link";
import { CarFront, ClipboardCheck, Clock3 } from "lucide-react";
import { ActionLink } from "@/components/ui/controls";
import { Badge } from "@/components/ui/badge";
import { Card, PageHeader, PortalNavigation } from "@/components/ui/layout";
import { AlertBanner, EmptyState } from "@/components/ui/feedback";
import { requireRole } from "@/features/identity/guards";
import { dominicanDateTime } from "@/shared/dates/dominican";
import { portalError, portalRequest } from "./backend";
import { StartInspectionForm } from "./start-form";

const size = 20;
const queue = "/inspector";

function PageLinks({ page, next, tab }: { page: number; next: boolean; tab: string }) {
  return <nav aria-label="Páginas de inspección" className="flex flex-wrap gap-4">
    {page > 1 && <Link className="font-semibold hover:underline" href={{ pathname: queue, query: { vista: tab, pagina: page - 1 } }}>Anterior</Link>}
    {next && page < 500_000 && <Link className="font-semibold hover:underline" href={{ pathname: queue, query: { vista: tab, pagina: page + 1 } }}>Siguiente</Link>}
  </nav>;
}

export async function InspectionQueue({ searchParams }: Pick<PageProps<"/inspector">, "searchParams">) {
  const profile = await requireRole("Inspector");
  if (!profile) return <AlertBanner variant="error">No se pudo validar la sesión.</AlertBanner>;
  const { vista, pagina } = await searchParams;
  const tab = vista === "abiertas" ? "abiertas" : vista === "cerradas" ? "cerradas" : "citas";
  const page = typeof pagina === "string" && /^[1-9]\d{0,5}$/.test(pagina) ? Math.min(Number(pagina), 500_000) : 1;
  const paging = { pagina: page, tamano: size };

  return <>
    <Card className="flex flex-wrap items-center justify-between gap-4 bg-gradient-to-r from-surface-elevated to-surface-soft">
      <div className="flex items-center gap-4">
        <span className="grid size-12 shrink-0 place-items-center rounded-control bg-surface-soft text-brand-primary"><ClipboardCheck aria-hidden className="size-6" /></span>
        <PageHeader title="Área de inspección" description="Consulta tus citas asignadas y continúa las inspecciones de tu centro." />
      </div>
      <ActionLink secondary href="/inspector/vehiculos">Buscar vehículo</ActionLink>
    </Card>
    <PortalNavigation horizontal label="Estado de trabajo" items={[
      { href: queue, label: "Citas confirmadas", current: tab === "citas" },
      { href: queue + "?vista=abiertas", label: "Abiertas", current: tab === "abiertas" },
      { href: queue + "?vista=cerradas", label: "Cerradas", current: tab === "cerradas" },
    ]} />
    {tab === "citas" ? <AssignedAppointments paging={paging} /> : <InspectionList paging={paging} tab={tab} />}
  </>;
}

type Paging = { pagina: number; tamano: number };

async function AssignedAppointments({ paging }: { paging: Paging }) {
  const result = await portalRequest("GET /api/citas", { query: { ...paging, estado: "CONFIRMADA" } });
  if (!result?.ok) return <AlertBanner variant="error">{portalError(result)}</AlertBanner>;
  const { items } = result.body;
  const vehicles = await Promise.all(items.map(appointment =>
    portalRequest("GET /api/vehiculos/{id}", { params: { id: appointment.vehiculoId } })));
  return <>
    {items.length === 0 && <EmptyState message="No hay citas confirmadas en esta página." />}
    <ul className="grid gap-4 sm:grid-cols-2">{items.map((appointment, index) => <li key={appointment.id}><Card className="flex h-full flex-col justify-between gap-4 border-s-4 border-s-brand-accent">
      <div className="space-y-3">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <h2 className="flex items-center gap-2 text-base font-bold text-primary">
            <Clock3 className="size-4 text-brand-accent" aria-hidden />
            <time dateTime={appointment.inicioUtc}>{dominicanDateTime(appointment.inicioUtc)}</time>
          </h2>
          <Badge status="CONFIRMADO" />
        </div>
        <p className="font-mono text-xs text-muted">Cita {appointment.id}</p>
        <AppointmentVehicle result={vehicles[index]} />
      </div>
      <div className="flex flex-wrap gap-3 border-t border-border-soft pt-3">
        <StartInspectionForm appointmentId={appointment.id} />
        <ActionLink secondary href={{ pathname: "/inspector/vehiculos", query: { tipo: "cita", referencia: appointment.id } }}>Consultar vehículo</ActionLink>
      </div>
    </Card></li>)}</ul>
    <PageLinks page={paging.pagina} next={items.length === size} tab="citas" />
  </>;
}

function AppointmentVehicle({ result }: {
  result: Awaited<ReturnType<typeof portalRequest<"GET /api/vehiculos/{id}">>>;
}) {
  return result?.ok ? <p className="inline-flex items-center gap-2 rounded-control bg-surface-soft px-3 py-1.5 text-sm font-semibold text-primary">
    <CarFront className="size-4 text-brand-primary" aria-hidden /> Vehículo {result.body.matricula}
  </p> : null;
}

async function InspectionList({ paging, tab }: { paging: Paging; tab: "abiertas" | "cerradas" }) {
  const result = await portalRequest("GET /api/inspecciones", {
    query: { ...paging, estado: tab === "abiertas" ? "ABIERTA" : "CERRADA" },
  });
  if (!result?.ok) return <AlertBanner variant="error">{portalError(result)}</AlertBanner>;
  const { items } = result.body;
  return <>
    {items.length === 0 && <EmptyState message="No hay inspecciones en esta página." />}
    <ul className="grid gap-4 sm:grid-cols-2">{items.map((inspection) => <li key={inspection.id}><Card className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="font-semibold text-primary">{dominicanDateTime(inspection.inicioUtc)}</h2>
        {inspection.resultado ? <Badge status={inspection.resultado} /> : <Badge status="RETENIDO" />}
      </div>
      <p className="text-xs text-muted">Reglas {inspection.versionReglas} · Leves: {inspection.l} · Medianos: {inspection.md} · Graves: {inspection.g}</p>
      <ActionLink secondary className="w-full" href={"/inspector/inspecciones/" + inspection.id}>
        {inspection.estado === "ABIERTA" ? "Continuar inspección" : "Ver resultado"}
      </ActionLink>
    </Card></li>)}</ul>
    <PageLinks page={paging.pagina} next={items.length === size} tab={tab} />
  </>;
}
