import Link from "next/link";
import {
  ArrowLeft, Building2, CalendarCheck2, CalendarDays, CarFront,
  Clock3, CreditCard, MapPin, ShieldCheck, Wrench,
} from "lucide-react";
import { notFound } from "next/navigation";
import { requireRole } from "@/features/identity/guards";
import { portalError, portalRequest } from "@/features/inspections/backend";
import { appointmentLabels } from "@/features/citizen/screens";
import { Badge } from "@/components/ui/badge";
import { ActionLink, Button, DatePicker, Select } from "@/components/ui/controls";
import { PaymentStatus } from "@/features/payments/status";
import { AlertBanner, EmptyState } from "@/components/ui/feedback";
import { Card, PageHeader } from "@/components/ui/layout";
import { Pager, RecordTable } from "@/components/ui/records";
import { Stepper } from "@/components/ui/stepper";
import { dominicanDateTime, dominicanDay, isFutureInstant } from "@/shared/dates/dominican";
import { civilDay, pageIndex, pageSize, timeInstant, uuid } from "@/shared/forms/portal-input";
import type { EstadoCita } from "@/shared/api/contract.generated";
import { CancelAppointment } from "./cancel";
import { PaymentConfirmation } from "./payment-confirmation";
import { Slots } from "./live";

type Search = Record<string, string | string[] | undefined>;
const list = "/ciudadano/citas";
const create = list + "/nueva";
const steps = ["Vehículo", "Centro", "Fecha y hora", "Confirmar"];
const bookingUrl = (values: Record<string, string | undefined>) => {
  const params = new URLSearchParams();
  for (const [name, value] of Object.entries(values)) if (value) params.set(name, value);
  return create + "?" + params.toString();
};
function idOf(value: unknown) {
  const parsed = uuid.safeParse(value);
  return parsed.success ? parsed.data.toLowerCase() : undefined;
}
function getDate(value: unknown) {
  const parsed = civilDay.safeParse(value);
  return parsed.success ? parsed.data : undefined;
}

const appointmentBadge: Record<EstadoCita, "CONFIRMADO" | "Rechazado" | "RETENIDO" | "Aprobado"> = {
  CONFIRMADA: "CONFIRMADO",
  CANCELADA: "Rechazado",
  EN_INSPECCION: "RETENIDO",
  COMPLETADA: "Aprobado",
};

export async function AppointmentList({ search }: { search: Search }) {
  if (!await requireRole("Ciudadano")) return <AlertBanner variant="error">No se pudo validar la sesión.</AlertBanner>;
  const page = pageIndex(search.pagina);
  const raw = search.estado;
  const filter = typeof raw === "string" && Object.hasOwn(appointmentLabels, raw) ? raw as EstadoCita : undefined;
  const desde = getDate(search.desde);
  const hasta = getDate(search.hasta);
  const result = await portalRequest("GET /api/citas", { query: { estado: filter, desde, hasta, pagina: page, tamano: pageSize } });
  return <>
    <PageHeader title="Mis citas" description="Consulta y administra tus citas de inspección."
      actions={<ActionLink href={create}><CalendarDays className="size-4" aria-hidden /> Agendar inspección</ActionLink>} />
    {search.retencion === "liberada" && <AlertBanner>Se liberó la retención del horario.</AlertBanner>}
    <Card>
      <form action={list} className="grid items-end gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <label className="grid gap-1.5 text-sm font-medium">
          <span className="text-xs font-semibold tracking-wide text-muted">Estado</span>
          <Select name="estado" defaultValue={filter ?? ""}>
            <option value="">Todas</option>{Object.entries(appointmentLabels).map(([code, label]) => <option key={code} value={code}>{label}</option>)}
          </Select>
        </label>
        <label className="grid gap-1.5 text-sm font-medium">
          <span className="text-xs font-semibold tracking-wide text-muted">Desde</span>
          <DatePicker name="desde" defaultValue={desde} />
        </label>
        <label className="grid gap-1.5 text-sm font-medium">
          <span className="text-xs font-semibold tracking-wide text-muted">Hasta</span>
          <DatePicker name="hasta" defaultValue={hasta} />
        </label>
        <Button type="submit" size="touch">Filtrar</Button>
      </form>
    </Card>
    {result?.ok ? <>
      <RecordTable title="Historial de citas" columns={["Fecha y hora", "Tipo", "Estado", "Acciones"]} rows={result.body.items.map(cita => ({
        id: cita.id,
        cells: [
          <span key="fecha" className="font-medium text-primary">{dominicanDateTime(cita.inicioUtc)}</span>,
          <span key="tipo" className="inline-flex items-center gap-1.5 text-sm text-muted">
            {cita.inspeccionAnteriorId ? <Wrench className="size-3.5 text-brand-accent" aria-hidden /> : <ShieldCheck className="size-3.5 text-brand-primary" aria-hidden />}
            {cita.inspeccionAnteriorId ? "Reinspección" : "Inspección"}
          </span>,
          <Badge key="estado" status={appointmentBadge[cita.estado]} />,
          <Link key="detail" className="font-semibold hover:underline" href={list + "/" + cita.id}>Ver detalle</Link>,
        ],
      }))} empty="No hay citas para estos filtros." />
      <Pager path={list} page={page} more={result.body.items.length === pageSize} filters={{ estado: filter, desde, hasta }} />
    </> : <AlertBanner variant="error">{portalError(result)}</AlertBanner>}
  </>;
}

