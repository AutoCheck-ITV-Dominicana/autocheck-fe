import { ShieldAlert } from "lucide-react";
import { ActionLink } from "@/components/ui/controls";
import { AppShell, Card, PageHeader } from "@/components/ui/layout";

export default function NotFound() {
  return <div className="blueprint-dots min-h-screen bg-surface">
    <AppShell>
      <Card className="mx-auto max-w-md space-y-5 p-6 text-center sm:p-8">
        <span className="mx-auto grid size-14 place-items-center rounded-control bg-status-rejected-bg text-status-rejected">
          <ShieldAlert aria-hidden className="size-7" />
        </span>
        <PageHeader title="Página no disponible" description="El recurso no existe o tu cuenta no tiene acceso para visualizar esta sección." />
        <div className="flex flex-col gap-2.5">
          <ActionLink href="/" className="w-full">Ir al inicio</ActionLink>
          <ActionLink secondary href="/login" className="w-full">Acceder al portal</ActionLink>
        </div>
        <p className="border-t border-border-soft pt-4 text-xs text-subtle">
          Código: 403 / 404 · Si necesitas permisos adicionales, contacta al administrador.
        </p>
      </Card>
    </AppShell>
  </div>;
}
