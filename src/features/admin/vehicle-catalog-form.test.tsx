import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { expect, it, vi } from "vitest";
import { VehicleCatalogForm } from "./vehicle-catalog-form";

it("envía la marca elegida al registrar un modelo y omite la marca al registrar un color", async () => {
  const id = "20000000-0000-4000-8000-000000000001";
  const action = vi.fn(async (_previous: unknown, data: FormData) => {
    submissions.push(Object.fromEntries(data));
    return { kind: "notice" as const, message: "Opción registrada." };
  });
  const submissions: Record<string, FormDataEntryValue>[] = [];
  const user = userEvent.setup();
  render(<VehicleCatalogForm brands={[{ id, nombre: "Toyota", padreId: null }]} action={action} />);

  await user.selectOptions(screen.getByRole("combobox", { name: "Tipo de opción" }), "modelos");
  await user.selectOptions(screen.getByRole("combobox", { name: "Marca del modelo" }), id);
  await user.type(screen.getByRole("textbox", { name: "Nombre del modelo" }), "Raize");
  await user.click(screen.getByRole("button", { name: "Registrar opción" }));
  await screen.findByText("Opción registrada.");
  expect(submissions[0]).toEqual({ tipo: "modelos", nombre: "Raize", marcaId: id });

  await user.selectOptions(screen.getByRole("combobox", { name: "Tipo de opción" }), "colores");
  expect(screen.queryByRole("combobox", { name: "Marca del modelo" })).toBeNull();
  await user.type(screen.getByRole("textbox", { name: "Nombre del color" }), "Caoba");
  await user.click(screen.getByRole("button", { name: "Registrar opción" }));
  await waitFor(() => expect(submissions[1]).toEqual({ tipo: "colores", nombre: "Caoba" }));
});
