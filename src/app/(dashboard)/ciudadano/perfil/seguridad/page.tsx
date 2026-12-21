import Link from "next/link";
import { ArrowLeft, KeyRound } from "lucide-react";
import { ChangePasswordForm, RequestPasswordChangeForm } from "@/features/identity/identity-form";
import { AlertBanner } from "@/components/ui/feedback";
import { Breadcrumb, Card, PageHeader } from "@/components/ui/layout";
import { directPasswordChangeEnabled } from "@/features/identity/session-server";
import { requireRole } from "@/features/identity/guards";

export default async function SecurityPage() {
  if (!await requireRole("Ciudadano")) return <AlertBanner variant="error">No se pudo validar la sesión.</AlertBanner>;
  const directChange = directPasswordChangeEnabled();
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
          <p className="text-sm text-muted">{directChange
            ? "Después de guardar, vuelve a iniciar sesión con tu contraseña nueva."
            : "Te enviaremos un enlace seguro al correo de tu cuenta."}</p>
        </div>
      </div>

      {directChange ? <>
        <ChangePasswordForm />
        <details className="rounded-control border border-border-soft p-3">
          <summary className="cursor-pointer text-sm font-semibold">Cambiar por correo</summary>
          <div className="pt-3"><RequestPasswordChangeForm /></div>
        </details>
      </> : <RequestPasswordChangeForm />}

      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border-soft pt-4">
        <Link href="/ciudadano/perfil" className="inline-flex items-center gap-1.5 text-sm font-semibold hover:underline">
          <ArrowLeft className="size-4" aria-hidden /> Volver al perfil
        </Link>
      </div>
    </Card>
  </>;
}
