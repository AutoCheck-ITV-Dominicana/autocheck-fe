import Link from "next/link";
import { z } from "zod";
import { ArrowLeft, CalendarCheck, CarFront, Search, UserCheck } from "lucide-react";
import { ActionForm } from "@/components/ui/action-form";
import { Badge } from "@/components/ui/badge";
import { ActionLink, Button, Checkbox, Input, LabeledControl, Select } from "@/components/ui/controls";
import { AlertBanner, EmptyState } from "@/components/ui/feedback";
import { Card, PageHeader } from "@/components/ui/layout";
import { Pager, RecordTable } from "@/components/ui/records";
import { requireRole } from "@/features/identity/guards";
import { portalError, portalRequest } from "@/features/inspections/backend";
import { dominicanDateTime } from "@/shared/dates/dominican";
import { pageIndex, pageSize, uuid } from "@/shared/forms/portal-input";
import type { Centro, Permiso, Rol, Usuario } from "@/shared/api/contract.generated";
import { adminAccess } from "./access";
import { assignInspector, updateAccess } from "./actions";

type Search = Record<string, string | string[] | undefined>;
const roles: Rol[] = ["Ciudadano", "Inspector", "Administrador"];
const fixedPermissions: Permiso[] = ["usuarios.gestionar", "centros.gestionar", "reglas.gestionar", "auditoria.consultar"];

function UserEditor({ user, centers, scope, permissions, allowedRoles }: {
  user: Usuario; centers: Centro[]; scope: string | null; permissions: Permiso[]; allowedRoles: Rol[];
}) {
  return <ActionForm action={updateAccess.bind(null, user.id, user.version)} submit="Guardar acceso">
    <div className="grid gap-4 sm:grid-cols-2">
      <label className="grid gap-1.5 text-sm font-medium"><span className="text-xs font-semibold text-muted">Rol</span><Select name="rol" defaultValue={user.rol}>
        {allowedRoles.filter(role => !scope || role !== "Administrador").map(role => <option key={role}>{role}</option>)}
      </Select></label>
      <label className="grid gap-1.5 text-sm font-medium"><span className="text-xs font-semibold text-muted">Centro</span><Select name="centroId" defaultValue={scope ?? user.centroId ?? ""}>
        {!scope && <option value="">Sin centro</option>}
        {user.centroId && !centers.some(center => center.id === user.centroId) && (
          <option value={user.centroId}>Centro actual</option>
        )}
        {centers.filter(center => !scope || center.id === scope).map(center => <option key={center.id} value={center.id}>{center.nombre}</option>)}
      </Select></label>
    </div>
    {!scope && <fieldset className="rounded-control border border-border-soft bg-surface-soft/40 p-3.5">
      <legend className="px-1 text-xs font-semibold text-primary">Permisos del administrador</legend>
      {permissions.map(perm => <Checkbox key={perm} name="permiso" value={perm} defaultChecked={user.permisos.includes(perm)} label={perm} />)}
    </fieldset>}
    <Checkbox name="activo" label="Cuenta activa" defaultChecked={user.activo} />
  </ActionForm>;
}

export async function Users({ search }: { search: Search }) {
  const admin = await adminAccess("usuarios.gestionar");
  if (!admin) return <AlertBanner variant="error">Sesión no disponible.</AlertBanner>;
  const page = pageIndex(search.pagina);
  const role = roles.find(value => value === search.rol);
  const active = search.activo === "true" ? true : search.activo === "false" ? false : undefined;
  const [users, centers, roleCatalog, permissionCatalog] = await Promise.all([
    portalRequest("GET /api/usuarios", { query: { rol: role, activo: active, pagina: page, tamano: pageSize } }),
    portalRequest("GET /api/centros", { query: { tamano: pageSize } }),
    portalRequest("GET /api/roles", {}), portalRequest("GET /api/permisos", {}),
  ]);
  return <>
    <PageHeader title="Usuarios y roles" description="Administra el acceso y el alcance de las cuentas de AutoCheck." />
    {search.guardado === "1" && <AlertBanner>Acceso actualizado.</AlertBanner>}
    <Card><form action="/admin/usuarios" className="grid items-end gap-4 sm:grid-cols-3">
      <label className="grid gap-1.5 text-sm font-medium"><span className="text-xs font-semibold text-muted">Filtrar por rol</span><Select name="rol" defaultValue={role ?? ""}><option value="">Todos</option>{roles.map(value => <option key={value}>{value}</option>)}</Select></label>
      <label className="grid gap-1.5 text-sm font-medium"><span className="text-xs font-semibold text-muted">Estado</span><Select name="activo" defaultValue={active === undefined ? "" : String(active)}>
        <option value="">Todos</option><option value="true">Activa</option><option value="false">Inactiva</option>
      </Select></label>
      <Button type="submit" size="touch">Filtrar</Button>
    </form></Card>
    {users?.ok ? <>
      {users.body.items.length ? <div className="space-y-3">{users.body.items.map(user => <Card key={user.id} className="p-4">
        <details>
          <summary className="cursor-pointer"><span className="font-semibold text-primary">{user.nombre}</span> · {user.rol} · {user.activo ? "Activa" : "Inactiva"}</summary>
          <div className="space-y-3 pt-3">
            <p className="wrap-anywhere text-sm text-muted">{user.correo}</p>
            <p className="text-sm font-medium">Cédula: {user.cedula ?? "Sin registrar"}</p>
            <Link className="text-sm font-semibold underline" href={"/admin/usuarios/" + user.id}>Ver acceso detallado</Link>
            {user.id === admin.id ? <p className="text-sm text-muted">Otro administrador puede gestionar tu acceso.</p> : <UserEditor user={user}
              centers={centers?.ok ? centers.body.items : []} scope={admin.centroId}
              permissions={permissionCatalog?.ok ? permissionCatalog.body.items.map(item => item.codigo) : fixedPermissions}
              allowedRoles={roleCatalog?.ok ? roleCatalog.body.items.map(item => item.codigo) : roles} />}
          </div>
        </details>
      </Card>)}</div> : <EmptyState message="No hay usuarios para estos filtros." />}
      <Pager path="/admin/usuarios" page={page} more={users.body.items.length === pageSize} filters={{ rol: role, activo: active === undefined ? undefined : String(active) }} />
    </> : <AlertBanner variant="error">{portalError(users)}</AlertBanner>}
  </>;
}

