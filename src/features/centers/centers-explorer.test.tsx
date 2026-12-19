import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { buildGoogleMapsEmbedUrl } from "./centers-map";
import { enrichPublicCenter, validCoordinates } from "./geo";
import { CentersExplorer } from "./centers-explorer";

describe("CentersExplorer", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("carga centros desde /api/public/centros y filtra por provincia y municipio", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue({
        ok: true,
        json: async () => ({
          source: "database",
          items: [
            {
              id: "10000000-0000-4000-8000-000000000011",
              nombre: "Santo Domingo Central",
              direccion: "Av. John F. Kennedy #142, Distrito Nacional",
              provincia: "Distrito Nacional",
              municipio: "Santo Domingo de Guzmán",
              lat: 18.4804,
              lng: -69.9296,
              rampas: 2,
              altaDemanda: false,
            },
            {
              id: "10000000-0000-4000-8000-000000000013",
              nombre: "Santiago Norte — Estrella Sadhalá",
              direccion: "Av. Estrella Sadhalá #210, Santiago",
              provincia: "Santiago",
              municipio: "Santiago de los Caballeros",
              lat: 19.4586,
              lng: -70.6928,
              rampas: 2,
              altaDemanda: false,
            },
          ],
        }),
      }),
    );

    render(<CentersExplorer />);

    await waitFor(() => {
      expect(screen.getByRole("status")).toHaveTextContent("2 centros encontrados");
    });

    expect(screen.getAllByText("Santo Domingo Central").length).toBeGreaterThanOrEqual(1);
    expect(screen.getByText("Santiago Norte — Estrella Sadhalá")).toBeInTheDocument();

    const provinceSelect = screen.getByLabelText("Provincia / Región");
    fireEvent.change(provinceSelect, { target: { value: "Santiago" } });
    fireEvent.click(screen.getByRole("button", { name: "Buscar centros" }));

    expect(screen.queryByText("Santo Domingo Central")).not.toBeInTheDocument();
    expect(screen.getAllByText("Santiago Norte — Estrella Sadhalá").length).toBeGreaterThanOrEqual(1);
    const mapsLink = screen.getByRole<HTMLAnchorElement>("link", { name: /Abrir en Maps/i });
    expect(new URL(mapsLink.href).searchParams.get("query")).toContain("Av. Estrella Sadhalá #210, Santiago");
    const frame = screen.getByTitle<HTMLIFrameElement>(/Mapa de Google Maps para Santiago/);
    const embedParams = new URL(frame.src).searchParams;
    expect(embedParams.get("q")).toBe("19.4586,-70.6928");
    expect(embedParams.get("ll")).toBe("19.4586,-70.6928");
    expect(embedParams.get("z")).toBe("15");
    expect(frame).toHaveAttribute("sandbox", expect.stringContaining("allow-scripts"));
    expect(frame).toHaveAttribute("referrerPolicy", "strict-origin-when-cross-origin");
  });

  it("no muestra centros ficticios cuando el directorio activo está vacío", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ source: "database", items: [] }),
    }));
    render(<CentersExplorer />);
    expect(await screen.findByText(/No hay centros en la ubicación/)).toBeInTheDocument();
    expect(screen.queryByText(/Catálogo de demostración/)).not.toBeInTheDocument();
  });
});

it("usa la dirección cuando las coordenadas del establecimiento no están verificadas", () => {
  const center = enrichPublicCenter({ id: "otro", nombre: "Otro", direccion: "Calle 42 #2, Santiago" });
  expect(center.lat).toBeNull();
  expect(center.lng).toBeNull();
  const url = new URL(buildGoogleMapsEmbedUrl(center, { lat: 18, lng: -69 }));
  expect(url.origin).toBe("https://www.google.com");
  expect(url.searchParams.get("daddr")).toBe("Calle 42 #2, Santiago, República Dominicana");
  expect(validCoordinates({ lat: 91, lng: 0 })).toBe(false);
  expect(validCoordinates({ lat: 0, lng: Infinity })).toBe(false);
  expect(validCoordinates({ lat: 0, lng: 0 })).toBe(true);
});
