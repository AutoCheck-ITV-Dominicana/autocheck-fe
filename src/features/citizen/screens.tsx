import Link from "next/link";
import {
  ArrowLeft, CalendarDays, CalendarPlus, CarFront, ChevronRight, ClipboardCheck,
  FileBadge2, History, Info, KeyRound, Mail, MapPin, Pencil, Phone,
  ShieldCheck, UserRound, CheckCircle2,
} from "lucide-react";
import { notFound } from "next/navigation";
import { requireRole } from "@/features/identity/guards";
import { CancelAppointment } from "@/features/appointments/cancel";
import { portalError, portalRequest } from "@/features/inspections/backend";
import { Badge } from "@/components/ui/badge";
import { ActionLink } from "@/components/ui/controls";
import { AlertBanner, EmptyState } from "@/components/ui/feedback";
import { Card, PageHeader } from "@/components/ui/layout";
import { Pager, RecordTable } from "@/components/ui/records";
import { DashboardVehicles, type DashboardVehicleItem } from "@/features/citizen/dashboard-vehicles";
import { vehicleLabels } from "@/features/vehicles/catalogs";
import { checkPhotoOwner } from "@/features/vehicles/photo-owner";
import { readVehiclePhotos } from "@/features/vehicles/photo-store";
import { VehiclePhotoPicker } from "@/features/vehicles/vehicle-photo-picker";
import { dominicanDateTime } from "@/shared/dates/dominican";
import { pageIndex, pageSize, uuid } from "@/shared/forms/portal-input";
import { saveProfile } from "./profile-action";
import { ProfileForm } from "./profile-form";
import { upcomingAppointment } from "./upcoming-appointment";

const vehiclePath = "/ciudadano/vehiculos";
const profilePath = "/ciudadano/perfil";
export const appointmentLabels = {
  CONFIRMADA: "Confirmada", CANCELADA: "Cancelada", EN_INSPECCION: "En inspección", COMPLETADA: "Completada",
} as const;

