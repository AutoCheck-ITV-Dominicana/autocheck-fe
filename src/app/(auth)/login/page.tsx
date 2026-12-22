import { AlertBanner } from "@/components/ui/feedback";
import { PageHeader } from "@/components/ui/layout";
import { Suspense } from "react";
import { LoginForm } from "@/features/identity/identity-form";

async function Login({ searchParams }: PageProps<"/login">) {
  const { renovar, contrasena } = await searchParams;
  return <>
    {contrasena === "cambiada" && <AlertBanner variant="notice">Contraseña actualizada. Inicia sesión de nuevo.</AlertBanner>}
    <LoginForm renew={renovar === "1"} />
  </>;
}

export default function LoginPage(props: PageProps<"/login">) {
  return <>
    <PageHeader title="Iniciar sesión" description="Ingresa tus credenciales para acceder a tu portal." />
    <Suspense><Login {...props} /></Suspense>
  </>;
}
