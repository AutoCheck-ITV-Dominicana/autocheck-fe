"use client";

import { useId, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Button, Input } from "@/components/ui/controls";
import { Modal } from "@/components/ui/dialog";
import { FieldFrame, FormField } from "@/components/ui/form-field";
import { AlertBanner } from "@/components/ui/feedback";
import { unconfirmedChange, type Feedback } from "@/features/citizen/forms";
import type { CatalogoItem, SolicitudCatalogoInput } from "@/shared/api/contract.generated";
import { CatalogSearch, keepOption, useCatalogPage } from "./catalog-picker";
import { RequestCatalogOption } from "./catalog-request";
import { vehicleForm, type VehicleValues } from "./validation";
import { WheelPicker } from "./wheel-picker";
import { YearWheelPicker } from "./year-wheel-picker";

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
  const brandId = useId();
  const [brand, setBrand] = useState(models.find((model) => model.id === values.modeloId)?.padreId ?? "");
  const [pickedBrand, setPickedBrand] = useState(brands.find((item) => item.id === brand));
  const [pickedModel, setPickedModel] = useState(models.find((item) => item.id === values.modeloId));
  const searchable = Boolean(requestOption);
  const hydrated = useSyncExternalStore(subscribeToHydration, clientReady, serverReady);
  const brandPage = useCatalogPage("marcas", "", brands, searchable);
  const modelPage = useCatalogPage("modelos", brand, models, searchable);
  const [feedback, setFeedback] = useState<Feedback>();
  const [actionError, setActionError] = useState(false);
  const { control, handleSubmit, setValue, setError, formState } = useForm({ defaultValues: values, resolver: zodResolver(vehicleForm) });

  const brandOptions = useMemo(
    () => [{ value: "", label: "Selecciona una marca" }, ...keepOption(brandPage.items, pickedBrand).map((item) => ({ value: item.id, label: item.nombre }))],
    [brandPage.items, pickedBrand],
  );
  const colorOptions = useMemo(
    () => [{ value: "", label: "Selecciona un color" }, ...colors.map((item) => ({ value: item.id, label: item.nombre }))],
    [colors],
  );
  const modelOptions = useMemo(
    () => brand
      ? [{ value: "", label: "Selecciona un modelo" }, ...keepOption(modelPage.items.filter((item) => item.padreId === brand), pickedModel).map((item) => ({ value: item.id, label: item.nombre }))]
      : [],
    [brand, modelPage.items, pickedModel],
  );

  const disabled = formState.isSubmitting || (searchable && !hydrated);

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
    <fieldset disabled={disabled} className="space-y-3">
      <FormField name="matricula" label="Matrícula" control={control}>{(field) => <Input {...field} />}</FormField>
      <FormField name="vin" label="VIN" control={control}>{(field) => <Input {...field} />}</FormField>
      <FormField name="anio" label="Año" control={control}>{(field) =>
        <YearWheelPicker
          id={field.id}
          name={field.name}
          value={field.value}
          disabled={disabled}
          onChange={field.onChange}
          onBlur={field.onBlur}
          aria-invalid={field["aria-invalid"]}
          aria-describedby={field["aria-describedby"]}
        />
      }</FormField>
      {searchable && <CatalogSearch label="Buscar marca" state={brandPage} />}
      <FieldFrame id={brandId} label="Marca">{(accessibility) =>
        <WheelPicker
          id={accessibility.id}
          ariaLabel="Marca"
          upLabel="Marca anterior"
          downLabel="Siguiente marca"
          options={brandOptions}
          value={brand}
          disabled={disabled}
          aria-invalid={accessibility["aria-invalid"]}
          aria-describedby={accessibility["aria-describedby"]}
          onChange={(nextBrand) => {
            if (nextBrand === brand) return;
            setBrand(nextBrand);
            setPickedBrand(keepOption(brandPage.items, pickedBrand).find((item) => item.id === nextBrand));
            setPickedModel(undefined);
            modelPage.search("");
            setValue("modeloId", "", { shouldValidate: formState.isSubmitted });
          }}
        />
      }</FieldFrame>
      {searchable && brand && <CatalogSearch label="Buscar modelo" state={modelPage} />}
      <FormField name="modeloId" label="Modelo" control={control}>{(field) =>
        <WheelPicker
          id={field.id}
          name={field.name}
          ariaLabel="Modelo"
          upLabel="Modelo anterior"
          downLabel="Siguiente modelo"
          options={modelOptions}
          value={field.value}
          disabled={!brand || disabled}
          emptyLabel="Primero selecciona una marca"
          onChange={(nextModel) => {
            field.onChange(nextModel);
            setPickedModel(keepOption(modelPage.items, pickedModel).find((item) => item.id === nextModel));
          }}
          onBlur={field.onBlur}
          aria-invalid={field["aria-invalid"]}
          aria-describedby={field["aria-describedby"]}
        />
      }</FormField>
      <FormField name="colorId" label="Color" control={control}>{(field) =>
        <WheelPicker
          id={field.id}
          name={field.name}
          ariaLabel="Color"
          upLabel="Color anterior"
          downLabel="Siguiente color"
          options={colorOptions}
          value={field.value}
          disabled={disabled}
          onChange={field.onChange}
          onBlur={field.onBlur}
          aria-invalid={field["aria-invalid"]}
          aria-describedby={field["aria-describedby"]}
        />
      }</FormField>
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
      <div className="space-y-3">
        <p>El vehículo dejará de aparecer en tus vehículos activos.</p>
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
      </div>
    </Modal>
  </>;
}