export async function CitizenDashboard() {
  if (!await requireRole("Ciudadano")) return <AlertBanner variant="error">No se pudo validar la sesión.</AlertBanner>;
  const [profile, vehicles, upcoming, recent, centers] = await Promise.all([
    portalRequest("GET /api/usuarios/me", {}),
    portalRequest("GET /api/vehiculos", { query: { pagina: 1, tamano: 10 } }),
    upcomingAppointment(new Date(), input => portalRequest("GET /api/citas", input)),
    portalRequest("GET /api/citas", { query: { pagina: 1, tamano: 5 } }),
    portalRequest("GET /api/centros", { query: { pagina: 1, tamano: pageSize } }),
  ]);

  const centerMap = new Map(centers?.ok ? centers.body.items.map((item) => [item.id, item]) : []);

  const vehicleItems: DashboardVehicleItem[] = vehicles?.ok
    ? vehicles.body.items.map((vehicle) => ({
        id: vehicle.id,
        matricula: vehicle.matricula,
        vin: vehicle.vin,
        anio: vehicle.anio,
        ...vehicleLabels(vehicle),
      }))
    : [];

  const vehicleMap = new Map(vehicleItems.map((item) => [item.id, item]));
  const vehiclePhotos = await readVehiclePhotos(vehicleItems.map((item) => item.id));
  const primaryVehicle = vehicleItems[0] ?? null;
  const nextCita = upcoming.ok ? upcoming.next : null;
  const nextCenter = nextCita ? centerMap.get(nextCita.centroId) ?? null : null;

  const welcomeSummary = primaryVehicle
    ? nextCita
      ? "Tienes una inspección confirmada próximamente."
      : `Tu ${primaryVehicle.marcaNombre} ${primaryVehicle.modeloNombre} ${primaryVehicle.anio} (${primaryVehicle.matricula}) está activo. Puedes agendar una inspección o subir una foto para identificarlo.`
    : "Consulta tus vehículos, sube su foto de identificación, agenda citas y descarga tus certificados.";

  return <>
    <Card className="relative flex flex-wrap items-center justify-between gap-4 overflow-hidden border-border-soft bg-surface-elevated p-6 sm:p-8">
      <div aria-hidden="true" className="pointer-events-none absolute inset-y-0 right-0 hidden w-1/3 bg-gradient-to-l from-brand-tint/45 to-transparent md:block" />
      <div className="relative z-10 max-w-2xl">
        <PageHeader
          title="Área ciudadana"
          description={profile?.ok ? `Bienvenido de nuevo, ${profile.body.nombre}. ${welcomeSummary}` : welcomeSummary}
        />
      </div>
      <div className="relative z-10 flex flex-wrap items-center gap-2.5">
        <ActionLink secondary href={profilePath}>Ver perfil completo</ActionLink>
        <ActionLink href="/ciudadano/citas/nueva"><CalendarDays className="size-4" aria-hidden /> Agendar inspección</ActionLink>
      </div>
    </Card>

    <div className="grid items-start gap-6 pb-16 lg:grid-cols-12">
      <div className="space-y-6 lg:col-span-8">
        {vehicles?.ok
          ? <DashboardVehicles vehicles={vehicleItems} initialPhotos={vehiclePhotos} />
          : <AlertBanner variant="error">{portalError(vehicles)}</AlertBanner>}

        {recent?.ok ? (
          <RecordTable
            compact
            title="Actividad reciente"
            columns={["Fecha", "Centro / Vehículo", "Estado", "Detalle"]}
            actions={<Link href="/ciudadano/citas" className="text-sm font-semibold hover:underline">Ver todas</Link>}
            rows={recent.body.items.map((cita) => {
              const centerName = centerMap.get(cita.centroId)?.nombre ?? "Centro autorizado";
              const plate = vehicleMap.get(cita.vehiculoId)?.matricula ?? "Vehículo";
              return {
                id: cita.id,
                cells: [
                  <span key="fecha" className="text-xs font-medium whitespace-nowrap text-primary">{dominicanDateTime(cita.inicioUtc)}</span>,
                  <div key="lugar" className="text-xs leading-snug">
                    <p className="font-semibold text-primary">{centerName}</p>
                    <p className="text-xs text-muted">{plate}</p>
                  </div>,
                  <span key="estado" className="inline-flex shrink-0 whitespace-nowrap">
                    <Badge status={appointmentLabels[cita.estado]} />
                  </span>,
                  <Link key="detalle" className="text-xs font-semibold whitespace-nowrap hover:underline" href={"/ciudadano/citas/" + cita.id}>Ver cita</Link>,
                ],
              };
            })}
          />
        ) : <AlertBanner variant="error">{portalError(recent)}</AlertBanner>}
      </div>

      <div className="space-y-6 lg:col-span-4">
        <Card className="space-y-4 border-s-4 border-s-brand-accent">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-lg font-semibold text-primary">Próxima cita</h2>
            <CalendarDays className="size-5 text-brand-accent" aria-hidden />
          </div>
          {upcoming.ok ? (
            nextCita ? (
              <>
                <div className="space-y-2 rounded-control border border-border-soft bg-surface p-4">
                  <p className="text-xs font-semibold tracking-wider text-muted uppercase">Inspección Técnica</p>
                  <p className="text-lg font-bold text-primary">{dominicanDateTime(nextCita.inicioUtc)}</p>
                  <div className="flex items-start gap-2 pt-1 text-xs text-muted">
                    <MapPin className="mt-0.5 size-4 shrink-0 text-subtle" aria-hidden />
                    <span>
                      <strong className="block text-primary">{nextCenter?.nombre ?? "Centro autorizado"}</strong>
                      {nextCenter?.direccion ?? "Ver dirección en detalle"}
                    </span>
                  </div>
                </div>
                <div className="flex flex-wrap gap-2.5">
                  <CancelAppointment key={nextCita.id} id={nextCita.id} inicioUtc={nextCita.inicioUtc}
                    reschedule={"/ciudadano/citas/nueva?" + new URLSearchParams({
                      vehiculo: nextCita.vehiculoId,
                      ...(nextCita.inspeccionAnteriorId ? { anterior: nextCita.inspeccionAnteriorId } : {}),
                    })} />
                  <ActionLink secondary href={"/ciudadano/citas/" + nextCita.id}>Ver cita</ActionLink>
                </div>
              </>
            ) : (
              <>
                <EmptyState message="No tienes citas confirmadas." />
                <ActionLink secondary href="/ciudadano/citas" className="w-full">Consultar citas</ActionLink>
              </>
            )
          ) : <AlertBanner variant="error">{portalError(upcoming.failure)}</AlertBanner>}
        </Card>

        <Card className="space-y-3">
          <h2 className="text-lg font-semibold text-primary">Acciones rápidas</h2>
          <div className="space-y-2.5">
            <Link href="/ciudadano/citas/nueva" className="group flex items-center justify-between rounded-control border border-border-soft p-2.5 text-primary no-underline transition-colors hover:border-brand-primary hover:bg-surface-soft">
              <span className="flex items-center gap-3">
                <span className="grid size-8 place-items-center rounded-control bg-brand-primary text-on-brand">
                  <CalendarPlus className="size-4" aria-hidden />
                </span>
                <span className="text-sm font-semibold group-hover:text-brand-primary">Nueva inspección</span>
              </span>
              <ChevronRight className="size-4 text-subtle group-hover:text-brand-primary" aria-hidden />
            </Link>
            <Link href="/ciudadano/certificados" className="group flex items-center justify-between rounded-control border border-border-soft p-2.5 text-primary no-underline transition-colors hover:border-brand-primary hover:bg-surface-soft">
              <span className="flex items-center gap-3">
                <span className="grid size-8 place-items-center rounded-control bg-surface-soft text-brand-primary">
                  <FileBadge2 className="size-4" aria-hidden />
                </span>
                <span className="text-sm font-semibold group-hover:text-brand-primary">Descargar certificados</span>
              </span>
              <ChevronRight className="size-4 text-subtle group-hover:text-brand-primary" aria-hidden />
            </Link>
            <Link href="/ciudadano/historial" className="group flex items-center justify-between rounded-control border border-border-soft p-2.5 text-primary no-underline transition-colors hover:border-brand-primary hover:bg-surface-soft">
              <span className="flex items-center gap-3">
                <span className="grid size-8 place-items-center rounded-control bg-surface-soft text-brand-primary">
                  <History className="size-4" aria-hidden />
                </span>
                <span className="text-sm font-semibold group-hover:text-brand-primary">Historial vehicular</span>
              </span>
              <ChevronRight className="size-4 text-subtle group-hover:text-brand-primary" aria-hidden />
            </Link>
            <Link href={profilePath} className="group flex items-center justify-between rounded-control border border-border-soft p-2.5 text-primary no-underline transition-colors hover:border-brand-primary hover:bg-surface-soft">
              <span className="flex items-center gap-3">
                <span className="grid size-8 place-items-center rounded-control bg-surface-soft text-brand-primary">
                  <ClipboardCheck className="size-4" aria-hidden />
                </span>
                <span className="text-sm font-semibold group-hover:text-brand-primary">Configuración de perfil</span>
              </span>
              <ChevronRight className="size-4 text-subtle group-hover:text-brand-primary" aria-hidden />
            </Link>
          </div>
        </Card>

        <Card className="border-border-soft bg-surface-soft">
          <div className="flex items-start gap-3">
            <Info aria-hidden className="mt-0.5 size-5 shrink-0 text-brand-primary" />
            <div className="space-y-1 text-xs text-muted">
              <p className="font-semibold text-primary">¿Sabías que...?</p>
              <p>Si añades una foto de tu vehículo podrás identificarlo al instante antes de cada inspección o reinspección.</p>
              <Link href={profilePath} className="inline-block pt-1 font-semibold text-brand-primary hover:underline">
                Actualizar configuración
              </Link>
            </div>
          </div>
        </Card>
      </div>
    </div>
  </>;
}

