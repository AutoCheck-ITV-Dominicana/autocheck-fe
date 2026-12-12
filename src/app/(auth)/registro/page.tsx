import { PageHeader } from "@/components/ui/layout";
import Link from "next/link";
import { RegistrationForm } from "@/features/identity/identity-form";

export default function RegistrationPage() {
  return <>
    <PageHeader title="Registro" description="Completa tus datos para crear una cuenta ciudadana." />
    <RegistrationForm />
    <p className="text-center text-sm text-muted">
      ¿Ya tienes cuenta? <Link href="/login" className="font-semibold hover:underline">Iniciar sesión</Link>
    </p>
  </>;
}
