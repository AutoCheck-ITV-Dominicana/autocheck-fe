import Link from "next/link";
import { ArrowLeft, Building2, Clock3, Layers, Plus, Search } from "lucide-react";
import { notFound } from "next/navigation";
import { AdminForm } from "./forms";
import { Badge } from "@/components/ui/badge";
import { ActionLink, Button, Checkbox, Input, LabeledControl } from "@/components/ui/controls";
import { AlertBanner, EmptyState } from "@/components/ui/feedback";
import { Breadcrumb, Card, PageHeader } from "@/components/ui/layout";
import { Pager, RecordTable } from "@/components/ui/records";
import { portalError, portalRequest } from "@/features/inspections/backend";
import { pageIndex, pageSize, uuid } from "@/shared/forms/portal-input";
import type { Centro, Rampa } from "@/shared/api/contract.generated";
import { adminAccess } from "./access";
import { saveCenter, saveRamp, saveSchedule } from "./actions";
import { weekdays } from "./validation";

const path = "/admin/centros";
type Search = Record<string, string | string[] | undefined>;

export async function Centers({ search }: { search: Search }) {
  const admin = await adminAccess("centros.gestionar");
  if (!admin) return <AlertBanner variant="error">Sesión no disponible.</AlertBanner>;
  if (admin.centroId) return <CenterDetails id={admin.centroId} saved={false} />;
  const requested = uuid.safeParse(search.centro);
  if (requested.success) return <CenterDetails id={requested.data} saved={false} />;
  const page = pageIndex(search.pagina);
  const result = await portalRequest("GET /api/centros", { query: { pagina: page, tamano: pageSize } });
  return <>
    <Breadcrumb items={[{ href: "/admin", label: "Administración" }, { href: path, label: "Centros" }]} />
    <PageHeader title="Centros de inspección" description="Administra la red de centros, las rampas y los horarios."
      actions={<ActionLink href={path + "/nuevo"}><Plus aria-hidden className="size-4" /> Agregar centro</ActionLink>} />
    <Card>
      <form action={path} className="flex flex-wrap items-end gap-4">
        <label className="min-w-0 grow space-y-1.5">
          <span className="text-xs font-semibold tracking-wide text-muted">Identificador de un centro activo o inactivo</span>
          <Input name="centro" required maxLength={36} placeholder="UUID del centro…" />
        </label>
        <Button type="submit" size="touch"><Search className="size-4" aria-hidden /> Buscar centro</Button>
      </form>
      {search.centro && !requested.success && <p role="alert" className="mt-2 text-sm font-medium text-status-rejected">Introduce un identificador UUID válido.</p>}
    </Card>
    {result?.ok ? <>
      <RecordTable title="Centros activos" columns={["Centro", "Dirección", "Estado", "Acciones"]} rows={result.body.items.map(center => ({
        id: center.id,
        cells: [
          <Link key="name" className="font-bold text-primary hover:text-brand-primary hover:underline" href={path + "/" + center.id}>{center.nombre}</Link>,
          <span key="dir" className="text-muted">{center.direccion}</span>,
          <Badge key="est" status={center.activo ? "Activo" : "Inactivo"} />,
          <Link key="view" className="font-semibold hover:underline" href={path + "/" + center.id}>Ver centro</Link>,
        ],
      }))} />
      <Pager path={path} page={page} more={result.body.items.length === pageSize} />
    </> : <AlertBanner variant="error">{portalError(result)}</AlertBanner>}
  </>;
}

function CenterFields({ center }: { center?: Centro }) {
  return <>
    <LabeledControl label="Nombre del centro"><Input name="nombre" required maxLength={120} defaultValue={center?.nombre} /></LabeledControl>
    <LabeledControl label="Dirección"><Input name="direccion" required maxLength={300} defaultValue={center?.direccion} /></LabeledControl>
    <Checkbox name="activo" label="Centro activo" defaultChecked={center?.activo ?? true} />
  </>;
}

export async function NewCenter() {
  if (!await adminAccess("centros.gestionar", { global: true })) return <AlertBanner variant="error">Sesión no disponible.</AlertBanner>;
  return <>
    <Link href={path} className="inline-flex items-center gap-1.5 text-sm font-semibold hover:underline"><ArrowLeft className="size-4" aria-hidden /> Volver a centros</Link>
    <PageHeader title="Nuevo centro de inspección" description="Registra una nueva sede en la red nacional de inspección." />
    <Card className="max-w-2xl space-y-4">
      <h2 className="flex items-center gap-2 border-b border-border-soft pb-3 text-lg font-semibold text-primary">
        <Building2 className="size-5 text-brand-primary" aria-hidden /> Información general
      </h2>
      <AdminForm action={saveCenter.bind(null, null)} label="Crear centro"><CenterFields /></AdminForm>
    </Card>
  </>;
}

