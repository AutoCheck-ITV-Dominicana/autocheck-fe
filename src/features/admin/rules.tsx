import { Sliders } from "lucide-react";
import { Input, LabeledControl } from "@/components/ui/controls";
import { DataTable } from "@/components/ui/data-table";
import { Card } from "@/components/ui/layout";
import { sectionAccess } from "@/core/access";
import { pageNumber, pageSize, searchHref, uuid, type SearchParams } from "@/core/search";
import { AdminSection, readSectionPayload, sectionData } from "@/core/section-server";
import type { Regla } from "@/shared/api/contract.generated";
import { dominicanDateTime } from "@/shared/dates/dominican";
import { saveRule } from "./actions";
import { AdminForm } from "./forms";
import { z } from "zod";

const ruleHistory = z.object({ items: z.array(z.object({
  id: uuid, version: z.string(), m: z.int().min(0).max(2_147_483_647), vigenciaUtc: z.iso.datetime({ offset: true }),
})) }) satisfies z.ZodType<{ items: Regla[] }>;

export function Rules({ search }: { search: Promise<SearchParams> }) {
  return <AdminSection title="Reglas de inspección" access={sectionAccess.rules} render={async ({ api }) => {
    const pagina = pageNumber.parse((await search).pagina);
    const loadPage = async (page: number) => readSectionPayload(ruleHistory,
      await sectionData(api, "GET /api/configuracion/reglas-inspeccion", { query: { pagina: page, tamano: pageSize } }));
    const { items } = await loadPage(pagina);
    const next = pagina < 500000 && items.length === pageSize ? (await loadPage(pagina + 1)).items[0] : undefined;
    const rows = items.map((rule, index) => ({ ...rule, previousM: (items[index + 1] ?? next)?.m }));
    return <>
      <Card className="space-y-4">
        <div className="flex items-center gap-3 border-b border-border-soft pb-3">
          <span className="grid size-10 place-items-center rounded-control bg-surface-soft text-brand-primary"><Sliders className="size-5" aria-hidden /></span>
          <div>
            <h2 className="text-lg font-bold text-primary">Máximo de defectos leves (M)</h2>
            <p className="text-xs text-muted">Cada versión se aplica a las inspecciones que se inicien a partir de su vigencia.</p>
          </div>
        </div>
        <AdminForm action={saveRule} label="Crear versión">
          <div className="grid gap-4 sm:grid-cols-2">
            <LabeledControl label="Límite de defectos leves (M)"><Input name="m" type="number" min={0} step={1} max={2147483647} required /></LabeledControl>
            <LabeledControl label="Vigencia (Santo Domingo)"><Input name="vigencia" type="datetime-local" required /></LabeledControl>
          </div>
        </AdminForm>
      </Card>
      <Card className="space-y-3">
        <h2 className="text-lg font-bold text-primary">Historial de M</h2>
        <DataTable<(typeof rows)[number]> caption="Versiones de M" columns={[
          { id: "version", heading: "Versión", render: (rule) => <span className="font-semibold text-primary">{rule.version}</span> },
          { id: "previous", heading: "M anterior", render: (rule) => rule.previousM ?? "Sin versión anterior" },
          { id: "max", heading: "Nuevo M", render: (rule) => <span className="font-bold text-brand-primary">{rule.m}</span> },
          { id: "actor", heading: "Responsable", render: () => "No disponible" },
          { id: "date", heading: "Vigencia (Santo Domingo)", render: (rule) => <time dateTime={rule.vigenciaUtc}>{dominicanDateTime(rule.vigenciaUtc)}</time> },
        ]} rowKey={(rule) => rule.id} state={{ status: "ready", rows, hasNext: Boolean(next) }}
          page={pagina} pageHref={(value) => searchHref("/admin/reglas", { pagina: value })} />
      </Card>
    </>;
  }} />;
}
