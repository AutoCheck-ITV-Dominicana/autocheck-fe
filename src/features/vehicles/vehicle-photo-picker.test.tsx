import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { VehiclePhotoPicker } from "./vehicle-photo-picker";

const refreshMock = vi.fn();

vi.mock("next/navigation", () => ({
  useRouter: () => ({ refresh: refreshMock }),
}));

describe("VehiclePhotoPicker", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    refreshMock.mockReset();
  });

  it("sube una foto válida y permite quitarla usando el endpoint del vehículo", async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ id: "veh-1", dataUrl: "data:image/png;base64,QUJD" }),
    });
    vi.stubGlobal("fetch", fetchMock);

    render(<VehiclePhotoPicker vehicleId="veh-1" plate="ABC-1234" />);

    expect(screen.getByRole("button", { name: /Añadir foto/i })).toBeInTheDocument();

    const input = screen.getByLabelText("Subir foto del vehículo ABC-1234");
    const file = new File(["fake-image"], "mi-carro.png", { type: "image/png" });
    fireEvent.change(input, { target: { files: [file] } });

    await waitFor(() => {
      expect(fetchMock).toHaveBeenCalledWith(
        "/api/vehiculos/veh-1/foto",
        expect.objectContaining({ method: "PUT", credentials: "same-origin" }),
      );
    });

    await waitFor(() => {
      expect(screen.getByAltText("Foto del vehículo ABC-1234")).toHaveAttribute("src", "data:image/png;base64,QUJD");
    });

    fireEvent.click(screen.getByRole("button", { name: "Quitar foto de ABC-1234" }));

    await waitFor(() => {
      expect(fetchMock).toHaveBeenCalledWith(
        "/api/vehiculos/veh-1/foto",
        expect.objectContaining({ method: "DELETE", credentials: "same-origin" }),
      );
    });

    await waitFor(() => {
      expect(screen.queryByAltText("Foto del vehículo ABC-1234")).not.toBeInTheDocument();
    });
  });

  it("rechaza archivos con formato no soportado sin enviar al servidor", () => {
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);

    render(<VehiclePhotoPicker vehicleId="veh-2" plate="XYZ-999" />);

    const input = screen.getByLabelText("Subir foto del vehículo XYZ-999");
    const badFile = new File(["texto"], "documento.pdf", { type: "application/pdf" });
    fireEvent.change(input, { target: { files: [badFile] } });

    expect(screen.getByRole("alert")).toHaveTextContent(/Formato no compatible/i);
    expect(fetchMock).not.toHaveBeenCalled();
  });
});
