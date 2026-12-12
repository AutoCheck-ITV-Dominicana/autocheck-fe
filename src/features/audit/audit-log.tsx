import { ShieldCheck } from "lucide-react";
import { z } from "zod";
import { Button, ButtonLink, DatePicker, Input, LabeledControl } from "@/components/ui/controls";
import { DataTable } from "@/components/ui/data-table";
import { AlertBanner } from "@/components/ui/feedback";
import { Card } from "@/components/ui/layout";
import { sectionAccess } from "@/core/access";
import { pageSize, searchHref, uuid, type SearchParams } from "@/core/search";
import { AdminSection, readSectionPayload, sectionData, SectionApiError } from "@/core/section-server";
import { dominicanDateTime } from "@/shared/dates/dominican";
import { auditDateBounds, auditFilters } from "./audit-filters";

const path = "/admin/auditoria";
const auditRow = z.object({
  id: uuid, actorId: uuid.nullable(), fechaUtc: z.iso.datetime({ offset: true }),
  operacion: z.string(), entidad: z.string(), resultado: z.string(), correlacion: z.string(),
});
const auditPage = z.object({ items: z.array(auditRow), siguienteCursor: z.string().min(1).nullable() });
type AuditRow = z.infer<typeof auditRow>;

const auditColumns = [
  { id: "actor", heading: "Actor o proceso", render: (row: AuditRow) => row.actorId ?? "Proceso del sistema" },
  { id: "date", heading: "Fecha del servidor (Santo Domingo)", render: (row: AuditRow) =>
    <time dateTime={row.fechaUtc}>{dominicanDateTime(row.fechaUtc)}</time> },
  { id: "operation", heading: "Operación", render: (row: AuditRow) => row.operacion },
  { id: "entity", heading: "Entidad", render: (row: AuditRow) => row.entidad },
  { id: "result", heading: "Resultado", render: (row: AuditRow) => row.resultado },
  { id: "correlation", heading: "Correlación", render: (row: AuditRow) => <span className="font-mono text-xs">{row.correlacion}</span> },
];

export function AuditLog({ search }: { search: Promise<SearchParams> }) {
  return <AdminSection title="Auditoría" access={sectionAccess.audit} render={async ({ api }) => {
    const parsed = auditFilters.safeParse(await search);
    const { cursor, evento, ...filters } = parsed.data ?? auditFilters.parse({});
    const { desde, hasta, operacion, entidad, actorId } = filters;
    const fields = <form action={path} className="grid gap-3 rounded-control border border-border-soft bg-surface-soft/40 p-4 sm:grid-cols-2 xl:grid-cols-3">
      <LabeledControl label="Desde (Santo Domingo)"><DatePicker name="desde" defaultValue={desde} /></LabeledControl>
      <LabeledControl label="Hasta (Santo Domingo)"><DatePicker name="hasta" defaultValue={hasta} /></LabeledControl>
      <LabeledControl label="ID del actor"><Input name="actorId" maxLength={36} defaultValue={actorId} /></LabeledControl>
      <LabeledControl label="Operación"><Input name="operacion" maxLength={128} defaultValue={operacion} /></LabeledControl>
      <LabeledControl label="Entidad"><Input name="entidad" maxLength={256} defaultValue={entidad} /></LabeledControl>
      <Button type="submit" size="touch" className="self-end">Filtrar auditoría</Button>
    </form>;
    if (!parsed.success) return <Card>{fields}<AlertBanner variant="error">Revisa los identificadores y el rango de fechas.</AlertBanner></Card>;
    if (evento) {
      const entry = readSectionPayload(auditRow, await sectionData(api, "GET /api/auditorias/{id}", { params: { id: evento } }));
      return <Card className="space-y-4">
        <ButtonLink href={searchHref(path, { ...filters, cursor })}>Volver al registro</ButtonLink>
        <h2 className="flex items-center gap-2 text-lg font-bold text-primary"><ShieldCheck className="size-5 text-brand-primary" aria-hidden /> Detalle del evento</h2>
        <dl className="grid gap-4 sm:grid-cols-2">{auditColumns.map((column) => <div key={column.id} className="rounded-control border border-border-soft bg-surface-soft/40 p-3.5">
          <dt className="text-xs font-semibold tracking-wider text-muted uppercase">{column.heading}</dt>
          <dd className="mt-1 text-sm font-medium text-primary">{column.render(entry)}</dd>
        </div>)}</dl>
      </Card>;
    }
    const response = await sectionData(api, "GET /api/auditorias", { query: {
      ...auditDateBounds(filters), operacion: operacion || undefined, entidad: entidad || undefined, actorId,
      cursor, tamano: pageSize, orden: "fechaUtc", direccion: "desc",
    } }).catch((error: unknown) => {
      if (cursor && error instanceof SectionApiError && error.status === 400 && error.code === "CURSOR_INVALIDO") return null;
      throw error;
    });
    if (response === null) return <Card className="space-y-4">
      {fields}
      <AlertBanner variant="error">No se puede abrir esta página del registro con el cursor actual.</AlertBanner>
      <ButtonLink href={searchHref(path, filters)}>Volver a la primera página</ButtonLink>
    </Card>;
    const log = readSectionPayload(auditPage, response);

    return <Card><DataTable<AuditRow> caption="Registro de auditoría" filters={fields} columns={[
      ...auditColumns,
      { id: "detail", heading: "Detalle", render: (row) =>
        <ButtonLink href={searchHref(path, { ...filters, cursor, evento: row.id })} prefetch={false}>Ver evento</ButtonLink> },
    ]} rowKey={(row) => row.id} state={{ status: "ready", rows: log.items, hasNext: log.siguienteCursor !== null }}
      cursors={{ first: cursor ? searchHref(path, filters) : undefined,
        next: log.siguienteCursor ? searchHref(path, { ...filters, cursor: log.siguienteCursor }) : undefined }} /></Card>;
  }} />;
}
