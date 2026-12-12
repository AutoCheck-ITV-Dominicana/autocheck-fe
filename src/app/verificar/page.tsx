import { Suspense } from "react";
import { QrCode } from "lucide-react";
import { redirect } from "next/navigation";
import { Button, Input } from "@/components/ui/controls";
import { AlertBanner } from "@/components/ui/feedback";
import { AppShell, Card, PageHeader } from "@/components/ui/layout";
import { certificateLink } from "@/features/certificates/public-verification-input";

async function Lookup({ searchParams }: PageProps<"/verificar">) {
  const { enlace } = await searchParams;
  if (typeof enlace !== "string") return null;
  const url = certificateLink(enlace);
  if (url) redirect(url);
  return <AlertBanner variant="error">El enlace no contiene un certificado y un hash válidos.</AlertBanner>;
}

export default function Page(props: PageProps<"/verificar">) {
  return <div className="blueprint-dots min-h-screen bg-surface">
    <AppShell>
      <div className="mx-auto max-w-2xl space-y-5">
        <PageHeader title="Verificar certificado" description="Escanea el QR del PDF o pega el enlace de verificación." />
        <Card className="space-y-5">
          <div className="flex items-center gap-3 border-b border-border-soft pb-4">
            <span className="grid size-11 place-items-center rounded-control bg-surface-soft text-brand-primary">
              <QrCode aria-hidden className="size-5" />
            </span>
            <div>
              <h2 className="text-base font-semibold text-primary">Consulta pública sin sesión</h2>
              <p className="text-xs text-muted">Verifica autenticidad e integridad SHA-256 sin exponer datos personales.</p>
            </div>
          </div>
          <form action="/verificar" className="space-y-4">
            <label className="grid gap-1.5 text-sm font-medium">
              <span className="text-xs font-semibold tracking-wide text-muted">Enlace de verificación</span>
              <Input name="enlace" maxLength={2048} required placeholder="https://…/verificar/<id>?hash=…" />
            </label>
            <Button type="submit" size="touch">Verificar certificado</Button>
          </form>
        </Card>
        <Suspense><Lookup {...props} /></Suspense>
      </div>
    </AppShell>
  </div>;
}
