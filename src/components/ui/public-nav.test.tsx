import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { PublicNav } from "./public-nav";

describe("PublicNav", () => {
  it("mueve el indicador activo al pulsar Centros, Preguntas frecuentes, Contacto e Inicio", () => {
    const scrollToSpy = vi.spyOn(window, "scrollTo").mockImplementation(() => {});

    render(<PublicNav />);

    const inicio = screen.getByRole("link", { name: "Inicio" });
    const centros = screen.getByRole("link", { name: "Centros" });
    const preguntas = screen.getByRole("link", { name: "Preguntas frecuentes" });
    const contacto = screen.getByRole("link", { name: "Contacto" });

    expect(inicio).toHaveAttribute("aria-current", "page");
    expect(centros).not.toHaveAttribute("aria-current");

    fireEvent.click(centros);
    expect(centros).toHaveAttribute("aria-current", "location");
    expect(inicio).not.toHaveAttribute("aria-current");

    fireEvent.click(preguntas);
    expect(preguntas).toHaveAttribute("aria-current", "location");
    expect(centros).not.toHaveAttribute("aria-current");

    fireEvent.click(contacto);
    expect(contacto).toHaveAttribute("aria-current", "location");
    expect(preguntas).not.toHaveAttribute("aria-current");

    fireEvent.click(inicio);
    expect(inicio).toHaveAttribute("aria-current", "page");
    expect(contacto).not.toHaveAttribute("aria-current");
    expect(scrollToSpy).toHaveBeenCalledWith({ top: 0, behavior: "smooth" });

    scrollToSpy.mockRestore();
  });
});
