"use client";

import { useEffect, useState } from "react";
import { z } from "zod";
import { Button, Input, LabeledControl } from "@/components/ui/controls";
import type { CatalogoItem } from "@/shared/api/contract.generated";

const options = z.object({ items: z.array(z.object({ id: z.guid(), nombre: z.string(), padreId: z.guid().nullable() })) });

export function useCatalogPage(tipo: "marcas" | "modelos", padreId: string, initial: CatalogoItem[], enabled: boolean) {
  const [filter, setFilter] = useState({ q: "", pagina: 1 });
  const [revision, retry] = useState(0);
  const [result, setResult] = useState<{ key: string; items: CatalogoItem[]; error: boolean }>();
  const initialPage = tipo === "marcas" && !filter.q && filter.pagina === 1;
  const key = JSON.stringify([tipo, padreId, filter, revision]);
  const fetchRequired = enabled && !initialPage && (tipo === "marcas" || Boolean(padreId));

  useEffect(() => {
    if (!fetchRequired) return;
    const controller = new AbortController();
    const timer = window.setTimeout(async () => {
      const params = new URLSearchParams({ tipo, q: filter.q, pagina: String(filter.pagina) });
      if (padreId) params.set("padreId", padreId);
      try {
        const response = await fetch("/api/vehiculos/catalogo?" + params.toString(), { signal: controller.signal });
        if (!response.ok) throw new Error();
        const { items } = options.parse(await response.json());
        if (!controller.signal.aborted) setResult({ key, items, error: false });
      } catch {
        if (!controller.signal.aborted) setResult({ key, items: [], error: true });
      }
    }, filter.q ? 200 : 0);
    return () => { window.clearTimeout(timer); controller.abort(); };
  }, [fetchRequired, filter, key, padreId, tipo]);

  const settled = result?.key === key ? result : undefined;
  return {
    items: !enabled || initialPage ? initial : settled?.items ?? [],
    loading: fetchRequired && !settled,
    error: Boolean(fetchRequired && settled?.error),
    filter,
    search: (q: string) => setFilter({ q, pagina: 1 }),
    page: (pagina: number) => setFilter((current) => ({ ...current, pagina })),
    retry: () => retry((current) => current + 1),
  };
}

export function useModelCatalog(brandId: string, initial: CatalogoItem[], enabled: boolean) {
  const [revision, setRevision] = useState(0);
  const [result, setResult] = useState<{ brandId: string; revision: number; items: CatalogoItem[]; error: boolean }>();
  const fetchRequired = enabled && Boolean(brandId);

  useEffect(() => {
    if (!fetchRequired) return;
    const controller = new AbortController();
    async function fetchModels() {
      const items = new Map<string, CatalogoItem>();
      try {
        for (let page = 1; page <= 500000; page++) {
          const params = new URLSearchParams({ tipo: "modelos", padreId: brandId, pagina: String(page) });
          const response = await fetch("/api/vehiculos/catalogo?" + params.toString(), { signal: controller.signal });
          if (!response.ok) throw new Error();
          const { items: batch } = options.parse(await response.json());
          for (const item of batch) if (item.padreId === brandId) items.set(item.id, item);
          if (batch.length < 20) break;
        }
        if (!controller.signal.aborted) setResult({ brandId, revision, items: [...items.values()], error: false });
      } catch {
        if (!controller.signal.aborted) setResult({ brandId, revision, items: [], error: true });
      }
    }
    void fetchModels();
    return () => controller.abort();
  }, [brandId, fetchRequired, revision]);

  const settled = result?.brandId === brandId && result.revision === revision ? result : undefined;
  return {
    items: settled?.items.length ? settled.items : initial,
    loading: fetchRequired && !settled,
    error: Boolean(fetchRequired && settled?.error),
    retry: () => setRevision((value) => value + 1),
  };
}

export function CatalogSearch({ label, state }: { label: string; state: ReturnType<typeof useCatalogPage> }) {
  const { items, filter, loading, error } = state;
  return <div className="space-y-2">
    <LabeledControl label={label}><Input value={filter.q} maxLength={80} onChange={(event) => state.search(event.target.value)}
      onKeyDown={(event) => { if (event.key === "Enter") event.preventDefault(); }} /></LabeledControl>
    <div role="status" className="text-sm text-muted">
      {loading ? "Buscando opciones…" : error ? "No se pudo cargar el catálogo." : items.length === 0 ? "Sin coincidencias." : null}
    </div>
    {error && <Button type="button" onClick={state.retry}>Reintentar</Button>}
    {!loading && !error && (filter.pagina > 1 || items.length >= 20) && <div className="flex gap-2">
      {filter.pagina > 1 && <Button type="button" onClick={() => state.page(filter.pagina - 1)}>Anterior</Button>}
      {items.length >= 20 && <Button type="button" onClick={() => state.page(filter.pagina + 1)}>Más opciones</Button>}
    </div>}
  </div>;
}

export function keepOption(items: CatalogoItem[], selected?: CatalogoItem) {
  return selected && !items.some((item) => item.id === selected.id) ? [selected, ...items] : items;
}