export async function ProfileScreen({ edit = false, saved = false }: { edit?: boolean; saved?: boolean }) {
  if (!await requireRole("Ciudadano")) return <AlertBanner variant="error">No se pudo validar la sesión.</AlertBanner>;
  const result = await portalRequest("GET /api/usuarios/me", {});
  if (!result?.ok) return <AlertBanner variant="error">{portalError(result)}</AlertBanner>;
  const user = result.body;
  return <>
    <PageHeader title={edit ? "Editar perfil" : "Mi perfil"} description="Información personal y seguridad de tu cuenta."
      actions={!edit && <div className="flex flex-wrap gap-2.5">
        <ActionLink secondary href={profilePath + "/seguridad"}><KeyRound className="size-4" aria-hidden /> Cambiar contraseña</ActionLink>
        <ActionLink href={profilePath + "/editar"}><Pencil className="size-4" aria-hidden /> Editar perfil</ActionLink>
      </div>} />
    {saved && <AlertBanner>Perfil actualizado.</AlertBanner>}

    {edit ? (
      <div className="grid items-start gap-5 xl:grid-cols-3">
        <Card className="space-y-5 xl:col-span-2">
          <div className="flex items-center gap-4 border-b border-border-soft pb-4">
            <span className="grid size-14 shrink-0 place-items-center rounded-full bg-surface-soft text-brand-primary"><UserRound aria-hidden className="size-6" /></span>
            <div className="min-w-0">
              <h2 className="wrap-anywhere text-xl font-semibold text-primary">{user.nombre}</h2>
              <p className="text-xs text-muted">Actualiza tus datos de contacto visibles en el portal.</p>
            </div>
          </div>
          <ProfileForm save={saveProfile.bind(null, user.version)} values={{ nombre: user.nombre, celular: user.celular }} />
          <div className="border-t border-border-soft pt-3">
            <ActionLink secondary href={profilePath}><ArrowLeft className="size-4" aria-hidden /> Volver al perfil</ActionLink>
          </div>
        </Card>
        <Card className="space-y-4 bg-surface-soft/50">
          <h3 className="flex items-center gap-2 text-base font-semibold text-primary"><ShieldCheck className="size-4 text-brand-primary" aria-hidden /> Datos de identificación</h3>
          <p className="text-xs text-muted">Estos datos están vinculados a tu cuenta y no se modifican desde aquí.</p>
          <dl className="space-y-3 text-sm">
            <div className="rounded-control border border-border-soft bg-surface-elevated p-3">
              <dt className="text-xs font-semibold text-muted">Correo electrónico</dt>
              <dd className="mt-0.5 font-medium wrap-anywhere">{user.correo}</dd>
            </div>
            <div className="rounded-control border border-border-soft bg-surface-elevated p-3">
              <dt className="text-xs font-semibold text-muted">Cédula</dt>
              <dd className="mt-0.5 font-medium">{user.cedula ?? "Sin registrar"}</dd>
            </div>
            <div className="rounded-control border border-border-soft bg-surface-elevated p-3">
              <dt className="text-xs font-semibold text-muted">Rol en el sistema</dt>
              <dd className="mt-0.5 font-medium">{user.rol}</dd>
            </div>
          </dl>
        </Card>
      </div>
    ) : (
      <div className="grid items-start gap-5 xl:grid-cols-3">
        <Card className="overflow-hidden p-0 sm:p-0 xl:col-span-2">
          <div className="h-24 bg-gradient-to-r from-brand-primary/20 via-brand-tint to-surface-soft" />
          <div className="space-y-6 p-6">
            <div className="-mt-14 flex flex-wrap items-end gap-4">
              <span className="grid size-20 shrink-0 place-items-center rounded-panel border-4 border-surface-elevated bg-surface-soft text-brand-primary shadow-panel">
                <UserRound aria-hidden className="size-9" />
              </span>
              <div className="min-w-0 space-y-1 pt-2">
                <h2 className="wrap-anywhere text-2xl font-bold text-primary">{user.nombre}</h2>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="rounded-full bg-surface-soft px-2.5 py-0.5 text-xs font-semibold text-brand-primary">{user.rol}</span>
                  <Badge status="Activo" />
                </div>
              </div>
            </div>
            <dl className="grid gap-4 border-t border-border-soft pt-5 sm:grid-cols-2">
              <div className="rounded-control border border-border-soft bg-surface-soft/40 p-3.5">
                <dt className="flex items-center gap-1.5 text-xs font-semibold tracking-wider text-muted uppercase"><Mail className="size-3.5" aria-hidden /> Correo electrónico</dt>
                <dd className="mt-1 text-sm font-medium wrap-anywhere text-primary">{user.correo}</dd>
              </div>
              <div className="rounded-control border border-border-soft bg-surface-soft/40 p-3.5">
                <dt className="flex items-center gap-1.5 text-xs font-semibold tracking-wider text-muted uppercase"><Phone className="size-3.5" aria-hidden /> Celular</dt>
                <dd className="mt-1 text-sm font-medium text-primary">{user.celular || "Sin registrar"}</dd>
              </div>
              <div className="rounded-control border border-border-soft bg-surface-soft/40 p-3.5 sm:col-span-2">
                <dt className="text-xs font-semibold tracking-wider text-muted uppercase">Cédula</dt>
                <dd className="mt-1 text-sm font-medium text-primary">{user.cedula ?? "Sin registrar"}</dd>
              </div>
            </dl>
          </div>
        </Card>

        <div className="space-y-5">
          <Card className="space-y-4">
            <h3 className="flex items-center gap-2 text-base font-semibold text-primary">
              <ShieldCheck className="size-5 text-brand-primary" aria-hidden /> Estado de seguridad
            </h3>
            <ul className="space-y-2.5 text-sm">
              <li className="flex items-center justify-between gap-2 rounded-control bg-surface-soft/60 px-3 py-2">
                <span className="text-muted">Cuenta verificada</span>
                <span className="inline-flex items-center gap-1 font-semibold text-status-approved"><CheckCircle2 className="size-4" aria-hidden /> Activa</span>
              </li>
              <li className="flex items-center justify-between gap-2 rounded-control bg-surface-soft/60 px-3 py-2">
                <span className="text-muted">Inactividad máxima</span>
                <span className="font-semibold text-primary">60 min</span>
              </li>
            </ul>
            <ActionLink secondary href="/recuperacion" className="w-full">Restablecer contraseña por correo</ActionLink>
          </Card>
        </div>
      </div>
    )}
  </>;
}

