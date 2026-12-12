import { CheckCircle2, ClipboardCheck, Percent, ShieldAlert } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { ActionLink, Button, DatePicker, Input, LabeledControl } from "@/components/ui/controls";
import { DataTable } from "@/components/ui/data-table";
import { AlertBanner } from "@/components/ui/feedback";
import { Card } from "@/components/ui/layout";
import { StatCard, UpdatedAt } from "@/components/ui/statistics";
import { sectionAccess } from "@/core/access";
import { pageSize, searchHref, type SearchParams } from "@/core/search";
import { readSectionPayload, sectionData, AdminSection } from "@/core/section-server";
import type { Alerta, FilaMetrica, Metricas } from "@/shared/api/contract.generated";
import { dominicanDateTime } from "@/shared/dates/dominican";
import { parseReportFilters, reportFilters } from "./report-filters";
import { alertsPayload, distinctAlertWindows, metricsPayload, percentageLabel, rejectionLabel } from "./report-view-model";

const path = "/admin/reportes";

export function MetricsCards({ metrics }: { metrics: Metricas }) {
  return <section aria-label="Totales de inspección" className="space-y-3">
    <UpdatedAt at={metrics.ultimaActualizacionUtc} />
    <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
      <StatCard title="Cerradas" closed={metrics.cerradas} value={metrics.cerradas}
        icon={<ClipboardCheck className="size-4" aria-hidden />} subtitle="Inspecciones finalizadas" />
      <StatCard title="Aprobadas" closed={metrics.cerradas} value={metrics.aprobadas}
        icon={<CheckCircle2 className="size-4" aria-hidden />} subtitle="Vehículos conformes" />
      <StatCard title="Rechazadas" closed={metrics.cerradas} value={metrics.rechazadas}
        icon={<ShieldAlert className="size-4" aria-hidden />} subtitle="Requieren reinspección" />
      <StatCard title="Porcentaje de rechazo" closed={metrics.cerradas} value={rejectionLabel(metrics.cerradas, metrics.rechazadas)}
        icon={<Percent className="size-4" aria-hidden />} subtitle="Proporción sobre cierres" highlight />
    </div>
  </section>;
}

