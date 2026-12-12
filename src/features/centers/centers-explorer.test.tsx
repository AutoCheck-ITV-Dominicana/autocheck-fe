import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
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
      expect(screen.getByText("2 centros activos")).toBeInTheDocument();
    });

    expect(screen.getAllByText("Santo Domingo Central").length).toBeGreaterThanOrEqual(1);
    expect(screen.getByText("Santiago Norte — Estrella Sadhalá")).toBeInTheDocument();

    const provinceSelect = screen.getByLabelText("Provincia / Región");
    fireEvent.change(provinceSelect, { target: { value: "Santiago" } });
    fireEvent.click(screen.getByRole("button", { name: "Buscar centros" }));

    expect(screen.queryByText("Santo Domingo Central")).not.toBeInTheDocument();
    expect(screen.getAllByText("Santiago Norte — Estrella Sadhalá").length).toBeGreaterThanOrEqual(1);
    expect(screen.getByRole("link", { name: /Abrir en Maps/i })).toHaveAttribute(
      "href",
      "https://www.google.com/maps/search/?api=1&query=19.4586,-70.6928",
    );
  });
});
