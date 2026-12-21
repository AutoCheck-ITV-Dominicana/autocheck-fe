import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { ReactNode } from "react";
import { expect, it, vi } from "vitest";
import { ArchiveVehicle, VehicleForm } from "./form";
import { catalogRequestInput, currentVehicleYear, vehicleForm, vehicleYearBounds } from "./validation";
import { unconfirmedChange } from "@/features/citizen/forms";

vi.mock("@/components/ui/dialog", () => ({
  Modal: ({ open, children }: { open: boolean; children: ReactNode }) => open ? <div role="dialog">{children}</div> : null,
}));

const brand = "10000000-0000-4000-8000-000000000001";
const otherBrand = "10000000-0000-4000-8000-000000000002";
const model = "10000000-0000-4000-8000-000000000003";
const color = "10000000-0000-4000-8000-000000000004";
const values = { matricula: "A-123", vin: "12345678912345678", anio: "2020", modeloId: model, colorId: color };

it("limpia el modelo cuando cambia la marca", async () => {
  const user = userEvent.setup();
  const save = vi.fn();
  render(<VehicleForm values={values} brands={[{ id: brand, nombre: "Uno", padreId: null }, { id: otherBrand, nombre: "Dos", padreId: null }]}
    models={[{ id: model, nombre: "Modelo uno", padreId: brand }]} colors={[{ id: color, nombre: "Azul", padreId: null }]} save={save} />);
  expect(screen.getByRole("spinbutton", { name: "Modelo" })).toHaveAttribute("aria-valuetext", "Modelo uno");
  await user.click(screen.getByRole("button", { name: "Siguiente marca" }));
  expect(screen.getByRole("spinbutton", { name: "Marca" })).toHaveAttribute("aria-valuetext", "Dos");
  expect(screen.getByRole("spinbutton", { name: "Modelo" })).toHaveAttribute("aria-valuetext", "Selecciona un modelo");
  await user.click(screen.getByRole("button", { name: "Guardar vehículo" }));
  expect(save).not.toHaveBeenCalled();
});

it("valida los límites del año y el conjunto de caracteres del VIN", () => {
  expect(currentVehicleYear(new Date("2027-01-01T02:00:00Z"))).toBe(2026);
  expect(currentVehicleYear(new Date("2027-01-01T04:00:00Z"))).toBe(2027);
  const defaults = vehicleYearBounds(undefined, undefined, 2026);
  expect(defaults).toEqual({ minYear: 1900, maxYear: 2027 });
  const schema = vehicleForm(vehicleYearBounds("1950", "2", 2026));
  expect(schema.safeParse(values).success).toBe(true);
  expect(schema.safeParse({ ...values, anio: "1949" }).success).toBe(false);
  expect(schema.safeParse({ ...values, anio: "2028" }).success).toBe(true);
  expect(schema.safeParse({ ...values, anio: "2029" }).success).toBe(false);
  expect(schema.safeParse({ ...values, vin: "I2345678912345678" }).success).toBe(false);
});

it("permite seleccionar el año usando la ruedita sin escribirlo a mano", async () => {
  const user = userEvent.setup();
  const save = vi.fn().mockResolvedValue({ kind: "ok", message: "Guardado." });
  render(<VehicleForm values={values} brands={[{ id: brand, nombre: "Uno", padreId: null }]}
    models={[{ id: model, nombre: "Modelo uno", padreId: brand }]} colors={[{ id: color, nombre: "Azul", padreId: null }]} save={save} />);
  const wheel = screen.getByRole("spinbutton", { name: "Año" });
  expect(wheel).toHaveAttribute("aria-valuetext", "2020");
  await user.click(screen.getByRole("button", { name: "Año más reciente" }));
  await user.click(screen.getByRole("button", { name: "Año más reciente" }));
  expect(wheel).toHaveAttribute("aria-valuetext", "2022");
  await user.click(screen.getByRole("button", { name: "Guardar vehículo" }));
  expect(save).toHaveBeenCalledWith(expect.objectContaining({ anio: "2022" }));
});

