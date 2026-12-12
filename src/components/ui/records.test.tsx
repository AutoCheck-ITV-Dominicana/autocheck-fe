import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { Pager } from "./records";

describe("Pager", () => {
  it("conserva los filtros, descarta el cursor al retroceder y trata el cursor como opaco", () => {
    render(<Pager path="/historial" page={2} filters={{ estado: "CERRADA", cursor: "anterior" }} cursor="a+/=" />);
    const previous = new URL(screen.getByRole<HTMLAnchorElement>("link", { name: "Anterior" }).href);
    const next = new URL(screen.getByRole<HTMLAnchorElement>("link", { name: "Siguiente" }).href);
    expect([...previous.searchParams]).toEqual([["estado", "CERRADA"], ["pagina", "1"]]);
    expect(next.searchParams.get("cursor")).toBe("a+/=");
    expect(next.searchParams.get("pagina")).toBe("3");
    expect(screen.getByText("Página 2")).toHaveAttribute("aria-current", "page");
  });

  it("solo incluye enlaces cuando es posible avanzar o retroceder", () => {
    const { rerender } = render(<Pager path="/historial" page={1} />);
    expect(screen.queryAllByRole("link")).toHaveLength(0);
    rerender(<Pager path="/historial" page={500000} cursor="siguiente" />);
    expect(screen.getAllByRole("link")).toHaveLength(1);
    expect(screen.getByText("Siguiente")).toHaveAttribute("aria-disabled", "true");
  });
});
