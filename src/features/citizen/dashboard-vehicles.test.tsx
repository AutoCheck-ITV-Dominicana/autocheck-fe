import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { DashboardVehicles } from "./dashboard-vehicles";

vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: vi.fn() }) }));

afterEach(() => vi.unstubAllGlobals());

it("conserva la foto y el estado del guardado al alternar vehículos", async () => {
  const result = Promise.withResolvers<Response>();
  const fetchPhoto = vi.fn().mockReturnValue(result.promise);
  vi.stubGlobal("fetch", fetchPhoto);
  const common = { anio: 2020, marcaNombre: "Marca", modeloNombre: "Modelo", colorNombre: "Azul", vin: "SIN-DATO" };
  render(<DashboardVehicles initialPhotos={{}} vehicles={[
    { ...common, id: "a", matricula: "AAA-123" },
    { ...common, id: "b", matricula: "BBB-456" },
  ]} />);

  fireEvent.change(screen.getByLabelText("Subir foto del vehículo AAA-123"), {
    target: { files: [new File(["demo"], "vehiculo.png", { type: "image/png" })] },
  });
  await waitFor(() => expect(fetchPhoto).toHaveBeenCalledOnce());
  fireEvent.click(screen.getByRole("button", { name: /BBB-456/ }));
  fireEvent.click(screen.getByRole("button", { name: /AAA-123/ }));
  expect(screen.getByRole("button", { name: "Guardando…" })).toBeDisabled();
  await act(async () => { result.resolve(Response.json({ dataUrl: "data:image/webp;base64,QUJD" })); });
  expect(screen.getByAltText("Foto del vehículo AAA-123")).toHaveAttribute("src", "data:image/webp;base64,QUJD");
});
