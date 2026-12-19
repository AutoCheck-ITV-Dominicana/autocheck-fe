"use client";

import { useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { CheckCircle2, ClipboardList, Plus, ShieldAlert, Trash2 } from "lucide-react";
import { useFieldArray, useForm, useWatch, type FieldPath } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Badge } from "@/components/ui/badge";
import { ActionLink, Button, Input, Select, Textarea } from "@/components/ui/controls";
import { Modal } from "@/components/ui/dialog";
import { AlertBanner } from "@/components/ui/feedback";
import { FormField } from "@/components/ui/form-field";
import { Card } from "@/components/ui/layout";
import type { CatalogoItem, Inspeccion } from "@/shared/api/contract.generated";
import { formErrorPath } from "@/shared/forms/problem-path";
import { closeInspection, saveDefects, type InspectionActionResult } from "./actions";
import { defectListSchema, severities, type DefectForm } from "./defects";
import { InspectionCounts } from "./summary";

function savedDefects(inspection: Inspeccion): DefectForm {
  return { defectos: (inspection.defectos ?? []).map((defect) => ({
    ...defect, categoria: defect.categoria ?? "", subcategoria: defect.subcategoria ?? "",
  })) };
}

export function InspectionEditor({ initial, categories, subcategories }: {
  initial: Inspeccion; categories: CatalogoItem[]; subcategories: CatalogoItem[];
}) {
  const [inspection, setInspection] = useState(initial);
  const [feedback, setFeedback] = useState<{ message: string; error: boolean }>();
  const [conflict, setConflict] = useState(false);
  const [confirm, setConfirm] = useState(false);
  const [pending, startTransition] = useTransition();
  const inFlight = useRef(false);
  const router = useRouter();
  const form = useForm<DefectForm>({ resolver: zodResolver(defectListSchema), defaultValues: savedDefects(initial) });
  const { fields, append, remove } = useFieldArray({ control: form.control, name: "defectos" });
  const values = useWatch({ control: form.control, name: "defectos" });
  const dirty = form.formState.isDirty;
  const savedValid = inspection.defectos != null && defectListSchema.safeParse(savedDefects(inspection)).success;

  function mutate(action: () => Promise<InspectionActionResult>, message: string) {
    if (inFlight.current) return;
    inFlight.current = true;
    startTransition(async () => {
      try {
        apply(await action(), message);
      } finally {
        setConfirm(false);
        inFlight.current = false;
      }
    });
  }

  function apply(result: InspectionActionResult, message: string) {
    if ("inspection" in result) {
      setInspection(result.inspection);
      form.reset(savedDefects(result.inspection));
      setFeedback({ message, error: false });
      return;
    }
    for (const [key, messages] of Object.entries(result.fields ?? {})) {
      const name = formErrorPath(key);
      if (/^defectos\.\d+\.(descripcion|cantidad|severidad|categoria|subcategoria)$/.test(name)) {
        form.setError(name as FieldPath<DefectForm>, { type: "server", message: messages[0] });
      }
    }
    setConflict(Boolean(result.conflict));
    setFeedback({ message: result.message, error: true });
  }

  return <div className="grid items-start gap-5 xl:grid-cols-3">
    <Card className="space-y-5 xl:col-span-2">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border-soft pb-4">
        <div>
          <h2 className="text-xl font-bold text-primary">{inspection.resultado ?? "Registro de defectos"}</h2>
          <p className="text-xs font-medium text-muted">Reglas de inspección {inspection.versionReglas}</p>
        </div>
        {inspection.resultado ? <Badge status={inspection.resultado} /> : <Badge status="En curso" />}
      </div>
      <InspectionCounts {...inspection} />
      {feedback && <AlertBanner variant={feedback.error ? "error" : "notice"}>{feedback.message}</AlertBanner>}
      {inspection.estado === "CERRADA" ? <section className="space-y-5" aria-labelledby="final-decision-title">
        <div className="rounded-panel border border-border-soft bg-surface-soft/50 p-6 text-center">
          <span className={inspection.resultado === "Aprobado"
            ? "mx-auto grid size-14 place-items-center rounded-full bg-status-approved-bg text-status-approved"
            : "mx-auto grid size-14 place-items-center rounded-full bg-status-rejected-bg text-status-rejected"}>
            {inspection.resultado === "Aprobado" ? <CheckCircle2 aria-hidden className="size-7" /> : <ShieldAlert aria-hidden className="size-7" />}
          </span>
          <h3 id="final-decision-title" className="mt-3 text-2xl font-bold text-primary">Decisión final: {inspection.resultado}</h3>
          <p className="mt-1 text-sm text-muted">La inspección está cerrada y el resultado es definitivo.</p>
        </div>
        <div className="rounded-control border border-border-soft bg-surface-soft/40 p-4">
          <p className="flex items-center gap-2 font-semibold text-primary"><ClipboardList className="size-4 text-brand-primary" aria-hidden /> Resumen de defectos</p>
          {inspection.defectos?.length ? <ul className="mt-3 space-y-2">{inspection.defectos.map((defect, index) =>
            <li key={index} className="rounded-control border border-border-soft bg-surface-elevated p-3 text-sm">
              {defect.descripcion} · {defect.severidad} · {defect.cantidad}
            </li>,
          )}</ul> : <p className="mt-2 text-sm text-muted">Sin defectos registrados.</p>}
        </div>
        <ActionLink href="/inspector">
          Finalizar y volver al tablero
        </ActionLink>
      </section> :
        <form className="space-y-4" method="post" noValidate onSubmit={(event) => {
          void form.handleSubmit((input) => {
            if (pending || conflict || confirm) return;
            mutate(() => saveDefects(inspection.id, inspection.version, input), "Registro guardado.");
          })(event);
        }}>
          <fieldset className="space-y-4" disabled={pending || conflict}>
            {fields.length === 0 && <p className="rounded-control border border-dashed border-border-soft bg-surface-soft/40 p-4 text-sm text-muted">{inspection.defectos === null
              ? "Agrega los defectos observados o guarda el registro vacío para declarar cero defectos."
              : "El registro no contiene defectos."}</p>}
            {fields.map((field, index) => {
              const category = categories.find((item) => item.nombre === values[index]?.categoria);
              const options = subcategories.filter((item) => item.padreId === category?.id);
              return <fieldset key={field.id} className="grid gap-4 rounded-panel border border-border-soft bg-surface-soft/30 p-4 sm:grid-cols-2">
                <legend className="rounded-full bg-surface-elevated px-2.5 py-0.5 text-xs font-bold text-primary shadow-xs">Defecto {index + 1}</legend>
                <FormField control={form.control} name={`defectos.${index}.categoria`} label="Categoría">{(input) =>
                  <Select {...input} onChange={(event) => {
                    input.onChange(event);
                    form.setValue(`defectos.${index}.subcategoria`, "", { shouldDirty: true });
                  }}>
                    <option value="">Selecciona una categoría</option>
                    {categories.map((item) => <option key={item.id} value={item.nombre}>{item.nombre}</option>)}
                  </Select>}
                </FormField>
                <FormField control={form.control} name={`defectos.${index}.subcategoria`} label="Subcategoría">{(input) =>
                  <Select {...input} disabled={!category}>
                    <option value="">Selecciona una subcategoría</option>
                    {options.map((item) => <option key={item.id} value={item.nombre}>{item.nombre}</option>)}
                  </Select>}
                </FormField>
                <FormField control={form.control} name={`defectos.${index}.severidad`} label="Severidad">{(input) =>
                  <Select {...input}>{severities.map((label) => <option key={label}>{label}</option>)}</Select>}
                </FormField>
                <FormField control={form.control} name={`defectos.${index}.cantidad`} label="Cantidad">{(input) =>
                  <Input {...input} type="number" min={1} max={100}
                    value={Number.isNaN(input.value) ? "" : input.value}
                    onChange={(event) => input.onChange(event.currentTarget.valueAsNumber)} />}
                </FormField>
                <div className="sm:col-span-2">
                  <FormField control={form.control} name={`defectos.${index}.descripcion`} label="Descripción">{(input) =>
                    <Textarea {...input} maxLength={300} />}
                  </FormField>
                </div>
                <Button size="touch" variant="secondary" onClick={() => remove(index)}>
                  <Trash2 className="size-4" aria-hidden /> Quitar defecto {index + 1}
                </Button>
              </fieldset>;
            })}
            <div className="flex flex-wrap gap-3 pt-2">
              <Button size="touch" variant="secondary" disabled={fields.length >= 100 || !categories.length}
                onClick={() => append({ categoria: "", subcategoria: "", descripcion: "", severidad: "Leve", cantidad: 1 })}>
                <Plus className="size-4" aria-hidden /> Agregar defecto
              </Button>
              <Button size="touch" type="submit">{pending ? "Procesando…" : "Guardar registro"}</Button>
              <Button size="touch" variant="secondary" disabled={dirty || !savedValid}
                onClick={() => setConfirm(true)}>Cerrar inspección</Button>
            </div>
            {dirty && <p className="text-sm font-medium text-status-pending">Guarda los cambios antes de cerrar la inspección.</p>}
            {!dirty && !savedValid && inspection.defectos !== null &&
              <AlertBanner>Completa y guarda el registro antes de cerrar la inspección.</AlertBanner>}
          </fieldset>
          {conflict && <Button size="touch" variant="secondary" onClick={() => startTransition(() => router.refresh())}>
            Cargar la última versión
          </Button>}
        </form>}
      <Modal open={confirm} title="Confirmar resultado" onClose={() => { if (!inFlight.current) setConfirm(false); }}>
        <p className="mb-4 text-sm text-muted">Confirma el cierre definitivo con el registro guardado.</p>
        <Button size="touch" disabled={pending} onClick={() =>
          mutate(() => closeInspection(inspection.id, inspection.version), "Inspección cerrada.")
        }>Confirmar cierre</Button>
      </Modal>
    </Card>

    <Card className="space-y-4">
      <h3 className="text-base font-bold text-primary">Resumen de inspección</h3>
      <div className="space-y-2 rounded-control bg-surface-soft p-3.5 text-xs">
        <p className="font-semibold text-muted uppercase">Estado de guardado</p>
        <p className="text-sm font-semibold text-primary">
          {inspection.estado === "CERRADA" ? "Cierre definitivo" : dirty ? "Cambios sin guardar" : inspection.defectos === null ? "Sin registro inicial" : "Registro guardado"}
        </p>
      </div>
      <div className="space-y-2 text-xs">
        <p className="font-semibold text-primary uppercase">
          Defectos guardados ({inspection.defectos?.length ?? 0})
        </p>
        {inspection.defectos === null ? (
          <p className="rounded-control border border-dashed border-border-soft bg-surface-soft/40 p-3 text-muted">
            Todavía no se ha guardado un registro.
          </p>
        ) : inspection.defectos.length === 0 ? (
          <p className="rounded-control border border-dashed border-border-soft bg-surface-soft/40 p-3 text-muted">
            Cero defectos guardados.
          </p>
        ) : (
          <ul className="max-h-72 space-y-2 overflow-y-auto pr-1">
            {inspection.defectos.map((defect, index) => {
              const severityClass = defect.severidad === "Grave"
                ? "bg-status-rejected-bg text-status-rejected"
                : defect.severidad === "Mediano"
                  ? "bg-status-pending-bg text-status-pending"
                  : "bg-surface-soft text-brand-primary";
              const label = [defect.categoria, defect.subcategoria].filter(Boolean).join(" · ") || "Sin clasificar";
              return (
                <li
                  key={`${label}-${defect.severidad}-${index}`}
                  className="space-y-1.5 rounded-control border border-border-soft bg-surface-elevated p-2.5"
                >
                  <div className="flex flex-wrap items-center justify-between gap-1.5">
                    <span className="font-semibold text-primary">{label}</span>
                    <span className={`inline-flex shrink-0 items-center rounded-full px-2 py-0.5 text-[11px] font-semibold whitespace-nowrap ${severityClass}`}>
                      {defect.severidad}
                    </span>
                  </div>
                  <p className="text-muted wrap-anywhere">{defect.descripcion}</p>
                  <p className="text-[11px] font-medium text-subtle">Cantidad: {defect.cantidad}</p>
                </li>
              );
            })}
          </ul>
        )}
      </div>
      <div className="space-y-2 border-t border-border-soft pt-3 text-xs text-muted">
        <p className="font-semibold text-primary uppercase">Categorías disponibles ({categories.length})</p>
        <ul className="flex flex-wrap gap-1.5">
          {categories.map((cat) => (
            <li key={cat.id} className="rounded-control border border-border-soft bg-surface-soft/40 px-2.5 py-1 font-medium text-primary">
              {cat.nombre}
            </li>
          ))}
        </ul>
      </div>
    </Card>
  </div>;
}