export async function BookingScreen({ search }: { search: Search }) {
  const actor = await requireRole("Ciudadano");
  if (!actor) return <AlertBanner variant="error">No se pudo validar la sesión.</AlertBanner>;
  let vehicle = idOf(search.vehiculo);
  const center = idOf(search.centro);
  const previous = idOf(search.inspeccionAnteriorId ?? search.anterior);
  const hasPrevious = search.inspeccionAnteriorId !== undefined || search.anterior !== undefined;
  if (hasPrevious && (!previous || (search.anterior !== undefined && idOf(search.anterior) !== previous))) {
    return <AlertBanner variant="error">El enlace de reinspección es inválido.</AlertBanner>;
  }
  if (previous) {
    const result = await portalRequest("GET /api/inspecciones/{id}", { params: { id: previous } });
    if (!result?.ok) {
      return <AlertBanner variant="error">{result && [403, 404].includes(result.status)
        ? "La inspección indicada no está disponible para reinspección." : portalError(result)}</AlertBanner>;
    }
    if (result.body.estado !== "CERRADA" || result.body.resultado !== "Rechazado"
      || (search.vehiculo !== undefined && vehicle !== result.body.vehiculoId)) {
      return <AlertBanner variant="error">La inspección indicada no está disponible para reinspección.</AlertBanner>;
    }
    vehicle = result.body.vehiculoId;
    const available = await portalRequest("GET /api/vehiculos/{id}", { params: { id: vehicle } });
    if (!available?.ok || available.body.archivadoUtc) {
      return <AlertBanner variant="error">{available?.ok ? "El vehículo de la reinspección ya no está activo."
        : portalError(available)}</AlertBanner>;
    }
  }
  const day = getDate(search.fecha) || dominicanDay();
  const ramp = idOf(search.rampa);
  const instant = timeInstant.safeParse(search.inicio);
  const page = pageIndex(search.pagina);
  const current = !vehicle ? 0 : !center ? 1 : !ramp || !instant.success ? 2 : 3;
  return <>
    <Link href={list} className="inline-flex items-center gap-1.5 text-sm font-semibold hover:underline">
      <ArrowLeft className="size-4" aria-hidden /> Volver a mis citas
    </Link>
    <PageHeader title="Agendar inspección" description={previous ? "Flujo vinculado de reinspección técnica vehicular." : "Sigue los pasos para reservar tu cita."} />
    <Card><Stepper steps={steps} current={current} label="Progreso de la cita" /></Card>
    {!vehicle ? <SelectVehicle page={page} /> : !center ?
      <SelectCenter vehicle={vehicle} previous={previous} page={page} /> : !ramp || !instant.success ?
      <SelectDay vehicle={vehicle} center={center} previous={previous} day={day} /> :
      <ConfirmBooking actor={actor.id} vehicle={vehicle} center={center} previous={previous} day={day} ramp={ramp} instant={instant.data} />}
  </>;
}

