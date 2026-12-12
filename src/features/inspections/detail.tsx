import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, CheckCircle2, ClipboardList, ShieldAlert } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { AlertBanner } from "@/components/ui/feedback";
import { Card, PageHeader } from "@/components/ui/layout";
import { requireRole } from "@/features/identity/guards";
import type { CatalogoItem, CatalogoTipo } from "@/shared/api/contract.generated";
import { portalError, portalRequest } from "./backend";
import { inspectionIdSchema } from "./defects";
import { InspectionCounts } from "./summary";
import { InspectionWorkspace } from "./workspace";

async function loadCatalog(tipo: CatalogoTipo) {
  const items: CatalogoItem[] = [];
  for (let pagina = 1; ; pagina++) {
    const result = await portalRequest("GET /api/catalogos/{tipo}", { params: { tipo }, query: { pagina, tamano: 20 } });
    if (!result?.ok) return { message: portalError(result) };
    items.push(...result.body.items);
    if (result.body.items.length < 20) return { items };
  }
}

export async function InspectionDetail({ params }: Pick<PageProps<"/inspector/inspecciones/[id]">, "params">) {
  const { id } = await params;
  if (!inspectionIdSchema.safeParse(id).success) notFound();
  if (!await requireRole("Inspector")) return <AlertBanner variant="error">No se pudo validar la sesión.</AlertBanner>;
  const result = await portalRequest("GET /api/inspecciones/{id}", { params: { id } });
  if (!result?.ok) return <AlertBanner variant="error">{portalError(result)}</AlertBanner>;
  const inspection = result.body;
  const vehicleResult = await portalRequest("GET /api/vehiculos/{id}", { params: { id: inspection.vehiculoId } });
  const header = <>
    <Link className="inline-flex min-h-11 items-center gap-1.5 text-sm font-semibold hover:underline" href="/inspector">
      <ArrowLeft className="size-4" aria-hidden /> Volver a inspecciones
    </Link>
    <PageHeader title="Detalle de inspección" description={"Reglas " + inspection.versionReglas}
      actions={inspection.resultado ? <Badge status={inspection.resultado} /> : <Badge status="RETENIDO" />} />
  </>;
  if (inspection.estado === "CERRADA") return <>{header}
    <Card className="space-y-5">
      <div className="rounded-panel border border-border-soft bg-surface-soft/50 p-6 text-center">
        <span className={inspection.resultado === "Aprobado"
          ? "mx-auto grid size-14 place-items-center rounded-full bg-status-approved-bg text-status-approved"
          : "mx-auto grid size-14 place-items-center rounded-full bg-status-rejected-bg text-status-rejected"}>
          {inspection.resultado === "Aprobado" ? <CheckCircle2 aria-hidden className="size-7" /> : <ShieldAlert aria-hidden className="size-7" />}
        </span>
        <h2 className="mt-3 text-2xl font-bold text-primary">{inspection.resultado}</h2>
        <p className="mt-1 text-sm text-muted">Reglas {inspection.versionReglas}</p>
      </div>
      <InspectionCounts {...inspection} />
      <div className="rounded-control border border-border-soft bg-surface-soft/40 p-4">
        <p className="flex items-center gap-2 font-semibold text-primary"><ClipboardList className="size-4 text-brand-primary" aria-hidden /> Defectos registrados</p>
        {inspection.defectos?.length ? <ul className="mt-3 space-y-2">{inspection.defectos.map((defect, index) =>
          <li key={index} className="rounded-control border border-border-soft bg-surface-elevated p-3 text-sm">
            {defect.descripcion} · {defect.severidad} · {defect.cantidad}
          </li>,
        )}</ul> : <p className="mt-2 text-sm text-muted">Sin defectos registrados.</p>}
      </div>
    </Card>
  </>;
  const [categories, subcategories] = await Promise.all([
    loadCatalog("defectos-categorias-v1"), loadCatalog("defectos-subcategorias-v1"),
  ]);
  if ("message" in categories || "message" in subcategories) return <>{header}
    <AlertBanner variant="error">No se pudo cargar el catálogo de defectos. Actualiza la página e inténtalo de nuevo.</AlertBanner>
  </>;
  return <>{header}
    <InspectionWorkspace initial={inspection} categories={categories.items} subcategories={subcategories.items}
      vehicle={vehicleResult?.ok ? vehicleResult.body : null} vehicleUnavailable={!vehicleResult?.ok} />
  </>;
}
