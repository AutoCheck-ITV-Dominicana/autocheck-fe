import { act, fireEvent, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { Inspeccion } from "@/shared/api/contract.generated";
import type { InspectionActionResult } from "./actions";
import { InspectionEditor } from "./editor";

const { close, save, refresh } = vi.hoisted(() => ({ close: vi.fn(), save: vi.fn(), refresh: vi.fn() }));
// jsdom does not implement HTMLDialogElement.showModal.
vi.mock("@/components/ui/dialog", () => ({
  Modal: ({ open, title, children }: { open: boolean; title: string; children: React.ReactNode }) =>
    open ? <dialog open aria-label={title}>{children}</dialog> : null,
}));
vi.mock("./actions", () => ({ closeInspection: close, saveDefects: save }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh }) }));

const id = "fb63d19e-ffa4-4651-b0d5-db433868b269";
const initial: Inspeccion = {
  id, vehiculoId: id, centroId: id, rampaId: id, inspectorId: id, inspeccionAnteriorId: null,
  inicioUtc: "2026-11-25T21:00:00Z", cierreUtc: null, estado: "ABIERTA", resultado: null,
  versionReglas: "V1", version: 2, defectos: [], m: 3, l: 0, md: 0, g: 0,
};
const categories = [{ id, nombre: "FRENOS", padreId: null }];
const subcategories = [{ id, nombre: "DISCOS", padreId: id }];

function editor(inspection: Inspeccion) {
  return render(<InspectionEditor initial={inspection} categories={categories} subcategories={subcategories} />);
}

describe("editor de inspección", () => {
  beforeEach(() => {
    close.mockReset();
    save.mockReset();
    refresh.mockReset();
  });

  it("impide cerrar un registro heredado con campos obligatorios ausentes", () => {
    editor({ ...initial, defectos: [{ categoria: null, subcategoria: null, descripcion: "Desgaste", severidad: "Leve", cantidad: 1 }] });
    expect(screen.getByRole("button", { name: "Cerrar inspección" })).toBeDisabled();
    expect(screen.getByText("Completa y guarda el registro antes de cerrar la inspección.")).toBeVisible();
    expect(screen.getByText("En curso", { exact: true })).toBeVisible();
    expect(screen.queryByText("RETENIDO")).not.toBeInTheDocument();
  });

  it("marca como inválida una cantidad fraccionaria y no guarda el registro", async () => {
    editor(initial);
    const user = userEvent.setup();
    await user.click(screen.getByRole("button", { name: "Agregar defecto" }));
    await user.selectOptions(screen.getByLabelText("Categoría"), "FRENOS");
    await user.selectOptions(screen.getByLabelText("Subcategoría"), "DISCOS");
    await user.type(screen.getByLabelText("Descripción"), "Desgaste");
    const quantity = screen.getByRole("spinbutton", { name: "Cantidad" });
    fireEvent.change(quantity, { target: { value: "1.5" } });
    await user.click(screen.getByRole("button", { name: "Guardar registro" }));
    expect(quantity).toHaveAttribute("aria-invalid", "true");
    expect(screen.getByRole("button", { name: "Cerrar inspección" })).toBeDisabled();
    expect(save).not.toHaveBeenCalled();
  });

  it("pide confirmación, ejecuta un solo cierre y bloquea ediciones tras un conflicto", async () => {
    const result = Promise.withResolvers<InspectionActionResult>();
    close.mockReturnValue(result.promise);
    editor(initial);
    const user = userEvent.setup();
    await user.tab();
    await user.tab();
    await user.tab();
    expect(screen.getByRole("button", { name: "Cerrar inspección" })).toHaveFocus();
    await user.keyboard("{Enter}");
    const dialog = screen.getByRole("dialog", { name: "Confirmar resultado" });
    expect(screen.getByRole("button", { name: "Cerrar inspección" })).toBeEnabled();
    expect(close).not.toHaveBeenCalled();
    const confirm = within(dialog).getByRole("button", { name: "Confirmar cierre" });
    act(() => {
      fireEvent.click(confirm);
      fireEvent.click(confirm);
    });
    expect(close).toHaveBeenCalledExactlyOnceWith(id, initial.version);
    await act(async () => { result.resolve({ message: "El estado cambió.", conflict: true }); });
    expect(screen.getByText("El estado cambió.")).toBeVisible();
    expect(screen.getByRole("button", { name: "Guardar registro" })).toBeDisabled();
    await user.click(screen.getByRole("button", { name: "Cargar la última versión" }));
    expect(refresh).toHaveBeenCalledOnce();
  });

  it("muestra todos los defectos guardados y todas las categorías disponibles en el resumen", () => {
    const nineCategories = [
      "ALUMBRADO", "CHASIS", "DIRECCION", "EMISIONES", "FRENOS",
      "IDENTIFICACION", "NEUMATICOS", "SEGURIDAD", "SUSPENSION",
    ].map((nombre, index) => ({ id: `20000000-0000-4000-8000-00000000000${index}`, nombre, padreId: null }));
    render(
      <InspectionEditor
        initial={{
          ...initial,
          defectos: [
            { categoria: "ALUMBRADO", subcategoria: "FAROS", descripcion: "Faro izquierdo fundido", severidad: "Leve", cantidad: 1 },
          ],
        }}
        categories={nineCategories}
        subcategories={[]}
      />,
    );
    const summary = screen.getByRole("heading", { name: "Resumen de inspección" }).parentElement!;
    expect(within(summary).getByText("Defectos guardados (1)")).toBeVisible();
    expect(within(summary).getByText("ALUMBRADO · FAROS")).toBeVisible();
    expect(within(summary).getByText("Faro izquierdo fundido")).toBeVisible();
    expect(within(summary).getByText("Cantidad: 1")).toBeVisible();
    expect(within(summary).getByText("Categorías disponibles (9)")).toBeVisible();
    for (const cat of nineCategories) {
      expect(within(summary).getByText(cat.nombre)).toBeVisible();
    }
  });
});