async function SelectVehicle({ page }: { page: number }) {
  const result = await portalRequest("GET /api/vehiculos", { query: { pagina: page, tamano: pageSize } });
  if (!result?.ok) return <AlertBanner variant="error">{portalError(result)}</AlertBanner>;
  return <>
    <Card className="space-y-5">
      <div className="space-y-1">
        <h2 className="text-xl font-semibold text-primary">Selecciona el vehículo</h2>
        <p className="text-sm text-muted">Para reagendar una reinspección, abre el resultado rechazado en el historial.</p>
      </div>
      {result.body.items.length ? <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">{result.body.items.map(item =>
        <div key={item.id} className="flex flex-col justify-between gap-4 rounded-panel border border-border-soft bg-surface-soft/40 p-4 transition-colors hover:border-brand-primary">
          <div className="flex items-start justify-between gap-2">
            <span className="grid size-10 place-items-center rounded-control bg-surface-elevated text-brand-primary shadow-xs">
              <CarFront className="size-5" aria-hidden />
            </span>
            <Badge status="Activo" />
          </div>
          <div>
            <p className="text-lg font-bold text-primary">{item.matricula}</p>
            <p className="text-xs text-muted">Año {item.anio} · VIN {item.vin}</p>
          </div>
          <ActionLink secondary className="w-full" href={bookingUrl({ vehiculo: item.id })}>{item.matricula} · {item.anio}</ActionLink>
        </div>)}</div> :
        <EmptyState message="Registra un vehículo antes de solicitar una cita." />}
      <div className="border-t border-border-soft pt-4">
        <ActionLink secondary href="/ciudadano/vehiculos/nuevo?reserva=1">Registrar vehículo para agendar</ActionLink>
      </div>
    </Card>
    <Pager path={create} page={page} more={result.body.items.length === pageSize} />
  </>;
}

async function SelectCenter({ vehicle, previous, page }: { vehicle: string; previous?: string; page: number }) {
  const result = await portalRequest("GET /api/centros", { query: { pagina: page, tamano: pageSize } });
  if (!result?.ok) return <AlertBanner variant="error">{portalError(result)}</AlertBanner>;
  return <>
    <div className="space-y-1">
      <h2 className="text-xl font-semibold text-primary">Selecciona un centro</h2>
      <p className="text-sm text-muted">{previous ? "Reinspección vinculada al resultado previo." : "Elige un centro de inspección activo."}</p>
    </div>
    {result.body.items.length ? <div className="grid gap-4 sm:grid-cols-2">
      {result.body.items.map(item => <Card key={item.id} className="flex flex-col justify-between gap-4 border-s-4 border-s-brand-primary">
        <span className="inline-flex w-fit items-center gap-1.5 rounded-full bg-surface-soft px-2.5 py-0.5 text-xs font-semibold text-brand-primary">
          <Building2 className="size-3.5" aria-hidden /> Centro autorizado
        </span>
        <h2 className="text-lg font-bold text-primary">{item.nombre}</h2>
        <p className="flex items-start gap-1.5 text-sm text-muted"><MapPin className="mt-0.5 size-4 shrink-0 text-subtle" aria-hidden /> {item.direccion}</p>
        <ActionLink href={bookingUrl({ vehiculo: vehicle, anterior: previous, centro: item.id })}>Seleccionar centro</ActionLink>
      </Card>)}
    </div> : <EmptyState message="No hay centros disponibles en esta página." />}
    <Pager path={create} page={page} more={result.body.items.length === pageSize} filters={{ vehiculo: vehicle, anterior: previous }} />
    <Link href={create} className="inline-flex items-center gap-1.5 text-sm font-semibold hover:underline">
      <ArrowLeft className="size-4" aria-hidden /> Cambiar vehículo
    </Link>
  </>;
}

