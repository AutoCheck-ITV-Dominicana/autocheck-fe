import Link from "next/link";
import { ArrowLeft, FileBadge2, QrCode } from "lucide-react";
import { notFound } from "next/navigation";
import { Badge } from "@/components/ui/badge";
import { ActionLink } from "@/components/ui/controls";
import { AlertBanner } from "@/components/ui/feedback";
import { Card, PageHeader } from "@/components/ui/layout";
import { requireRole } from "@/features/identity/guards";
import { portalError, portalRequest } from "@/features/inspections/backend";
import { inspectionIdSchema } from "@/features/inspections/defects";
import { dominicanDateTime } from "@/shared/dates/dominican";
import { DownloadCertificate, PendingCertificate } from "./status-controls";

export async function CertificateDetail({ params }: Pick<PageProps<"/ciudadano/certificados/[id]">, "params">) {
  const { id } = await params;
  if (!inspectionIdSchema.safeParse(id).success) notFound();
  if (!await requireRole("Ciudadano")) return <AlertBanner variant="error">No se pudo validar la sesión.</AlertBanner>;
  const response = await portalRequest("GET /api/certificados/{id}", { params: { id } });
  if (!response?.ok) return <AlertBanner variant="error">{portalError(response)}</AlertBanner>;
  const certificate = response.body;
  return <>
    <Link className="inline-flex min-h-11 items-center gap-1.5 text-sm font-semibold hover:underline" href="/ciudadano/historial">
      <ArrowLeft className="size-4" aria-hidden /> Volver al historial
    </Link>
    <PageHeader title="Certificado de inspección" description="Documento digital verificable emitido por AutoCheck."
      actions={<Badge status={certificate.estado === "EMITIDO" ? "Emitido" : "Pendiente"} />} />
    <Card className="max-w-2xl space-y-5">
      <div className="flex items-center gap-3 border-b border-border-soft pb-4">
        <span className="grid size-12 place-items-center rounded-control bg-surface-soft text-brand-primary">
          <FileBadge2 className="size-6" aria-hidden />
        </span>
        <div>
          <p className="text-xs font-semibold tracking-wider text-muted uppercase">Certificado {certificate.id}</p>
          <p className="font-semibold text-primary">
            {certificate.estado === "PENDIENTE" ? "Emisión en proceso" : "Emitido el " + dominicanDateTime(certificate.emisionUtc)}
          </p>
        </div>
      </div>
      {certificate.estado === "PENDIENTE" ? <>
        <AlertBanner>Emisión en proceso. Puedes consultar el estado.</AlertBanner>
        <PendingCertificate />
      </> : <div className="flex flex-wrap items-center gap-3">
        <DownloadCertificate id={id} />
        <ActionLink secondary href={{
          pathname: "/verificar/" + id, query: { hash: certificate.hashManifiesto },
        }}><QrCode className="size-4" aria-hidden /> Abrir verificación pública</ActionLink>
      </div>}
    </Card>
  </>;
}
