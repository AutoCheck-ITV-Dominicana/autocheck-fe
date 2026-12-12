"use client";

import Link from "next/link";
import { useState } from "react";
import { CalendarDays, CarFront } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { ActionLink } from "@/components/ui/controls";
import { EmptyState } from "@/components/ui/feedback";
import { Card } from "@/components/ui/layout";
import { VehiclePhotoPicker } from "@/features/vehicles/vehicle-photo-picker";

export type DashboardVehicleItem = {
  id: string;
  matricula: string;
  vin: string;
  anio: number;
  marcaNombre: string;
  modeloNombre: string;
  colorNombre: string;
};

export function DashboardVehicles({
  vehicles,
  initialPhotos,
}: {
  vehicles: readonly DashboardVehicleItem[];
  initialPhotos: Record<string, string>;
}) {
  const [selectedId, setSelectedId] = useState<string>(vehicles[0]?.id ?? "");
  const [photos, setPhotos] = useState<Record<string, string>>(initialPhotos);

  const active = vehicles.find((item) => item.id === selectedId) ?? vehicles[0] ?? null;

  return (
    <Card className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border-soft pb-3.5">
        <div className="flex items-center gap-2.5">
          <span className="grid size-8 place-items-center rounded-control bg-surface-soft text-brand-primary">
            <CarFront className="size-4" aria-hidden />
          </span>
          <h2 className="text-lg font-semibold text-primary">
            {vehicles.length > 1 ? `Mis vehículos (${vehicles.length})` : "Mi vehículo"}
          </h2>
          {active && <Badge status="Activo" />}
        </div>
        <Link href="/ciudadano/vehiculos" className="text-sm font-semibold hover:underline">
          Administrar vehículos
        </Link>
      </div>

      {vehicles.length > 1 && (
        <div className="flex flex-wrap gap-2" role="tablist" aria-label="Seleccionar vehículo">
          {vehicles.map((vehicle) => {
            const isSelected = active?.id === vehicle.id;
            return (
              <button
                key={vehicle.id}
                type="button"
                role="tab"
                aria-selected={isSelected}
                onClick={() => setSelectedId(vehicle.id)}
                className={`cursor-pointer rounded-control border px-3 py-1.5 text-xs font-semibold transition-colors ${
                  isSelected
                    ? "border-brand-primary bg-surface-soft text-brand-primary"
                    : "border-border-soft bg-surface-elevated text-muted hover:border-brand-primary/60 hover:text-primary"
                }`}
              >
                {vehicle.matricula} · {vehicle.anio}
              </button>
            );
          })}
        </div>
      )}

      {active ? (
        <div className="flex flex-col items-center gap-6 sm:flex-row sm:items-start">
          <VehiclePhotoPicker
            key={active.id}
            vehicleId={active.id}
            plate={active.matricula}
            initialPhoto={photos[active.id] ?? null}
            onPhotoChange={(nextPhoto) => {
              setPhotos((prev) => {
                const updated = { ...prev };
                if (nextPhoto) updated[active.id] = nextPhoto;
                else delete updated[active.id];
                return updated;
              });
            }}
          />

          <div className="w-full min-w-0 flex-1 space-y-4">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div>
                <h3 className="text-xl font-bold tracking-tight text-primary">
                  {active.anio} {active.marcaNombre} {active.modeloNombre}
                </h3>
                <p className="text-xs text-muted">Vehículo habilitado para inspección técnica vehicular</p>
              </div>
            </div>

            <dl className="grid gap-3 text-sm sm:grid-cols-2">
              <div className="rounded-control border border-border-soft bg-surface-soft/40 px-3 py-2">
                <dt className="text-xs font-semibold text-muted">Matrícula</dt>
                <dd className="mt-0.5 font-bold text-primary">{active.matricula}</dd>
              </div>
              <div className="rounded-control border border-border-soft bg-surface-soft/40 px-3 py-2">
                <dt className="text-xs font-semibold text-muted">Color</dt>
                <dd className="mt-0.5 font-medium text-primary">{active.colorNombre}</dd>
              </div>
              <div className="rounded-control border border-border-soft bg-surface-soft/40 px-3 py-2 sm:col-span-2">
                <dt className="text-xs font-semibold text-muted">VIN / Chasis</dt>
                <dd className="mt-0.5 font-mono text-xs font-semibold break-all text-primary">{active.vin}</dd>
              </div>
            </dl>

            <div className="flex flex-wrap items-center gap-2.5">
              <ActionLink href={{ pathname: "/ciudadano/citas/nueva", query: { vehiculo: active.id } }} className="min-h-9 px-3 py-1.5 text-xs">
                <CalendarDays className="size-3.5" aria-hidden /> Agendar cita
              </ActionLink>
              <ActionLink secondary href={`/ciudadano/vehiculos/${active.id}`} className="min-h-9 px-3 py-1.5 text-xs">
                Ver ficha completa
              </ActionLink>
            </div>
          </div>
        </div>
      ) : (
        <div className="space-y-3">
          <EmptyState message="Todavía no tienes vehículos registrados." />
          <ActionLink href="/ciudadano/vehiculos/nuevo">Registrar mi primer vehículo</ActionLink>
        </div>
      )}
    </Card>
  );
}
