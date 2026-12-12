import { Clock3 } from "lucide-react";
import { ActionLink } from "@/components/ui/controls";
import { PageHeader } from "@/components/ui/layout";

export default function Page() {
  return <div className="space-y-5 border-t-4 border-t-brand-primary pt-5 text-center">
    <span className="mx-auto grid size-14 place-items-center rounded-full bg-surface-soft text-brand-primary">
      <Clock3 aria-hidden className="size-7" />
    </span>
    <PageHeader title="Sesión expirada" description="Por seguridad, tu sesión se cerró automáticamente tras superar el tiempo de inactividad." />
    <div className="flex flex-col gap-2.5">
      <ActionLink href="/login" className="w-full">Volver a iniciar sesión</ActionLink>
      <ActionLink secondary href="/" className="w-full">Ir al inicio</ActionLink>
    </div>
  </div>;
}