const inspectorPage = z.object({
  pagina: z.number().int(),
  items: z.array(z.object({
    id: uuid,
    nombre: z.string(),
    centroId: uuid.nullable(),
    rol: z.enum(roles),
    activo: z.boolean(),
    archivadoUtc: z.string().nullable(),
  })).max(pageSize),
});

async function listActiveInspectors() {
  const inspectors = new Map<string, z.infer<typeof inspectorPage>["items"][number]>();
  for (let pagina = 1; pagina <= 500_000; pagina++) {
    const result = await portalRequest("GET /api/usuarios", {
      query: { rol: "Inspector", activo: true, pagina, tamano: pageSize },
    });
    if (!result?.ok) return null;
    const parsed = inspectorPage.safeParse(result.body);
    if (!parsed.success || parsed.data.pagina !== pagina) return null;
    const { items } = parsed.data;
    const seen = inspectors.size;
    for (const inspector of items) inspectors.set(inspector.id, inspector);
    if (items.length && inspectors.size === seen) return null;
    if (items.length < pageSize) break;
  }
  return [...inspectors.values()].filter(person => person.rol === "Inspector" && person.activo && !person.archivadoUtc);
}

export async function Assignments({ search }: { search: Search }) {
  const admin = await adminAccess("centros.gestionar");
  if (!admin) return <AlertBanner variant="error">Sesión no disponible.</AlertBanner>;
  const page = pageIndex(search.pagina);
  const canListUsers = admin.permisos.includes("usuarios.gestionar");
  const appointments = await portalRequest("GET /api/citas", { query: { estado: "CONFIRMADA", pagina: page, tamano: pageSize } });
  const inspectors = canListUsers && appointments?.ok && appointments.body.items.length > 0
    ? await listActiveInspectors() : null;
  return <>
    <PageHeader title="Asignación de citas" description="Selecciona un inspector activo del mismo centro de la cita." />
    {search.asignada === "1" && <AlertBanner>Inspector asignado.</AlertBanner>}
    {appointments?.ok ? <>
      {appointments.body.items.length ? <div className="grid items-start gap-4 lg:grid-cols-2">
        {appointments.body.items.map(cita => {
          const options = inspectors?.filter(person => person.centroId === cita.centroId) ?? [];
          const currentInspector = options.find(person => person.id === cita.inspectorId);
          return <Card key={cita.id} role="group" aria-label={`Cita ${cita.id}`} className="space-y-3 border-s-4 border-s-brand-primary">
            <div className="flex items-center justify-between gap-2">
              <h2 className="flex items-center gap-2 text-lg font-bold text-primary">
                <CalendarCheck className="size-4 text-brand-primary" aria-hidden /> {dominicanDateTime(cita.inicioUtc)}
              </h2>
            </div>
            <p className="font-mono text-xs text-muted">Referencia {cita.id}</p>
            <p className="flex items-center gap-1.5 text-sm font-medium text-primary">
              <UserCheck className="size-4 text-brand-accent" aria-hidden />
              {currentInspector ? `Inspector asignado: ${currentInspector.nombre}` : cita.inspectorId ? "Inspector asignado" : "Pendiente de asignación"}
            </p>
            {inspectors && !options.length ? <p className="text-sm text-muted">Este centro no tiene inspectores activos.</p> : (
              <ActionForm action={assignInspector.bind(null, cita.id)} submit="Asignar inspector">
                {inspectors ? <LabeledControl label="Inspector">
                  <Select name="inspectorId" defaultValue={currentInspector?.id ?? ""} required>
                    <option value="">Selecciona un inspector</option>
                    {options.map(item => <option value={item.id} key={item.id}>{item.nombre}</option>)}
                  </Select>
                </LabeledControl> : <LabeledControl label="Identificador del inspector">
                  <Input name="inspectorId" defaultValue={cita.inspectorId ?? ""} required maxLength={36} />
                </LabeledControl>}
              </ActionForm>
            )}
          </Card>;
        })}
      </div> : <EmptyState message="No hay citas confirmadas para asignar." />}
      <Pager path="/admin/citas" page={page} more={appointments.body.items.length === pageSize} />
    </> : <AlertBanner variant="error">{portalError(appointments)}</AlertBanner>}
  </>;
}

