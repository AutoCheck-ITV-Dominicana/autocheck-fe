"use client";

import { useEffect, useMemo, useState } from "react";
import { ExternalLink, MapPin, Navigation } from "lucide-react";
import { ActionLink, Button, LabeledControl, Select } from "@/components/ui/controls";
import { Card } from "@/components/ui/layout";
import { CentersMap } from "./centers-map";
import { FALLBACK_PUBLIC_CENTERS, type PublicCenterItem } from "./geo";

export function CentersExplorer() {
  const [centers, setCenters] = useState<PublicCenterItem[]>(FALLBACK_PUBLIC_CENTERS);
  const [draftProvincia, setDraftProvincia] = useState("");
  const [draftMunicipio, setDraftMunicipio] = useState("");
  const [appliedProvincia, setAppliedProvincia] = useState("");
  const [appliedMunicipio, setAppliedMunicipio] = useState("");
  const [selectedId, setSelectedId] = useState<string | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    fetch("/api/public/centros", { cache: "no-store", signal: controller.signal })
      .then(async (response) => {
        if (!response.ok) return;
        const payload = (await response.json()) as { items?: PublicCenterItem[] };
        if (Array.isArray(payload.items) && payload.items.length > 0) {
          setCenters(payload.items);
        }
      })
      .catch(() => {});
    return () => controller.abort();
  }, []);

  const provincias = useMemo(
    () => Array.from(new Set(centers.map((item) => item.provincia))).sort((a, b) => a.localeCompare(b, "es")),
    [centers],
  );

  const municipios = useMemo(() => {
    const scoped = draftProvincia ? centers.filter((item) => item.provincia === draftProvincia) : centers;
    return Array.from(new Set(scoped.map((item) => item.municipio))).sort((a, b) => a.localeCompare(b, "es"));
  }, [centers, draftProvincia]);

  const filteredCenters = useMemo(() => {
    return centers.filter((item) => {
      if (appliedProvincia && item.provincia !== appliedProvincia) return false;
      if (appliedMunicipio && item.municipio !== appliedMunicipio) return false;
      return true;
    });
  }, [centers, appliedProvincia, appliedMunicipio]);

  const selectedCenter = useMemo(
    () => filteredCenters.find((item) => item.id === selectedId) ?? filteredCenters[0] ?? null,
    [filteredCenters, selectedId],
  );

  const handleSearch = (event: React.FormEvent) => {
    event.preventDefault();
    setAppliedProvincia(draftProvincia);
    setAppliedMunicipio(draftMunicipio);
    const matches = centers.filter((item) => {
      if (draftProvincia && item.provincia !== draftProvincia) return false;
      if (draftMunicipio && item.municipio !== draftMunicipio) return false;
      return true;
    });
    setSelectedId(matches.length === 1 ? matches[0].id : null);
  };

  return (
    <section id="centros" className="grid scroll-mt-24 items-stretch gap-6 lg:grid-cols-3">
      <div className="flex flex-col gap-4">
        <div>
          <h2 className="text-2xl font-bold tracking-tight text-primary">Encuentra un centro</h2>
          <p className="mt-1 text-sm text-muted">Ubica los centros de inspección autorizados y sus horarios de atención.</p>
        </div>

        <Card className="space-y-4">
          <form onSubmit={handleSearch} className="space-y-3.5">
            <LabeledControl label="Provincia / Región">
              <Select
                aria-label="Provincia / Región"
                value={draftProvincia}
                onChange={(event) => {
                  const nextProvincia = event.target.value;
                  setDraftProvincia(nextProvincia);
                  setDraftMunicipio("");
                  setAppliedProvincia(nextProvincia);
                  setAppliedMunicipio("");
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
                value={draftMunicipio}
                onChange={(event) => {
                  const nextMunicipio = event.target.value;
                  setDraftMunicipio(nextMunicipio);
                  setAppliedMunicipio(nextMunicipio);
                  setSelectedId(null);
                }}
              >
                <option value="">Todos los municipios</option>
                {municipios.map((mun) => (
                  <option key={mun} value={mun}>{mun}</option>
                ))}
              </Select>
            </LabeledControl>

            <Button type="submit" className="w-full">
              Buscar centros
            </Button>
          </form>

          <div className="border-t border-border-soft pt-3">
            <div className="mb-2 flex items-center justify-between text-xs text-muted">
              <span className="font-semibold text-primary">
                {filteredCenters.length} {filteredCenters.length === 1 ? "centro encontrado" : "centros activos"}
              </span>
            </div>

            <ul className="max-h-56 space-y-2 overflow-y-auto pr-1">
              {filteredCenters.map((center) => {
                const isSelected = selectedCenter?.id === center.id;
                const mapsHref = `https://www.google.com/maps/search/?api=1&query=${center.lat},${center.lng}`;
                return (
                  <li
                    key={center.id}
                    className={`rounded-control border p-2.5 transition-colors ${
                      isSelected
                        ? "border-brand-primary bg-surface-soft"
                        : "border-border-soft bg-surface-elevated hover:border-brand-primary/60"
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => setSelectedId(center.id)}
                      className="flex w-full cursor-pointer items-start justify-between gap-2 text-left"
                    >
                      <span className="min-w-0">
                        <span className="flex items-center gap-1.5 text-sm font-bold text-primary">
                          <MapPin className="size-3.5 shrink-0 text-brand-primary" aria-hidden />
                          <span className="truncate">{center.nombre}</span>
                        </span>
                        <span className="mt-0.5 block text-xs text-muted">{center.direccion}</span>
                      </span>
                      <span
                        aria-label={center.altaDemanda ? "Alta demanda" : "Disponible ahora"}
                        className={`mt-1 size-2.5 shrink-0 rounded-full ${
                          center.altaDemanda ? "bg-brand-accent" : "bg-brand-primary"
                        }`}
                      />
                    </button>
                    <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-xs">
                      <span className="text-muted">
                        {center.rampas} {center.rampas === 1 ? "rampa activa" : "rampas activas"}
                      </span>
                      <a
                        href={mapsHref}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 font-semibold text-brand-primary hover:underline"
                      >
                        Google Maps <ExternalLink className="size-3" aria-hidden />
                      </a>
                    </div>
                  </li>
                );
              })}
              {filteredCenters.length === 0 && (
                <li className="rounded-control border border-border-soft bg-surface-soft/50 p-3 text-xs text-muted">
                  No hay centros en la ubicación seleccionada. Prueba ampliando la provincia o el municipio.
                </li>
              )}
            </ul>
          </div>
        </Card>
      </div>

      <div className="relative overflow-hidden rounded-panel border border-border-soft bg-surface-elevated shadow-panel lg:col-span-2">
        <CentersMap
          centers={filteredCenters}
          selectedCenter={selectedCenter}
        />

        {selectedCenter && (
          <div className="absolute bottom-4 left-4 z-10 max-w-xs rounded-control border border-border-soft bg-surface-elevated/95 p-3 shadow-panel backdrop-blur-sm">
            <div className="flex items-start justify-between gap-2">
              <p className="text-sm font-bold text-primary">{selectedCenter.nombre}</p>
              <span className={`mt-1 size-2.5 shrink-0 rounded-full ${selectedCenter.altaDemanda ? "bg-brand-accent" : "bg-brand-primary"}`} />
            </div>
            <p className="mt-0.5 text-xs text-muted">{selectedCenter.direccion}</p>
            <div className="mt-2.5 flex flex-wrap items-center gap-2">
              <ActionLink href="/login" className="min-h-8 px-2.5 py-1 text-xs">
                <Navigation className="size-3.5" aria-hidden /> Agendar cita
              </ActionLink>
              <a
                href={`https://www.google.com/maps/search/?api=1&query=${selectedCenter.lat},${selectedCenter.lng}`}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex min-h-8 items-center gap-1 rounded-control border border-border-soft bg-surface-elevated px-2.5 py-1 text-xs font-semibold text-primary hover:bg-surface-soft"
              >
                Abrir en Maps <ExternalLink className="size-3" aria-hidden />
              </a>
            </div>
          </div>
        )}

        <div className="absolute right-4 bottom-4 z-10 flex flex-col gap-2 rounded-control border border-border-soft bg-surface-elevated/95 p-3 text-xs font-semibold text-primary shadow-panel backdrop-blur-sm">
          <span className="flex items-center gap-2">
            <span className="size-3 rounded-full bg-brand-primary" aria-hidden />
            Disponible ahora
          </span>
          <span className="flex items-center gap-2">
            <span className="size-3 rounded-full bg-brand-accent" aria-hidden />
            Alta demanda
          </span>
        </div>
      </div>
    </section>
  );
}
