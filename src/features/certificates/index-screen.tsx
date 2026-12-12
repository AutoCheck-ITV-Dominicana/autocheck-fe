import Link from "next/link";
import { requireRole } from "@/features/identity/guards";
import { portalError, portalRequest } from "@/features/inspections/backend";
import { Badge } from "@/components/ui/badge";
import { AlertBanner } from "@/components/ui/feedback";
import { PageHeader } from "@/components/ui/layout";
import { Pager, RecordTable } from "@/components/ui/records";
import { dominicanDateTime } from "@/shared/dates/dominican";
import { pageIndex, pageSize, queryText } from "@/shared/forms/portal-input";

export async function CertificateIndex({ search }: { search: Record<string, string | string[] | undefined> }) {
  if (!await requireRole("Ciudadano")) return <AlertBanner variant="error">No se pudo validar la sesión.</AlertBanner>;
  const path = "/ciudadano/certificados";
  const page = pageIndex(search.pagina);
  const cursor = queryText(search.cursor, 1024);
  const result = await portalRequest("GET /api/certificados", { query: { cursor, pagina: cursor ? undefined : page, tamano: pageSize } });
  if (result?.ok) return <>
    <PageHeader title="Mis certificados" description="Consulta la emisión y descarga los certificados disponibles." />
    <RecordTable title="Certificados de inspección" columns={["Emisión", "Estado", "Acción"]} rows={result.body.items.map(item => ({
      id: item.id,
      cells: [
        dominicanDateTime(item.emisionUtc),
        <Badge key="est" status={item.estado === "EMITIDO" ? "Aprobado" : "RETENIDO"} />,
        <Link key="certificate" className="font-semibold hover:underline" href={path + "/" + item.id}>Ver certificado</Link>,
      ],
    }))} />
    <Pager path={path} page={page} cursor={result.body.siguienteCursor} />
  </>;
  if (result?.status !== 404 && result?.status !== 405) return <AlertBanner variant="error">{portalError(result)}</AlertBanner>;
  const inspections = await portalRequest("GET /api/inspecciones", { query: { estado: "CERRADA", pagina: page, tamano: pageSize } });
  if (!inspections?.ok) return <AlertBanner variant="error">{portalError(inspections)}</AlertBanner>;
  return <>
    <PageHeader title="Mis certificados" description="Abre una inspección aprobada para consultar o solicitar su certificado." />
    <RecordTable title="Inspecciones aprobadas en esta página" columns={["Cierre", "Resultado", "Acción"]} rows={
      inspections.body.items.filter(item => item.resultado === "Aprobado").map(item => ({
        id: item.id,
        cells: [
          item.cierreUtc ? dominicanDateTime(item.cierreUtc) : "No disponible",
          <Badge key="res" status="Aprobado" />,
          <Link key="certificate" className="font-semibold hover:underline" href={"/ciudadano/inspecciones/" + item.id}>Consultar certificado</Link>,
        ],
      }))} />
    <Pager path={path} page={page} more={inspections.body.items.length === pageSize} />
  </>;
}