it("muestra el resultado incierto cuando se rechaza el guardado", async () => {
  const user = userEvent.setup();
  const save = vi.fn().mockRejectedValueOnce(new Error("network"));
  render(<VehicleForm values={values} brands={[{ id: brand, nombre: "Uno", padreId: null }]}
    models={[{ id: model, nombre: "Modelo uno", padreId: brand }]} colors={[{ id: color, nombre: "Azul", padreId: null }]} save={save} />);
  const submit = screen.getByRole("button", { name: "Guardar vehículo" });
  await user.click(submit);
  expect(await screen.findByRole("alert")).toHaveTextContent(unconfirmedChange);
  expect(submit).toBeEnabled();
});

it("muestra el fallo de archivo y permite confirmar de nuevo", async () => {
  const user = userEvent.setup();
  const archive = vi.fn().mockRejectedValueOnce(new Error("network"))
    .mockResolvedValueOnce({ kind: "error", message: "El vehículo tiene operaciones pendientes." });
  render(<ArchiveVehicle archive={archive} />);
  await user.click(screen.getByRole("button", { name: "Archivar vehículo" }));
  const confirm = screen.getByRole("button", { name: "Confirmar archivo" });
  await user.click(confirm);
  expect(await screen.findByRole("alert")).toHaveTextContent(unconfirmedChange);
  expect(confirm).toBeEnabled();
  await user.click(confirm);
  expect(await screen.findByRole("alert")).toHaveTextContent("El vehículo tiene operaciones pendientes.");
});


it("conserva todas las marcas en la rueda sin cuadro de búsqueda", () => {
  const brands = Array.from({ length: 21 }, (_, index) => ({
    id: String(index), nombre: "Marca " + index, padreId: null,
  }));
  render(<VehicleForm values={{ ...values, modeloId: "" }} brands={brands} models={[]}
    colors={[]} save={vi.fn()} requestOption={vi.fn()} />);
  expect(screen.getByRole("spinbutton", { name: "Marca" })).toHaveAttribute("aria-valuemax", "21");
  expect(screen.queryByRole("textbox", { name: /Buscar/ })).not.toBeInTheDocument();
});

it("valida las variantes mutuamente excluyentes de solicitud de catálogo", () => {
  const input = { tipo: "modelos", nombre: "Raíze" };
  expect(catalogRequestInput.safeParse({ ...input, marcaId: brand }).success).toBe(true);
  expect(catalogRequestInput.safeParse({ ...input, marca: "Toyota" }).success).toBe(true);
  expect(catalogRequestInput.safeParse(input).success).toBe(false);
  expect(catalogRequestInput.safeParse({ ...input, marcaId: brand, marca: "Toyota" }).success).toBe(false);
  expect(catalogRequestInput.safeParse({ tipo: "colores", nombre: "Azul", marcaId: brand }).success).toBe(false);
  expect(catalogRequestInput.safeParse({ tipo: "colores", nombre: "Azul", marcaId: null }).success).toBe(true);
  expect(catalogRequestInput.safeParse({ tipo: "colores", nombre: "<script>" }).success).toBe(false);
});

it("conserva el modelo y el año legado al editar", async () => {
  const user = userEvent.setup();
  const save = vi.fn().mockResolvedValue({ kind: "ok", message: "Guardado." });
  render(<VehicleForm values={{ ...values, anio: "2030" }} existingYear={2030} yearBounds={{ minYear: 1900, maxYear: 2027 }} brands={[{ id: brand, nombre: "Uno", padreId: null }]}
    models={[{ id: model, nombre: "Modelo uno", padreId: brand }]} colors={[{ id: color, nombre: "Azul", padreId: null }]} save={save} />);
  expect(screen.getByRole("spinbutton", { name: "Año" })).toHaveAttribute("aria-valuetext", "2030");
  screen.getByRole("spinbutton", { name: "Marca" }).focus();
  await user.keyboard("{End}");
  expect(screen.getByRole("spinbutton", { name: "Modelo" })).toHaveAttribute("aria-valuetext", "Modelo uno");
  await user.click(screen.getByRole("button", { name: "Guardar vehículo" }));
  expect(save).toHaveBeenCalledWith(expect.objectContaining({ anio: "2030", modeloId: model }));
});
