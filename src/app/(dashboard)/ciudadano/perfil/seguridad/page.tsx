import Link from "next/link";
import { ArrowLeft, CheckCircle2, KeyRound, ShieldCheck } from "lucide-react";
import { ActionLink } from "@/components/ui/controls";
import { AlertBanner } from "@/components/ui/feedback";
import { Breadcrumb, Card, PageHeader } from "@/components/ui/layout";
import { requireRole } from "@/features/identity/guards";

export default async function SecurityPage() {
  if (!await requireRole("Ciudadano")) return <AlertBanner variant="error">No se pudo validar la sesión.</AlertBanner>;
  return <>
    <Breadcrumb items={[
      { href: "/ciudadano/perfil", label: "Mi perfil" },
      { href: "/ciudadano/perfil/seguridad", label: "Seguridad" },
    ]} />
    <PageHeader title="Cambiar contraseña" description="Asegura tu cuenta utilizando una contraseña larga y única." />
    <Card className="max-w-2xl space-y-5">
      <div className="flex items-center gap-3 border-b border-border-soft pb-4">
        <span className="grid size-12 place-items-center rounded-control bg-surface-soft text-brand-primary">
          <KeyRound aria-hidden className="size-6" />
        </span>
        <div>
          <h2 className="text-lg font-semibold text-primary">Actualización de credenciales</h2>
          <p className="text-sm text-muted">El restablecimiento de contraseña se realiza mediante enlace seguro enviado a tu correo.</p>
        </div>
      </div>

      <div className="rounded-control border border-border-soft bg-surface-soft/50 p-4 space-y-2.5 text-sm">
        <p className="flex items-center gap-2 font-semibold text-primary">
          <ShieldCheck aria-hidden className="size-4 text-brand-primary" /> Requisitos de contraseña
        </p>
        <ul className="space-y-1.5 text-xs text-muted">
          <li className="flex items-center gap-2"><CheckCircle2 className="size-3.5 text-brand-primary" aria-hidden /> Mínimo 8 caracteres (hasta 256)</li>
          <li className="flex items-center gap-2"><CheckCircle2 className="size-3.5 text-brand-primary" aria-hidden /> Al menos una letra Unicode</li>
          <li className="flex items-center gap-2"><CheckCircle2 className="size-3.5 text-brand-primary" aria-hidden /> Al menos un número Unicode</li>
        </ul>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border-soft pt-4">
        <Link href="/ciudadano/perfil" className="inline-flex items-center gap-1.5 text-sm font-semibold hover:underline">
          <ArrowLeft className="size-4" aria-hidden /> Volver al perfil
        </Link>
        <ActionLink href="/recuperacion">Solicitar enlace de cambio</ActionLink>
      </div>
    </Card>
  </>;
}