async function SelectDay({ vehicle, center, previous, day }: { vehicle: string; center: string; previous?: string; day: string }) {
  const [detail, availability] = await Promise.all([
    portalRequest("GET /api/centros/{id}", { params: { id: center } }),
    portalRequest("GET /api/centros/{id}/disponibilidad", { params: { id: center }, query: { fecha: day } }),
  ]);
  const path = bookingUrl({ vehiculo: vehicle, centro: center, fecha: day, anterior: previous });
  return <div className="space-y-5">
    <Card className="flex flex-wrap items-center justify-between gap-4 bg-surface-soft/50">
      <div className="flex items-center gap-3">
        <span className="grid size-11 place-items-center rounded-control bg-surface-elevated text-brand-primary shadow-xs">
          <Building2 className="size-5" aria-hidden />
        </span>
        <div>
          <h2 className="text-xl font-semibold text-primary">Fecha y hora</h2>
          {detail?.ok && <p className="text-sm text-muted">{detail.body.centro.nombre} · {detail.body.centro.direccion}</p>}
        </div>
      </div>
      <ActionLink secondary href={bookingUrl({ vehiculo: vehicle, anterior: previous })}>Cambiar centro</ActionLink>
    </Card>

    <div className="grid items-start gap-5 lg:grid-cols-3">
      <Card className="space-y-4">
        <h3 className="flex items-center gap-2 text-base font-semibold text-primary"><CalendarDays className="size-4 text-brand-primary" aria-hidden /> Elegir fecha</h3>
        <form action={create} className="space-y-4">
          <input type="hidden" name="vehiculo" value={vehicle} /><input type="hidden" name="centro" value={center} />
          {previous && <input type="hidden" name="anterior" value={previous} />}
          <label className="grid gap-1.5 text-sm font-medium">
            <span className="text-xs font-semibold tracking-wide text-muted">Fecha (Santo Domingo)</span>
            <DatePicker name="fecha" defaultValue={day} min={dominicanDay()} required />
          </label>
          <Button type="submit" size="touch" className="w-full">Consultar horarios</Button>
        </form>
      </Card>

      <Card className="space-y-4 lg:col-span-2">
        <h3 className="flex items-center gap-2 text-base font-semibold text-primary"><Clock3 className="size-4 text-brand-primary" aria-hidden /> Bloques disponibles</h3>
        {availability?.ok ? <Slots key={center + day} center={center} day={day} initial={availability.body.bloques} base={path}
          ramps={Object.fromEntries(detail?.ok ? detail.body.rampas.map(value => [value.id, value.nombre]) : [])} /> :
          <AlertBanner variant="error">{portalError(availability)} <Link href={path}>Volver a consultar</Link></AlertBanner>}
      </Card>
    </div>
  </div>;
}