export async function VehicleLookup({ search, role }: { search: Search; role: "Administrador" | "Inspector" }) {
  if (!await requireRole(role)) return <AlertBanner variant="error">Sesión no disponible.</AlertBanner>;
  const ref = uuid.safeParse(search.referencia);
  const byAppointment = search.tipo === "cita";
  const appointment = ref.success && byAppointment ? await portalRequest("GET /api/citas/{id}", { params: { id: ref.data } }) : null;
  const id = ref.success ? byAppointment ? appointment?.ok ? appointment.body.vehiculoId : undefined : ref.data : undefined;
  const result = id ? await portalRequest("GET /api/vehiculos/{id}", { params: { id } }) : null;
  const history = result?.ok && id ? await portalRequest("GET /api/vehiculos/{id}/historial", { params: { id }, query: { tamano: pageSize } }) : null;
  return <>
    <PageHeader title="Buscar vehículo" description="Consulta vehículos vinculados a citas dentro de tu alcance." />
    <Card><form action={role === "Administrador" ? "/admin/vehiculos" : "/inspector/vehiculos"} className="grid items-end gap-4 sm:grid-cols-3">
      <LabeledControl label="Buscar por"><Select name="tipo" defaultValue={byAppointment ? "cita" : "vehiculo"}>
        <option value="vehiculo">ID de vehículo</option><option value="cita">Referencia de cita</option>
      </Select></LabeledControl>
      <LabeledControl label="Identificador"><Input name="referencia" defaultValue={ref.success ? ref.data : ""} maxLength={36} required placeholder="UUID del vehículo o cita…" /></LabeledControl>
      <Button type="submit" size="touch"><Search className="size-4" aria-hidden /> Buscar vehículo</Button>
    </form></Card>
    {search.referencia && !ref.success && <AlertBanner variant="error">Introduce un identificador UUID válido.</AlertBanner>}
    {(appointment && !appointment.ok || id && !result?.ok) && <AlertBanner variant="error">{portalError(appointment && !appointment.ok ? appointment : result?.ok ? null : result)}</AlertBanner>}
    {result?.ok && <Card className="flex flex-wrap items-center justify-between gap-4">
      <div className="flex items-center gap-4">
        <span className="grid size-12 place-items-center rounded-control bg-surface-soft text-brand-primary"><CarFront className="size-6" aria-hidden /></span>
        <div>
          <h2 className="text-xl font-bold text-primary">{result.body.matricula}</h2>
          {result.body.catalogo && <p className="text-sm text-muted">
            {result.body.catalogo.marca} {result.body.catalogo.modelo} · {result.body.catalogo.color}
          </p>}
          <p className="text-sm text-muted">VIN {result.body.vin} · Año {result.body.anio}</p>
        </div>
      </div>
      <Badge status={result.body.archivadoUtc ? "Inactivo" : "Activo"} />
    </Card>}
    {history?.ok && <RecordTable title="Historial autorizado" columns={["Cierre", "Resultado", "Reglas", "Detalle"]} rows={history.body.items.map(entry => ({
      id: entry.id,
      cells: [
        entry.cierreUtc ? dominicanDateTime(entry.cierreUtc) : "No disponible",
        entry.resultado ? <Badge key="res" status={entry.resultado} /> : "No disponible",
        entry.versionReglas,
        role === "Inspector" ? <Link key="link" className="font-semibold hover:underline" href={"/inspector/inspecciones/" + entry.id}>Ver inspección</Link> : <span key="id" className="font-mono text-xs">{entry.id}</span>,
      ],
    }))} />}
    {history && !history.ok && <AlertBanner variant="error">{portalError(history)}</AlertBanner>}
    <ActionLink secondary href={role === "Administrador" ? "/admin" : "/inspector"}><ArrowLeft className="size-4" aria-hidden /> Volver al panel</ActionLink>
  </>;
}
