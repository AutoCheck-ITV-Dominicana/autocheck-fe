import Link from "next/link";
import { KeyRound } from "lucide-react";
import { PageHeader } from "@/components/ui/layout";
import { RecoveryForm } from "@/features/identity/identity-form";

export default function RecoveryPage() {
  return <>
    <div className="flex items-center gap-3">
      <span className="grid size-11 shrink-0 place-items-center rounded-control bg-surface-soft text-brand-primary">
        <KeyRound aria-hidden className="size-5" />
      </span>
      <PageHeader title="Recuperar contraseña" description="Ingresa tu correo y te enviaremos instrucciones de recuperación." />
    </div>
    <RecoveryForm />
    <p className="border-t border-border-soft pt-3 text-center text-sm">
      <Link href="/login" className="font-semibold hover:underline">Volver al inicio de sesión</Link>
    </p>
  </>;
}
