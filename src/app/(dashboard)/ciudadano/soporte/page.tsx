import { BookOpen, Bot, CalendarDays, FileBadge2, HelpCircle, Info } from "lucide-react";
import { Card, PageHeader } from "@/components/ui/layout";
import { AssistanceLauncher } from "@/features/assistance/widget-slot";

export default function Page() {
  return <>
    <PageHeader title="Centro de soporte" description="Consulta cómo usar AutoCheck o cómo funciona la inspección técnica." />
    <Card className="max-w-3xl space-y-4 border-t-4 border-t-brand-primary">
      <h2 className="flex items-center gap-2.5 text-lg font-bold text-primary">
        <span className="grid size-9 shrink-0 place-items-center rounded-full bg-brand-primary text-on-brand">
          <Bot aria-hidden className="size-5" />
        </span>
        Asistente de AutoCheck
      </h2>
      <p className="text-sm text-muted">Pregunta por los pasos de una cita, los resultados de inspección o cómo descargar un certificado.</p>
      <AssistanceLauncher />
    </Card>
    <div className="grid max-w-3xl items-start gap-5 md:grid-cols-2">
      <Card className="space-y-3">
        <h3 className="flex items-center gap-2 text-base font-bold text-primary">
          <BookOpen className="size-4 text-brand-primary" aria-hidden /> Temas frecuentes
        </h3>
        <ul className="space-y-2 text-xs text-muted">
          <li className="rounded-control border border-border-soft bg-surface-soft/50 p-2.5">
            <strong className="block text-primary">Agendar o cancelar una cita</strong>
            Bloques de 30 minutos y retención de 5 minutos en pasarela sandbox.
          </li>
          <li className="rounded-control border border-border-soft bg-surface-soft/50 p-2.5">
            <strong className="block text-primary">Certificados y verificación QR</strong>
            Emisión tras inspección aprobada y consulta pública por enlace.
          </li>
        </ul>
      </Card>
      <Card className="space-y-3">
        <h3 className="flex items-center gap-2 text-base font-bold text-primary">
          <Info className="size-4 text-brand-primary" aria-hidden /> Recursos de ayuda
        </h3>
        <div className="grid grid-cols-2 gap-2.5 text-xs font-semibold text-primary">
          <div className="flex flex-col items-center gap-1.5 rounded-control border border-border-soft bg-surface-soft/40 p-3 text-center">
            <CalendarDays className="size-5 text-brand-primary" aria-hidden /> Citas
          </div>
          <div className="flex flex-col items-center gap-1.5 rounded-control border border-border-soft bg-surface-soft/40 p-3 text-center">
            <FileBadge2 className="size-5 text-brand-primary" aria-hidden /> Certificados
          </div>
        </div>
        <p className="flex items-center gap-1.5 text-xs text-muted">
          <HelpCircle className="size-3.5 shrink-0 text-brand-primary" aria-hidden />
          No envíes contraseñas, tokens ni datos personales en tus consultas.
        </p>
      </Card>
    </div>
  </>;
}
