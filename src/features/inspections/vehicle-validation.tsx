"use client";

import { useState } from "react";
import { CarFront, ShieldCheck } from "lucide-react";
import type { Vehiculo } from "@/shared/api/contract.generated";
import { Button, Checkbox } from "@/components/ui/controls";
import { AlertBanner } from "@/components/ui/feedback";
import { Card } from "@/components/ui/layout";

/** CU-05 validation step. The acknowledgement is local UX only; the API remains authoritative. */
export function VehicleValidation({ vehicle, unavailable = false, onValidated }: {
  vehicle: Vehiculo | null; unavailable?: boolean; onValidated?: () => void;
}) {
  const [confirmed, setConfirmed] = useState(false);
  const [continued, setContinued] = useState(false);

  if (unavailable) return <AlertBanner variant="error">No se pudo cargar la información del vehículo. Reintenta la inspección.</AlertBanner>;
  if (!vehicle) return null;

  return <Card className="space-y-5 border-s-4 border-s-brand-accent" aria-labelledby="vehicle-validation-title">
    <div className="flex items-start gap-3">
      <span className="grid size-11 shrink-0 place-items-center rounded-control bg-surface-soft text-brand-primary">
        <CarFront className="size-6" aria-hidden />
      </span>
      <div>
        <p className="text-xs font-semibold tracking-wider text-brand-primary uppercase">Paso 1 · Validación del vehículo</p>
        <h2 id="vehicle-validation-title" className="text-xl font-bold text-primary">Confirma los datos antes de registrar defectos</h2>
        <p className="text-sm text-muted">Los datos mostrados provienen del backend y están vinculados a la cita asignada.</p>
      </div>
    </div>
    <dl className="grid gap-4 sm:grid-cols-2">
      <div className="rounded-control border border-border-soft bg-surface-soft/50 p-3.5">
        <dt className="text-xs font-semibold tracking-wider text-muted uppercase">Matrícula</dt>
        <dd className="mt-1 text-lg font-bold text-primary">{vehicle.matricula}</dd>
      </div>
      <div className="rounded-control border border-border-soft bg-surface-soft/50 p-3.5">
        <dt className="text-xs font-semibold tracking-wider text-muted uppercase">VIN</dt>
        <dd className="mt-1 font-mono text-base font-bold break-all text-primary">{vehicle.vin}</dd>
      </div>
      <div className="rounded-control border border-border-soft bg-surface-soft/30 p-3.5">
        <dt className="text-xs font-semibold tracking-wider text-muted uppercase">Año</dt>
        <dd className="mt-1 font-semibold text-primary">{vehicle.anio}</dd>
      </div>
      <div className="rounded-control border border-border-soft bg-surface-soft/30 p-3.5">
        <dt className="text-xs font-semibold tracking-wider text-muted uppercase">Modelo</dt>
        <dd className="mt-1 font-mono text-xs text-muted">{vehicle.catalogo ? [vehicle.catalogo.marca, vehicle.catalogo.modelo].filter(Boolean).join(" ") : "No especificado"}</dd>
      </div>
      <div className="rounded-control border border-border-soft bg-surface-soft/30 p-3.5">
        <dt className="text-xs font-semibold tracking-wider text-muted uppercase">Color</dt>
        <dd className="mt-1 font-semibold text-primary">{vehicle.catalogo?.color ?? "No especificado"}</dd>
      </div>
    </dl>
    {!continued && <div className="space-y-4 border-t border-border-soft pt-4">
      <Checkbox label="Confirmo que la matrícula y el VIN corresponden al vehículo presente." checked={confirmed}
        onChange={(event) => setConfirmed(event.currentTarget.checked)} />
      <Button size="touch" disabled={!confirmed} onClick={() => { setContinued(true); onValidated?.(); }}>
        <ShieldCheck className="size-4" aria-hidden /> Continuar al registro
      </Button>
    </div>}
    {continued && <AlertBanner>Vehículo validado para esta sesión de inspección.</AlertBanner>}
  </Card>;
}