async function ConfirmBooking({ actor, vehicle, center, previous, day, ramp, instant }: {
  actor: string; vehicle: string; center: string; previous?: string; day: string; ramp: string; instant: string;
}) {
  const [car, facility] = await Promise.all([
    portalRequest("GET /api/vehiculos/{id}", { params: { id: vehicle } }),
    portalRequest("GET /api/centros/{id}", { params: { id: center } }),
  ]);
  if (!car?.ok) return <AlertBanner variant="error">{portalError(car)}</AlertBanner>;
  if (!facility?.ok) return <AlertBanner variant="error">{portalError(facility)}</AlertBanner>;
  return <div className="grid items-start gap-5 xl:grid-cols-3">
    <Card className="space-y-5 xl:col-span-2">
      <div className="flex items-center gap-3 border-b border-border-soft pb-4">
        <span className="grid size-11 place-items-center rounded-control bg-surface-soft text-brand-primary">
          <CalendarCheck2 className="size-5" aria-hidden />
        </span>
        <div>
          <h2 className="text-xl font-semibold text-primary">Resumen y pago de prueba</h2>
          <p className="text-xs text-muted">Verifica la información antes de iniciar la retención de 5 minutos.</p>
        </div>
      </div>
      <dl className="grid gap-4 sm:grid-cols-2">
        <div className="rounded-control border border-border-soft bg-surface-soft/40 p-3.5">
          <dt className="text-xs font-semibold tracking-wider text-muted uppercase">Vehículo</dt>
          <dd className="mt-1 text-base font-bold text-primary">{car.body.matricula}</dd>
        </div>
        <div className="rounded-control border border-border-soft bg-surface-soft/40 p-3.5">
          <dt className="text-xs font-semibold tracking-wider text-muted uppercase">Centro</dt>
          <dd className="mt-1 text-base font-semibold text-primary">{facility.body.centro.nombre}</dd>
        </div>
        <div className="rounded-control border border-border-soft bg-surface-soft/40 p-3.5">
          <dt className="text-xs font-semibold tracking-wider text-muted uppercase">Fecha y hora</dt>
          <dd className="mt-1 text-sm font-semibold text-primary">{dominicanDateTime(instant)} (Santo Domingo)</dd>
        </div>
        <div className="rounded-control border border-border-soft bg-surface-soft/40 p-3.5">
          <dt className="text-xs font-semibold tracking-wider text-muted uppercase">Servicio</dt>
          <dd className="mt-1 text-sm font-semibold text-primary">{previous ? "Reinspección" : "Inspección"}</dd>
        </div>
      </dl>
      <Link href={bookingUrl({ vehiculo: vehicle, centro: center, fecha: day, anterior: previous })}
        className="inline-flex items-center gap-1.5 text-sm font-semibold hover:underline">
        <ArrowLeft className="size-4" aria-hidden /> Cambiar horario
      </Link>
    </Card>

    <Card className="space-y-4 border-t-4 border-t-brand-accent">
      <h3 className="flex items-center gap-2 text-lg font-semibold text-primary">
        <CreditCard className="size-5 text-brand-accent" aria-hidden /> Pasarela sandbox
      </h3>
      <AlertBanner>Pago simulado. El sistema retiene el horario por cinco minutos y muestra el monto informado por la API.</AlertBanner>
      <PaymentConfirmation actor={actor} selection={{
        vehiculoId: vehicle, centroId: center, rampaId: ramp, inicioUtc: instant, inspeccionAnteriorId: previous,
      }} />
    </Card>
  </div>;
}

