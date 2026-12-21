import { Suspense } from "react";
import { ActionLink } from "@/components/ui/controls";
import { AlertBanner, LoadingSkeleton } from "@/components/ui/feedback";
import { PageHeader } from "@/components/ui/layout";
import { ResendConfirmationForm } from "@/features/identity/identity-form";

export const metadata = { title: "Verificar correo | AutoCheck", referrer: "no-referrer" as const };

async function Confirmation({ searchParams }: PageProps<"/verificar-correo">) {
  const { estado } = await searchParams;
  if (estado === "confirmado") return <>
    <PageHeader title="Correo verificado" description="Ya puedes acceder a tu cuenta de AutoCheck." />
    <ActionLink href="/login" className="w-full">Iniciar sesión</ActionLink>
  </>;

  return <>
    <PageHeader title="Verificar correo" description="Solicita un nuevo enlace para confirmar tu cuenta." />
    {estado === "invalido" && <AlertBanner variant="error">El enlace es inválido o venció.</AlertBanner>}
    {estado === "no-disponible" && <AlertBanner variant="error">No se pudo confirmar tu correo. Vuelve a abrir el enlace en unos minutos.</AlertBanner>}
    <ResendConfirmationForm />
    <ActionLink secondary href="/login" className="w-full">Iniciar sesión</ActionLink>
  </>;
}

export default function ConfirmationPage(props: PageProps<"/verificar-correo">) {
  return <Suspense fallback={<LoadingSkeleton label="Cargando confirmación…" />}><Confirmation {...props} /></Suspense>;
}
