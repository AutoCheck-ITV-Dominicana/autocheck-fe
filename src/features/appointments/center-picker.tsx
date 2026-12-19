"use client";

import { useMemo, useState } from "react";
import { ArrowRight, ExternalLink, LocateFixed, MapPin, Navigation, Route } from "lucide-react";
import { ActionLink, Button, LabeledControl, Select } from "@/components/ui/controls";
import { Card } from "@/components/ui/layout";
import { CentersMap, googleMapsDirectionsLink, googleMapsLink, type GeoPoint } from "@/features/centers/centers-map";
import { validCoordinates, type PublicCenterItem } from "@/features/centers/geo";

function haversineKm(a: GeoPoint, b: GeoPoint): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const earthKm = 6371;
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const sinLat = Math.sin(dLat / 2);
  const sinLng = Math.sin(dLng / 2);
  const h = sinLat * sinLat + Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * sinLng * sinLng;
  return 2 * earthKm * Math.asin(Math.min(1, Math.sqrt(h)));
}

function formatDistance(km: number): string {
  return km < 1 ? `${Math.round(km * 1000)} m` : `${km.toFixed(1)} km`;
}

export function BookingCenterPicker({
  centers,
  vehicleId,
  previousId,
}: {
  centers: PublicCenterItem[];
  vehicleId: string;
  previousId?: string;
}) {
  const [provincia, setProvincia] = useState("");
  const [municipio, setMunicipio] = useState("");
  const [selectedId, setSelectedId] = useState<string | null>(centers[0]?.id ?? null);
  const [origin, setOrigin] = useState<GeoPoint | null>(null);
  const [locating, setLocating] = useState(false);
  const [locationError, setLocationError] = useState<string | null>(null);
  const [mapMode, setMapMode] = useState<"route" | "pin">("pin");

  const bookingHref = (centerId: string) => {
    const query = new URLSearchParams({ vehiculo: vehicleId, centro: centerId });
    if (previousId) query.set("anterior", previousId);
    return `/ciudadano/citas/nueva?${query.toString()}`;
  };

  const provincias = useMemo(
    () => Array.from(new Set(centers.map((item) => item.provincia))).sort((a, b) => a.localeCompare(b, "es")),
    [centers],
  );

  const municipios = useMemo(() => {
    const scoped = provincia ? centers.filter((item) => item.provincia === provincia) : centers;
    return Array.from(new Set(scoped.map((item) => item.municipio))).sort((a, b) => a.localeCompare(b, "es"));
  }, [centers, provincia]);

  const rankedCenters = useMemo(() => {
    const withDistance = centers
      .filter((item) => {
        if (provincia && item.provincia !== provincia) return false;
        if (municipio && item.municipio !== municipio) return false;
        return true;
      })
      .map((item) => ({
        ...item,
        distanceKm: origin && validCoordinates(item) ? haversineKm(origin, item) : null,
      }));

    if (origin) {
      withDistance.sort((a, b) => (a.distanceKm ?? Infinity) - (b.distanceKm ?? Infinity));
    }
    return withDistance;
  }, [centers, provincia, municipio, origin]);

  const nearestId = origin ? rankedCenters.find((item) => item.distanceKm !== null)?.id ?? null : null;
  const selectedCenter = useMemo(
    () => rankedCenters.find((item) => item.id === selectedId) ?? rankedCenters[0] ?? null,
    [rankedCenters, selectedId],
  );

  const handleUseLocation = () => {
    if (typeof navigator === "undefined" || !navigator.geolocation) {
      setLocationError("Tu navegador no admite geolocalización.");
      return;
    }
    setLocating(true);
    setLocationError(null);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const nextOrigin = { lat: pos.coords.latitude, lng: pos.coords.longitude };
        if (!validCoordinates(nextOrigin)) {
          setLocating(false);
          setLocationError("No se pudo obtener una ubicación válida. Puedes elegir un centro manualmente.");
          return;
        }
        setOrigin(nextOrigin);
        setMapMode("route");
        setLocating(false);
        const closest = centers
          .flatMap((item) => validCoordinates(item) ? [{ id: item.id, km: haversineKm(nextOrigin, item) }] : [])
          .sort((a, b) => a.km - b.km)[0];
        if (closest) {
          setProvincia("");
          setMunicipio("");
          setSelectedId(closest.id);
        }
      },
      (err) => {
        setLocating(false);
        setLocationError(
          err.code === err.PERMISSION_DENIED
            ? "Permiso de ubicación denegado. Puedes elegir el centro en el listado o filtrar por provincia."
            : "No se pudo obtener tu ubicación actual. Inténtalo de nuevo o filtra manualmente.",
        );
      },
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 60000 },
    );
  };

  return (
    <div className="grid items-stretch gap-5 lg:grid-cols-3">
      <div className="flex flex-col gap-4">
        <Card className="space-y-4">
          <div className="space-y-2">
            <Button
              type="button"
              variant={origin ? "secondary" : "primary"}
              disabled={locating}
              onClick={handleUseLocation}
              className="w-full"
            >
              <LocateFixed className="size-4" aria-hidden />
              {locating ? "Obteniendo ubicación…" : origin ? "Actualizar mi ubicación" : "Usar mi ubicación actual"}
            </Button>
            {origin && (
              <p role="status" className="text-xs font-medium text-status-approved">
                {centers.some(validCoordinates) ? "Ubicación activa · Centros ordenados por cercanía" : "Ubicación activa · Distancias no disponibles para estos centros."}
              </p>
            )}
            {locationError && (
              <p role="alert" className="rounded-control border border-status-rejected/25 bg-status-rejected-bg/60 px-3 py-2 text-xs text-status-rejected">
                {locationError}
              </p>
            )}
          </div>

          <div className="grid gap-3 border-t border-border-soft pt-3">
            <LabeledControl label="Provincia / Región">
              <Select
                aria-label="Provincia / Región"
                value={provincia}
                onChange={(event) => {
                  setProvincia(event.target.value);
                  setMunicipio("");
                  setSelectedId(null);
                }}
              >
                <option value="">Todas las provincias</option>
                {provincias.map((prov) => (
                  <option key={prov} value={prov}>{prov}</option>
                ))}
              </Select>
            </LabeledControl>

            <LabeledControl label="Municipio">
              <Select
                aria-label="Municipio"
                value={municipio}
                onChange={(event) => {
                  setMunicipio(event.target.value);
                  setSelectedId(null);
                }}
              >
                <option value="">Todos los municipios</option>
                {municipios.map((mun) => (
                  <option key={mun} value={mun}>{mun}</option>
                ))}
              </Select>
            </LabeledControl>
          </div>

          <div className="border-t border-border-soft pt-3">
            <div className="mb-2 flex items-center justify-between text-xs">
              <span role="status" className="font-semibold text-primary">
                {rankedCenters.length} {rankedCenters.length === 1 ? "centro disponible" : "centros disponibles"}
              </span>
            </div>

            <ul className="max-h-72 space-y-2 overflow-y-auto pr-1">
              {rankedCenters.map((center) => {
                const isSelected = selectedCenter?.id === center.id;
                const isNearest = nearestId === center.id;
                return (
                  <li
                    key={center.id}
                    className={`rounded-control border p-3 transition-colors ${
                      isSelected
                        ? "border-brand-primary bg-surface-soft"
                        : "border-border-soft bg-surface-elevated hover:border-brand-primary/50"
                    }`}
                  >
                    <button
                      type="button"
                      aria-pressed={isSelected}
                      onClick={() => setSelectedId(center.id)}
                      className="flex w-full cursor-pointer items-start justify-between gap-2 text-left"
                    >
                      <span className="min-w-0">
                        <span className="flex flex-wrap items-center gap-1.5 text-sm font-bold text-primary">
                          <MapPin className="size-3.5 shrink-0 text-brand-primary" aria-hidden />
                          <span className="wrap-anywhere">{center.nombre}</span>
                        </span>
                        <span className="mt-0.5 block text-xs text-muted">{center.direccion}</span>
                      </span>
                    </button>

                    <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 text-xs">
                      <span className="flex flex-wrap items-center gap-1.5 text-muted">
                        {center.distanceKm !== null && (
                          <span className="font-semibold text-primary tabular-nums">
                            {formatDistance(center.distanceKm)}
                          </span>
                        )}
                        {isNearest && (
                          <span className="rounded-full bg-status-approved-bg px-2 py-0.5 text-[11px] font-semibold text-status-approved">
                            Más cercano
                          </span>
                        )}
                      </span>
                      <ActionLink
                        secondary={!isSelected}
                        href={bookingHref(center.id)}
                        className="min-h-8 px-2.5 py-1 text-xs"
                      >
                        Elegir <ArrowRight className="size-3" aria-hidden />
                      </ActionLink>
                    </div>
                  </li>
                );
              })}
              {rankedCenters.length === 0 && (
                <li className="rounded-control border border-dashed border-border-soft bg-surface-soft/50 p-3 text-xs text-muted">
                  No hay centros en la ubicación seleccionada. Prueba ampliando la provincia o el municipio.
                </li>
              )}
            </ul>
          </div>
        </Card>
      </div>

      <div className="flex flex-col overflow-hidden rounded-panel border border-border-soft bg-surface-elevated lg:col-span-2">
        {origin && selectedCenter && (
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border-soft bg-surface-soft/60 px-4 py-2.5">
            <span className="text-xs font-medium text-muted">
              Vista del mapa:
            </span>
            <div className="flex flex-wrap items-center gap-2">
              <Button
                type="button"
                variant={mapMode === "route" ? "primary" : "secondary"}
                onClick={() => setMapMode("route")}
                className="min-h-8 px-2.5 py-1 text-xs"
              >
                <Route className="size-3.5" aria-hidden /> Ruta desde mi ubicación
              </Button>
              <Button
                type="button"
                variant={mapMode === "pin" ? "primary" : "secondary"}
                onClick={() => setMapMode("pin")}
                className="min-h-8 px-2.5 py-1 text-xs"
              >
                <MapPin className="size-3.5" aria-hidden /> Solo el centro
              </Button>
            </div>
          </div>
        )}

        <div className="flex-1">
          <CentersMap
            selectedCenter={selectedCenter}
            origin={mapMode === "route" ? origin : null}
          />
        </div>

        {selectedCenter && (
          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border-soft p-4">
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <p className="text-sm font-bold text-primary">{selectedCenter.nombre}</p>
                {selectedCenter.distanceKm !== null && (
                  <span className="rounded-control bg-surface-soft px-2 py-0.5 text-xs font-semibold text-brand-primary tabular-nums">
                    A {formatDistance(selectedCenter.distanceKm)}
                  </span>
                )}
              </div>
              <p className="mt-0.5 text-xs text-muted">{selectedCenter.direccion}</p>
            </div>
            <div className="flex flex-wrap items-center gap-2.5">
              <a
                href={origin ? googleMapsDirectionsLink(origin, selectedCenter) : googleMapsLink(selectedCenter)}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex min-h-11 items-center gap-1.5 rounded-control border border-border-control bg-surface-elevated px-3 text-xs font-semibold text-primary transition-colors hover:border-brand-primary/60 hover:bg-surface-soft"
              >
                {origin ? "Abrir ruta" : "Abrir en Maps"} <ExternalLink className="size-3.5" aria-hidden />
              </a>
              <ActionLink href={bookingHref(selectedCenter.id)}>
                <Navigation className="size-4" aria-hidden /> Seleccionar centro
              </ActionLink>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
