import { PortalPage } from "@/components/ui/layout";
import { VehicleEditor } from "@/features/vehicles/pages";

export default function Page(props: PageProps<"/ciudadano/vehiculos/nuevo">) {
  return <PortalPage><Content {...props} /></PortalPage>;
}

async function Content({ searchParams }: PageProps<"/ciudadano/vehiculos/nuevo">) {
  const query = await searchParams;
  return <VehicleEditor booking={query.reserva === "1"} requestId={query.solicitud} />;
}