export async function VehicleList({ search }: { search: Record<string, string | string[] | undefined> }) {
  if (!await requireRole("Ciudadano")) return <AlertBanner variant="error">No se pudo validar la sesión.</AlertBanner>;
  const page = pageIndex(search.pagina);
  const requestPage = pageIndex(search.solicitudesPagina);
  const [result, requests] = await Promise.all([
    portalRequest("GET /api/vehiculos", { query: { pagina: page, tamano: pageSize } }),
    portalRequest("GET /api/catalogos/solicitudes", { query: { pagina: requestPage, tamano: pageSize } }),
  ]);
  const photos = result?.ok ? await readVehiclePhotos(result.body.items.map((vehicle) => vehicle.id)) : {};
  return <>
    <PageHeader title="Mis vehículos" description="Consulta los datos y el historial de tus vehículos." actions={<ActionLink href={vehiclePath + "/nuevo"}>Registrar vehículo</ActionLink>} />
    {result?.ok ? <>
      <RecordTable title="Vehículos registrados" columns={["Vehículo", "VIN", "Año", "Estado", "Acciones"]} rows={result.body.items.map((vehicle) => {
        const photo = photos[vehicle.id];
        const meta = vehicleLabels(vehicle);
        return {
          id: vehicle.id,
          cells: [
            <div key="mat" className="flex items-center gap-3">
              {photo ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={photo}
                  alt={`Foto del vehículo ${vehicle.matricula}`}
                  className="size-12 shrink-0 rounded-control border border-border-soft object-cover"
                />
              ) : (
                <span className="grid size-12 shrink-0 place-items-center rounded-control bg-surface-soft text-brand-primary">
                  <CarFront className="size-5" aria-hidden />
                </span>
              )}
              <div>
                <p className="font-bold text-primary">{meta.marcaNombre} {meta.modeloNombre}</p>
                <p className="font-mono text-xs text-muted">{vehicle.matricula}</p>
              </div>
            </div>,
            <span key="vin" className="font-mono text-xs text-muted">{vehicle.vin}</span>,
            vehicle.anio,
            <span key="est" className="inline-flex shrink-0 whitespace-nowrap [&>span]:whitespace-nowrap"><Badge status="Activo" /></span>,
            <Link key="ver" className="font-semibold whitespace-nowrap hover:underline" href={vehiclePath + "/" + vehicle.id}>Ver vehículo</Link>,
          ],
        };
      })} />
      <Pager path={vehiclePath} page={page} more={result.body.items.length === pageSize} filters={{ solicitudesPagina: String(requestPage) }} />
    </> : <AlertBanner variant="error">{portalError(result)}</AlertBanner>}
    <Card className="space-y-3">
      <h2 className="font-semibold">Solicitudes de catálogo</h2>
      {requests?.ok ? <>
        {requests.body.items.length === 0 && <p className="text-sm text-muted">Aún no tienes solicitudes.</p>}
        <ul className="space-y-2">{requests.body.items.map((item) => <li key={item.id} className="flex flex-wrap items-center gap-2">
          <span>{item.marca ? item.marca + " " : ""}{item.nombre}</span>
          <span className="text-sm text-muted">{{ PENDIENTE: "Pendiente", DISPONIBLE: "Disponible", RECHAZADA: "Rechazada" }[item.estado]}</span>
          {item.motivo && <span className="text-sm">{item.motivo}</span>}
          {item.estado === "DISPONIBLE" && item.catalogoId &&
            <ActionLink href={{ pathname: vehiclePath + "/nuevo", query: { solicitud: item.id } }}>Registrar con esta opción</ActionLink>}
        </li>)}</ul>
        <nav className="flex gap-3" aria-label="Páginas de solicitudes">
          {requestPage > 1 && <Link href={{ pathname: vehiclePath, query: { pagina: page, solicitudesPagina: requestPage - 1 } }}>Anteriores</Link>}
          {requests.body.items.length === pageSize && <Link href={{ pathname: vehiclePath, query: { pagina: page, solicitudesPagina: requestPage + 1 } }}>Siguientes</Link>}
        </nav>
      </> : <AlertBanner variant="error">No se pudieron consultar las solicitudes.</AlertBanner>}
    </Card>
  </>;
}

