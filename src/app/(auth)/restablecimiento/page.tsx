import { PageHeader } from "@/components/ui/layout";
import { Suspense } from "react";
import Link from "next/link";
import { ResetForm } from "@/features/identity/identity-form";

export const metadata = { referrer: "no-referrer" as const };

async function Reset({ searchParams }: PageProps<"/restablecimiento">) {
  const { token, TokenHash } = await searchParams;
  const value = token ?? TokenHash;
  return <ResetForm token={typeof value === "string" ? value : ""} />;
}

export default function ResetPage(props: PageProps<"/restablecimiento">) {
  return <>
    <PageHeader title="Restablecer contraseña" description="Crea una nueva contraseña segura para tu cuenta." />
    <Suspense><Reset {...props} /></Suspense>
    <p className="border-t border-border-soft pt-3 text-center text-sm">
      <Link href="/login" className="font-semibold hover:underline">Iniciar sesión</Link>
    </p>
  </>;
}
