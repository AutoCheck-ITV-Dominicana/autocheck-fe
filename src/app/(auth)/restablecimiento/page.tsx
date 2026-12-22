import { PageHeader } from "@/components/ui/layout";
import { AlertBanner, LoadingSkeleton } from "@/components/ui/feedback";
import { cookies } from "next/headers";
import { Suspense } from "react";
import Link from "next/link";
import { ResetForm } from "@/features/identity/identity-form";
import { recoveryCookie, recoveryProof } from "@/features/identity/recovery-link";

export const metadata = { referrer: "no-referrer" as const };

async function Reset() {
  const proof = recoveryProof((await cookies()).get(recoveryCookie)?.value);
  return proof ? <ResetForm flow={proof.flow} /> : <AlertBanner variant="error">
    Abre el enlace del correo o solicita uno nuevo.
  </AlertBanner>;
}

export default function ResetPage() {
  return <>
    <PageHeader title="Restablecer contraseña" description="Crea una nueva contraseña segura para tu cuenta." />
    <Suspense fallback={<LoadingSkeleton label="Cargando recuperación…" />}><Reset /></Suspense>
    <div className="flex flex-wrap justify-center gap-4 border-t border-border-soft pt-3 text-sm">
      <Link href="/recuperacion" className="font-semibold hover:underline">Solicitar un nuevo enlace</Link>
      <Link href="/login" className="font-semibold hover:underline">Iniciar sesión</Link>
    </div>
  </>;
}
