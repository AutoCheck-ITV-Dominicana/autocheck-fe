import { Card, PortalPage } from "@/components/ui/layout";
import { sectionAccess } from "@/core/access";
import { AdminSection, sectionData } from "@/core/section-server";
import { createCatalogEntry } from "@/features/admin/vehicle-catalog-action";
import { VehicleCatalogForm } from "@/features/admin/vehicle-catalog-form";

export default function Page() {
  return <PortalPage>
    <AdminSection title="Catálogo vehicular" description="Registra las opciones que podrán seleccionar los ciudadanos."
      access={sectionAccess.vehicleCatalog} render={async ({ api }) => {
        const { items } = await sectionData(api, "GET /api/catalogos/{tipo}", {
          params: { tipo: "marcas" }, query: { pagina: 1, tamano: 20, orden: "frecuencia", direccion: "desc" },
        });
        return <Card className="max-w-xl">
          <VehicleCatalogForm brands={items} action={createCatalogEntry} />
        </Card>;
      }} />
  </PortalPage>;
}
