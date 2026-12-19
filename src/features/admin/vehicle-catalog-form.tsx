"use client";

import { useState } from "react";
import { Input, LabeledControl, Select } from "@/components/ui/controls";
import type { CatalogoEntradaInput, CatalogoItem } from "@/shared/api/contract.generated";
import { CatalogSearch, keepOption, useCatalogPage } from "@/features/vehicles/catalog-picker";
import { AdminForm, type AdminFormAction } from "./forms";

const labels = { marcas: "Nombre de la marca", modelos: "Nombre del modelo", colores: "Nombre del color" };

export function VehicleCatalogForm({ brands, action }: { brands: CatalogoItem[]; action: AdminFormAction }) {
  const [type, setType] = useState<CatalogoEntradaInput["tipo"]>("marcas");
  const [brand, setBrand] = useState<CatalogoItem>();
  const page = useCatalogPage("marcas", "", brands, type === "modelos");
  const visible = keepOption(page.items, brand);

  return <AdminForm action={action} label="Registrar opción">
    <LabeledControl label="Tipo de opción">
      <Select name="tipo" value={type} onChange={(event) => setType(event.target.value as CatalogoEntradaInput["tipo"])}>
        <option value="marcas">Marca</option>
        <option value="modelos">Modelo</option>
        <option value="colores">Color</option>
      </Select>
    </LabeledControl>
    {type === "modelos" && <>
      <CatalogSearch label="Buscar marca" state={page} />
      <LabeledControl label="Marca del modelo">
        <Select name="marcaId" required value={brand?.id ?? ""}
          onChange={(event) => setBrand(visible.find((item) => item.id === event.target.value))}>
          <option value="">Selecciona una marca</option>
          {visible.map((item) => <option key={item.id} value={item.id}>{item.nombre}</option>)}
        </Select>
      </LabeledControl>
    </>}
    <LabeledControl label={labels[type]}>
      <Input key={type} name="nombre" required maxLength={80} />
    </LabeledControl>
  </AdminForm>;
}
