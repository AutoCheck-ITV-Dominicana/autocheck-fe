import { PageHeader } from "@/components/ui/layout";
import { Suspense } from "react";
import { LoginForm } from "@/features/identity/identity-form";

async function Login({ searchParams }: PageProps<"/login">) {
  return <LoginForm renew={(await searchParams).renovar === "1"} />;
}

export default function LoginPage(props: PageProps<"/login">) {
  return <>
    <PageHeader title="Iniciar sesión" description="Ingresa tus credenciales para acceder a tu portal." />
    <Suspense><Login {...props} /></Suspense>
  </>;
}
