"use client";

import { useRef, useState, useSyncExternalStore } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Button, Input, LabeledControl, Select } from "@/components/ui/controls";
import { Modal } from "@/components/ui/dialog";
import { FormField } from "@/components/ui/form-field";
import { AlertBanner } from "@/components/ui/feedback";
import { unconfirmedChange, type Feedback } from "@/features/citizen/forms";
import type { CatalogoItem, SolicitudCatalogoInput } from "@/shared/api/contract.generated";
import { CatalogSearch, keepOption, useCatalogPage } from "./catalog-picker";
import { RequestCatalogOption } from "./catalog-request";
import { vehicleForm, type VehicleValues } from "./validation";

const subscribeToHydration = () => () => {};
const clientReady = () => true;
const serverReady = () => false;

export function VehicleForm({ values, brands, models, colors, save, requestOption }: {
  values: VehicleValues;
  brands: CatalogoItem[];
  models: CatalogoItem[];
  colors: CatalogoItem[];
  requestOption?(input: SolicitudCatalogoInput): Promise<Feedback>;
  save(input: VehicleValues): Promise<Feedback>;
}) {
  const [brand, setBrand] = useState(models.find((model) => model.id === values.modeloId)?.padreId ?? "");
  const [pickedBrand, setPickedBrand] = useState(brands.find((item) => item.id === brand));
  const [pickedModel, setPickedModel] = useState(models.find((item) => item.id === values.modeloId));
  const searchable = Boolean(requestOption);
  const hydrated = useSyncExternalStore(subscribeToHydration, clientReady, serverReady);
  const brandPage = useCatalogPage("marcas", "", brands, searchable);
  const modelPage = useCatalogPage("modelos", brand, models, searchable);
  const visibleModels = keepOption(modelPage.items.filter((item) => item.padreId === brand), pickedModel);
  const [feedback, setFeedback] = useState<Feedback>();
  const [actionError, setActionError] = useState(false);
  const { control, handleSubmit, setValue, setError, formState } = useForm({ defaultValues: values, resolver: zodResolver(vehicleForm) });

  return <form noValidate className="space-y-3" onSubmit={handleSubmit(async (data) => {
    setActionError(false);
    setFeedback(undefined);
    try {
      const next = await save(data);
      for (const field of Object.keys(values) as (keyof VehicleValues)[]) {
        if (next.fields?.[field]) setError(field, { message: next.fields[field] });
      }
      setFeedback(next);
    } catch {
      setActionError(true);
    }
  })}>
    <fieldset disabled={formState.isSubmitting || (searchable && !hydrated)} className="space-y-3">
      <FormField name="matricula" label="Matrícula" control={control}>{(field) => <Input {...field} />}</FormField>
      <FormField name="vin" label="VIN" control={control}>{(field) => <Input {...field} />}</FormField>
      <FormField name="anio" label="Año" control={control}>{(field) => <Input {...field} inputMode="numeric" />}</FormField>
      {searchable && <CatalogSearch label="Buscar marca" state={brandPage} />}
      <LabeledControl label="Marca"><Select value={brand} onChange={(event) => {
        setBrand(event.target.value);
        setPickedBrand(brandPage.items.find((item) => item.id === event.target.value));
        setPickedModel(undefined);
        modelPage.search("");
        setValue("modeloId", "", { shouldValidate: formState.isSubmitted });
      }}><option value="">Selecciona una marca</option>
        {keepOption(brandPage.items, pickedBrand).map((item) => <option key={item.id} value={item.id}>{item.nombre}</option>)}
      </Select></LabeledControl>
      {searchable && brand && <CatalogSearch label="Buscar modelo" state={modelPage} />}
      <FormField name="modeloId" label="Modelo" control={control}>{(field) =>
        <Select {...field} disabled={!brand} onChange={(event) => {
          field.onChange(event);
          setPickedModel(visibleModels.find((item) => item.id === event.target.value));
        }}><option value="">Selecciona un modelo</option>
          {visibleModels.map((item) => <option key={item.id} value={item.id}>{item.nombre}</option>)}
        </Select>}</FormField>
      <FormField name="colorId" label="Color" control={control}>{(field) =>
        <Select {...field}><option value="">Selecciona un color</option>
          {colors.map((item) => <option key={item.id} value={item.id}>{item.nombre}</option>)}
        </Select>}</FormField>
      {requestOption && <RequestCatalogOption brandId={brand} send={requestOption} />}
      <Button type="submit">{formState.isSubmitting ? "Guardando…" : "Guardar vehículo"}</Button>
    </fieldset>
    {feedback && <AlertBanner variant={feedback.kind}>{feedback.message}</AlertBanner>}
    {actionError && <AlertBanner variant="error">{unconfirmedChange}</AlertBanner>}
  </form>;
}

export function ArchiveVehicle({ archive }: { archive(): Promise<Feedback> }) {
  const [open, setOpen] = useState(false);
  const [pending, setPending] = useState(false);
  const [feedback, setFeedback] = useState<Feedback>();
  const [actionError, setActionError] = useState(false);
  const running = useRef(false);

  return <><Button variant="danger" onClick={() => setOpen(true)}>Archivar vehículo</Button>
    <Modal open={open} onClose={() => { if (!running.current) setOpen(false); }} title="Archivar vehículo">
      <p className="mb-3">El vehículo dejará de aparecer en tus vehículos activos.</p>
      {feedback && <AlertBanner variant={feedback.kind}>{feedback.message}</AlertBanner>}
      {actionError && <AlertBanner variant="error">{unconfirmedChange}</AlertBanner>}
      <Button variant="danger" disabled={pending} onClick={async () => {
        if (running.current) return;
        running.current = true;
        setPending(true);
        setActionError(false);
        setFeedback(undefined);
        try {
          setFeedback(await archive());
        } catch {
          setActionError(true);
        } finally {
          running.current = false;
          setPending(false);
        }
      }}>Confirmar archivo</Button>
    </Modal>
  </>;
}