function RampEditor({ center, ramp }: { center: string; ramp?: Rampa }) {
  return <AdminForm action={saveRamp.bind(null, center, ramp?.id ?? null)} label={ramp ? "Guardar rampa" : "Agregar rampa"}>
    <LabeledControl label="Nombre de rampa"><Input name="nombre" required maxLength={80} defaultValue={ramp?.nombre} /></LabeledControl>
    <Checkbox name="activa" label="Rampa activa" defaultChecked={ramp?.activa ?? true} />
  </AdminForm>;
}

export async function CenterDetails({ id, saved }: { id: string; saved: boolean }) {
  if (!uuid.safeParse(id).success) notFound();
  const admin = await adminAccess("centros.gestionar", { center: id });
  if (!admin) return <AlertBanner variant="error">Sesión no disponible.</AlertBanner>;
  const result = await portalRequest("GET /api/centros/{id}", { params: { id } });
  if (!result?.ok) return <AlertBanner variant="error">{portalError(result)}</AlertBanner>;
  const { centro, rampas, horarios } = result.body;
  const simultaneous = centro.activo ? rampas.filter(ramp => ramp.activa).length : 0;
  return <>
    {!admin.centroId && <Link href={path} className="inline-flex items-center gap-1.5 text-sm font-semibold hover:underline"><ArrowLeft className="size-4" aria-hidden /> Volver a centros</Link>}
    <Card className="flex flex-wrap items-center justify-between gap-4 bg-gradient-to-r from-surface-elevated to-surface-soft">
      <div className="flex items-center gap-4">
        <span className="grid size-14 shrink-0 place-items-center rounded-panel bg-surface-soft text-brand-primary"><Building2 aria-hidden className="size-7" /></span>
        <PageHeader title={centro.nombre} description={centro.direccion + " · " + (centro.activo ? "Activo" : "Inactivo")} />
      </div>
      <Badge status={centro.activo ? "Activo" : "Inactivo"} />
    </Card>
    {saved && <AlertBanner>Cambios guardados.</AlertBanner>}
    <div className="grid items-start gap-5 xl:grid-cols-2">
      <Card className="space-y-4">
        <h2 className="text-lg font-semibold text-primary">Información del centro</h2>
        <p className="font-mono text-xs text-muted">{centro.id}</p>
        <AdminForm action={saveCenter.bind(null, id)} label="Guardar centro">
          <CenterFields center={centro} />
          <p className="text-xs text-muted">Desactivar el centro impide nuevas reservas. Las citas confirmadas y las retenciones vigentes pueden bloquear el cambio.</p>
        </AdminForm>
      </Card>
      <Card className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="flex items-center gap-2 text-lg font-semibold text-primary"><Layers className="size-4 text-brand-primary" aria-hidden /> Rampas</h2>
          <span className="rounded-full bg-surface-soft px-3 py-1 text-xs font-semibold text-brand-primary">Capacidad simultánea: {simultaneous}</span>
        </div>
        {rampas.length ? rampas.map(ramp => <details key={ramp.id} className="rounded-control border border-border-soft bg-surface-soft/40 p-3.5">
          <summary className="cursor-pointer font-semibold text-primary">{ramp.nombre} · {ramp.activa ? "Activa" : "Inactiva"}</summary>
          <div className="pt-4"><RampEditor center={id} ramp={ramp} /></div>
        </details>) : <EmptyState message="Este centro aún no tiene rampas." />}
        <details open={!rampas.length} className="rounded-control border border-dashed border-border-soft bg-surface-soft/40 p-3.5">
          <summary className="cursor-pointer font-semibold text-brand-primary">Nueva rampa</summary><div className="pt-4"><RampEditor center={id} /></div>
        </details>
      </Card>
    </div>
    <Card className="space-y-4">
      <h2 className="flex items-center gap-2 text-lg font-semibold text-primary"><Clock3 className="size-4 text-brand-primary" aria-hidden /> Horario de atención</h2>
      <p className="text-xs text-muted">Minutos desde medianoche en Santo Domingo, en intervalos de 30. Deja ambos campos vacíos en los días cerrados.</p>
      <AdminForm action={saveSchedule.bind(null, id)} label="Guardar horarios">
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">{weekdays.map((day, index) => {
          const hours = horarios.find(value => value.dia === index);
          return <fieldset key={day} className="grid grid-cols-2 gap-2.5 rounded-control border border-border-soft bg-surface-soft/40 p-3">
            <legend className="px-1 text-sm font-semibold text-primary">{day}</legend>
            <label className="grid gap-1"><span className="text-xs font-medium text-muted">Apertura</span><Input type="number" name={"abre-" + index} min={0} max={1410} step={30} defaultValue={hours?.aperturaMinutos} /></label>
            <label className="grid gap-1"><span className="text-xs font-medium text-muted">Cierre</span><Input type="number" name={"cierra-" + index} min={30} max={1440} step={30} defaultValue={hours?.cierreMinutos} /></label>
          </fieldset>;
        })}</div>
      </AdminForm>
    </Card>
  </>;
}