export async function AppointmentDetail({ id, cancelled }: { id: string; cancelled: boolean }) {
  if (!uuid.safeParse(id).success) notFound();
  if (!await requireRole("Ciudadano")) return <AlertBanner variant="error">No se pudo validar la sesión.</AlertBanner>;
  const result = await portalRequest("GET /api/citas/{id}", { params: { id } });
  if (!result?.ok) return <AlertBanner variant="error">{portalError(result)}</AlertBanner>;
  const cita = result.body;
  const [center, vehicle] = await Promise.all([
    portalRequest("GET /api/centros/{id}", { params: { id: cita.centroId } }),
    portalRequest("GET /api/vehiculos/{id}", { params: { id: cita.vehiculoId } }),
  ]);
  const canCancel = cita.estado === "CONFIRMADA" && isFutureInstant(cita.inicioUtc);
  const timelineStep = cita.estado === "COMPLETADA" ? 4 : cita.estado === "EN_INSPECCION" ? 2 : cita.estado === "CANCELADA" ? 0 : 1;

  return <>
    <Link href={list} className="inline-flex items-center gap-1.5 text-sm font-semibold hover:underline">
      <ArrowLeft className="size-4" aria-hidden /> Volver a mis citas
    </Link>
    <PageHeader title="Detalle de la cita" description={"Referencia " + cita.id}
      actions={<Badge status={appointmentBadge[cita.estado]} />} />
    {cancelled && cita.estado === "CANCELADA" && <AlertBanner>Cita cancelada.</AlertBanner>}

    <div className="grid items-start gap-5 xl:grid-cols-3">
      <div className="space-y-5 xl:col-span-2">
        <Card className="space-y-4">
          <div className="flex items-center justify-between gap-2 border-b border-border-soft pb-3">
            <h2 className="text-xl font-semibold text-primary">{appointmentLabels[cita.estado]}</h2>
            <span className="text-xs font-semibold text-muted">{cita.inspeccionAnteriorId ? "Reinspección" : "Inspección estándar"}</span>
          </div>
          {cita.estado !== "CANCELADA" && (
            <Stepper label="Estado de la cita" steps={["Confirmada", "En centro", "En inspección", "Completada"]} current={timelineStep} />
          )}
          <dl className="grid gap-4 pt-2 sm:grid-cols-2">
            <div className="rounded-control border border-border-soft bg-surface-soft/40 p-3.5">
              <dt className="text-xs font-semibold tracking-wider text-muted uppercase">Referencia</dt>
              <dd className="mt-1 font-mono text-xs font-semibold break-all text-primary">{cita.id}</dd>
            </div>
            <div className="rounded-control border border-border-soft bg-surface-soft/40 p-3.5">
              <dt className="text-xs font-semibold tracking-wider text-muted uppercase">Fecha y hora</dt>
              <dd className="mt-1 text-sm font-semibold text-primary">{dominicanDateTime(cita.inicioUtc)} (Santo Domingo)</dd>
            </div>
            <div className="rounded-control border border-border-soft bg-surface-soft/40 p-3.5">
              <dt className="text-xs font-semibold tracking-wider text-muted uppercase">Centro</dt>
              <dd className="mt-1 text-sm font-semibold text-primary">{center?.ok ? center.body.centro.nombre : "No disponible"}</dd>
            </div>
            <div className="rounded-control border border-border-soft bg-surface-soft/40 p-3.5">
              <dt className="text-xs font-semibold tracking-wider text-muted uppercase">Vehículo</dt>
              <dd className="mt-1 text-sm font-bold text-primary">{vehicle?.ok ? vehicle.body.matricula : "No disponible"}</dd>
            </div>
          </dl>
          <div className="flex flex-wrap gap-3">
            {cita.inspeccionAnteriorId && <ActionLink secondary href={"/ciudadano/inspecciones/" + cita.inspeccionAnteriorId}>Ver inspección anterior</ActionLink>}
            {cita.estado === "COMPLETADA" && <ActionLink secondary href={"/ciudadano/historial/" + cita.vehiculoId}>Consultar resultado</ActionLink>}
            {cita.estado === "CANCELADA" && <ActionLink secondary href={bookingUrl({ vehiculo: cita.vehiculoId, anterior: cita.inspeccionAnteriorId ?? undefined })}>Reservar otro horario</ActionLink>}
          </div>
        </Card>
      </div>

      <div className="space-y-5">
        {center?.ok && (
          <Card className="space-y-3">
            <h3 className="flex items-center gap-2 text-base font-semibold text-primary"><MapPin className="size-4 text-brand-primary" aria-hidden /> Centro de servicio</h3>
            <p className="font-semibold text-primary">{center.body.centro.nombre}</p>
            <p className="text-sm text-muted">{center.body.centro.direccion}</p>
          </Card>
        )}
        {canCancel && <Card className="space-y-4 border-s-4 border-s-status-rejected">
          <h2 className="text-lg font-semibold text-primary">Cancelar cita</h2>
          <p className="text-sm text-muted">Se liberará el horario. Después de cancelar puedes reservar otro.</p>
          <div className="flex flex-wrap gap-2.5">
            <CancelAppointment id={cita.id} inicioUtc={cita.inicioUtc}
              reschedule={bookingUrl({ vehiculo: cita.vehiculoId, anterior: cita.inspeccionAnteriorId ?? undefined })} />
          </div>
        </Card>}
      </div>
    </div>
  </>;
}

export async function PaymentDetail({ id }: { id: string }) {
  if (!uuid.safeParse(id).success) notFound();
  const actor = await requireRole("Ciudadano");
  if (!actor) return <AlertBanner variant="error">No se pudo validar la sesión.</AlertBanner>;
  const result = await portalRequest("GET /api/pagos/intentos/{id}", { params: { id } });
  if (!result?.ok) return <AlertBanner variant="error">{portalError(result)}</AlertBanner>;
  return <>
    <PageHeader title="Estado del pago de prueba" description="Seguimiento de la retención y confirmación de tu cita." />
    <PaymentStatus actor={actor.id} initial={result.body} />
  </>;
}