export async function VehicleScreen({ id, saved = false }: { id: string; saved?: boolean }) {
  if (!uuid.safeParse(id).success) notFound();
  if (!await requireRole("Ciudadano")) return <AlertBanner variant="error">No se pudo validar la sesión.</AlertBanner>;
  const detail = await portalRequest("GET /api/vehiculos/{id}", { params: { id } });
  if (!detail?.ok) return <AlertBanner variant="error">{portalError(detail)}</AlertBanner>;
  const vehicle = detail.body;
  const owner = await checkPhotoOwner(vehicle, input => portalRequest("GET /api/vehiculos", input));
  const photos = owner.owned ? await readVehiclePhotos([vehicle.id]) : {};
  const meta = vehicleLabels(vehicle);
  return <>
    <Link href={vehiclePath} className="inline-flex items-center gap-1.5 text-sm font-semibold hover:underline">
      <ArrowLeft className="size-4" aria-hidden /> Volver a mis vehículos
    </Link>
    <PageHeader title={vehicle.matricula} description="Ficha técnica y accesos de inspección del vehículo."
      actions={<Badge status="Activo" />} />
    {saved && <AlertBanner>Vehículo guardado.</AlertBanner>}
    <div className="grid items-start gap-5 xl:grid-cols-3">
      <Card className="space-y-5 xl:col-span-2">
        <div className="flex flex-wrap items-start gap-5 border-b border-border-soft pb-5">
          {owner.owned && <VehiclePhotoPicker vehicleId={vehicle.id} plate={vehicle.matricula} initialPhoto={photos[vehicle.id] ?? null} />}
          <div className="pt-1">
            <p className="text-xs font-semibold tracking-wider text-muted uppercase">Vehículo registrado</p>
            <p className="text-xl font-bold text-primary">{vehicle.matricula}</p>
            {owner.owned && <p className="mt-1 text-xs text-muted">Sube una foto frontal o lateral para identificar tu vehículo rápidamente.</p>}
          </div>
        </div>
        <dl className="grid gap-4 sm:grid-cols-2">
          <div className="rounded-control border border-border-soft bg-surface-soft/40 p-3.5">
            <dt className="text-xs font-semibold tracking-wider text-muted uppercase">VIN</dt>
            <dd className="mt-1 font-mono text-sm font-semibold break-all text-primary">{vehicle.vin}</dd>
          </div>
          <div className="rounded-control border border-border-soft bg-surface-soft/40 p-3.5">
            <dt className="text-xs font-semibold tracking-wider text-muted uppercase">Año</dt>
            <dd className="mt-1 text-sm font-semibold text-primary">{vehicle.anio}</dd>
          </div>
          <div className="rounded-control border border-border-soft bg-surface-soft/40 p-3.5">
            <dt className="text-xs font-semibold tracking-wider text-muted uppercase">Modelo</dt>
            <dd className="mt-1 text-sm font-semibold text-primary">{meta.marcaNombre} {meta.modeloNombre}</dd>
          </div>
          <div className="rounded-control border border-border-soft bg-surface-soft/40 p-3.5">
            <dt className="text-xs font-semibold tracking-wider text-muted uppercase">Color</dt>
            <dd className="mt-1 text-sm font-semibold text-primary">{meta.colorNombre}</dd>
          </div>
        </dl>
      </Card>

      <Card className="space-y-3">
        <h2 className="text-base font-semibold text-primary">Acciones del vehículo</h2>
        <ActionLink href={vehiclePath + "/" + id + "/editar"} className="w-full">Editar vehículo</ActionLink>
        <ActionLink secondary href={"/ciudadano/historial/" + id} className="w-full">Ver historial</ActionLink>
        <ActionLink secondary href={{ pathname: "/ciudadano/citas/nueva", query: { vehiculo: id } }} className="w-full">
          <MapPin className="size-4" aria-hidden /> Agendar inspección
        </ActionLink>
      </Card>
    </div>
  </>;
}