export async function Dashboard({ search }: { search: Promise<SearchParams> }) {
  const parameters = await search;
  const alertsView = parameters.vista === "alertas";
  return <AdminSection title={alertsView ? "Alertas operativas" : "Reportes de inspección"}
    description="Periodo de cierre en hora de Santo Domingo." access={sectionAccess.reports}
    render={async ({ api, profile }) => {
      const parsed = parseReportFilters(parameters, profile.centroId);
      const { pagina, ...filters } = parsed.data ?? reportFilters.parse({ centroId: profile.centroId ?? undefined });
      const vista = alertsView ? "alertas" : undefined;
      const fields = <Card className="space-y-4">
        <form action={path} className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {vista && <input type="hidden" name="vista" value={vista} />}
          <LabeledControl label="Desde"><DatePicker name="desde" defaultValue={filters.desde} required /></LabeledControl>
          <LabeledControl label="Hasta"><DatePicker name="hasta" defaultValue={filters.hasta} required /></LabeledControl>
          <LabeledControl label="ID del centro"><Input name="centroId" defaultValue={filters.centroId} maxLength={36}
            readOnly={profile.centroId !== null} /></LabeledControl>
          <LabeledControl label="ID de la rampa"><Input name="rampaId" defaultValue={filters.rampaId} maxLength={36} /></LabeledControl>
          <LabeledControl label="ID del inspector"><Input name="inspectorId" defaultValue={filters.inspectorId} maxLength={36} /></LabeledControl>
          <div className="flex flex-wrap items-end gap-2">
            <Button type="submit" size="touch" className="flex-1">Aplicar filtros</Button>
            <ActionLink secondary href={searchHref(path, { ...filters, vista: alertsView ? undefined : "alertas" })}>
              {alertsView ? "Ver reportes" : "Ver alertas"}
            </ActionLink>
          </div>
        </form>
      </Card>;

      if (!parsed.success) return <>{fields}<AlertBanner variant="error">
        Usa identificadores válidos y un rango de hasta 366 días de diferencia.
      </AlertBanner></>;
      const query = { ...filters, pagina, tamano: pageSize };
      const pageHref = (target: number) => searchHref(path, { ...filters, pagina: target, vista });

      if (alertsView) {
        const alerts = readSectionPayload(alertsPayload, await sectionData(api, "GET /api/reportes/alertas", { query }));
        return <>
          {fields}
          <AlertBanner>Una alerta señala una anomalía que requiere revisión. La alerta por sí sola no prueba fraude.</AlertBanner>
          <Card>
            <DataTable<Alerta> caption="Ventanas con alerta" emptyMessage="No hay alertas para este periodo." columns={[
              { id: "day", heading: "Día", render: (row) => row.fecha },
              { id: "center", heading: "Centro", render: (row) => <span className="font-mono text-xs">{row.centroId}</span> },
              { id: "inspector", heading: "Inspector", render: (row) => <span className="font-mono text-xs">{row.inspectorId}</span> },
              { id: "window", heading: "Período (Santo Domingo)", render: (row) => <>
                <time dateTime={row.desdeUtc}>{dominicanDateTime(row.desdeUtc)}</time>{" al "}
                <time dateTime={row.hastaUtc}>{dominicanDateTime(row.hastaUtc)}</time>
              </> },
              { id: "approved", heading: "Aprobadas", render: (row) => <div className="space-y-1">
                <p className="font-semibold">{row.aprobadas} de {row.total}</p>
                <p className="text-xs text-muted">{percentageLabel(100 * row.aprobadas / row.total)}</p>
                <Badge status="Anomalía preventiva" />
              </div> },
              { id: "inspections", heading: "Inspecciones", render: (row) => <details>
                <summary className="min-h-11 cursor-pointer py-3 font-semibold text-brand-primary">Ver los {row.total} identificadores</summary>
                <ol className="list-decimal space-y-1 ps-6 font-mono text-xs">{row.inspecciones.map((id) => <li key={id}>{id}</li>)}</ol>
              </details> },
            ]} rowKey={(row) => row.id} updatedAt={alerts.ultimaActualizacionUtc}
              state={{ status: "ready", rows: distinctAlertWindows(alerts.items), hasNext: pagina < 500000 && alerts.items.length === pageSize }}
              page={pagina} pageHref={pageHref} />
          </Card>
        </>;
      }

      const metrics = readSectionPayload(metricsPayload, await sectionData(api, "GET /api/reportes/inspecciones", { query }));
      return <>
        {fields}
        <MetricsCards metrics={metrics} />
        <Card>
          <DataTable<FilaMetrica> caption="Inspecciones por día y rampa" columns={[
            { id: "day", heading: "Día", render: (row) => row.dia },
            { id: "center", heading: "Centro", render: (row) => <span className="font-mono text-xs">{row.centroId}</span> },
            { id: "ramp", heading: "Rampa", render: (row) => <span className="font-mono text-xs">{row.rampaId}</span> },
            { id: "inspector", heading: "Inspector", render: (row) => <span className="font-mono text-xs">{row.inspectorId}</span> },
            { id: "closed", heading: "Cerradas", render: (row) => row.cerradas },
            { id: "approved", heading: "Aprobadas", render: (row) => row.aprobadas },
            { id: "rejected", heading: "Rechazadas", render: (row) => row.rechazadas },
            { id: "percentage", heading: "Rechazo", render: (row) => rejectionLabel(row.cerradas, row.rechazadas) },
          ]} rowKey={(row) => [row.dia, row.centroId, row.rampaId, row.inspectorId].join(":")}
            state={{ status: "ready", rows: metrics.items, hasNext: pagina < 500000 && metrics.items.length === pageSize }}
            page={pagina} pageHref={pageHref} />
        </Card>
      </>;
    }} />;
}
