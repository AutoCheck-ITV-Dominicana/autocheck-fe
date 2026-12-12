import { ShieldCheck, ShieldX } from "lucide-react";
import { Badge } from "./badge";
import { AcademicDisclaimerBanner, Card } from "./layout";
import { dominicanDateTime } from "@/shared/dates/dominican";

export type VerificationView =
  | { state: "missing" | "integrity" | "unavailable" }
  | { state: "verified"; certificadoId: string; emisionUtc: string; centro: string; resultado: "Aprobado" };

export function QrVerificationCard({ verification }: { verification: VerificationView }) {
  const verified = verification.state === "verified";
  return <Card className="max-w-2xl space-y-5">
    <AcademicDisclaimerBanner />
    <div className="flex items-center gap-3 border-b border-border-soft pb-4">
      <span className={verified
        ? "grid size-12 shrink-0 place-items-center rounded-full bg-status-approved-bg text-status-approved"
        : "grid size-12 shrink-0 place-items-center rounded-full bg-status-rejected-bg text-status-rejected"}>
        {verified ? <ShieldCheck aria-hidden className="size-6" /> : <ShieldX aria-hidden className="size-6" />}
      </span>
      <div className="min-w-0 flex-1">
        <p className="text-xs font-semibold tracking-wider text-muted uppercase">Validación de autenticidad</p>
        <p className="text-base font-bold text-primary">
          {verified ? "Certificado verificado" : "Resultado de verificación"}
        </p>
      </div>
      {verified && <Badge status={verification.resultado} />}
    </div>
    {verified ? <dl className="grid gap-4 wrap-break-word sm:grid-cols-2">
      <div className="rounded-control border border-border-soft bg-surface-soft/40 p-3.5">
        <dt className="text-xs font-semibold tracking-wider text-muted uppercase">Certificado</dt>
        <dd className="mt-1 font-mono text-xs font-semibold text-primary">{verification.certificadoId}</dd>
      </div>
      <div className="rounded-control border border-border-soft bg-surface-soft/40 p-3.5">
        <dt className="text-xs font-semibold tracking-wider text-muted uppercase">Emisión</dt>
        <dd className="mt-1 text-sm font-semibold text-primary"><time dateTime={verification.emisionUtc}>{dominicanDateTime(verification.emisionUtc)} (Santo Domingo)</time></dd>
      </div>
      <div className="rounded-control border border-border-soft bg-surface-soft/40 p-3.5">
        <dt className="text-xs font-semibold tracking-wider text-muted uppercase">Centro</dt>
        <dd className="mt-1 text-sm font-semibold text-primary">{verification.centro}</dd>
      </div>
      <div className="rounded-control border border-border-soft bg-surface-soft/40 p-3.5">
        <dt className="text-xs font-semibold tracking-wider text-muted uppercase">Resultado</dt>
        <dd className="mt-1 text-sm font-bold text-status-approved">{verification.resultado}</dd>
      </div>
    </dl> : <p role="status" className="rounded-control border border-status-rejected/25 bg-status-rejected-bg/60 p-4 text-sm font-semibold text-status-rejected">{verification.state === "missing" ? "Certificado no encontrado"
      : verification.state === "integrity" ? "Integridad no válida" : "No se pudo verificar el certificado."}</p>}
  </Card>;
}
