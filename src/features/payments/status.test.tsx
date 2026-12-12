import { act, cleanup, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import type { Pago } from "@/shared/api/contract.generated";
import { PaymentStatus } from "./status";
import { citizenRequest } from "./client";

vi.mock("next/navigation", () => ({ useRouter: () => ({ replace: vi.fn() }) }));
vi.mock("./client", async (importOriginal) => ({
  ...await importOriginal<typeof import("./client")>(),
  citizenRequest: vi.fn(),
}));

const id = "10000000-0000-4000-8000-000000000001";
const start = new Date("2026-11-29T12:00:00.000Z");
const expires = new Date(start.getTime() + 300_000).toISOString();
const payment: Pago = {
  intentoId: id, retencionId: id, estado: "PENDIENTE", expiraUtc: expires,
  citaId: null, reversionId: null, monto: 1000, moneda: "DOP", siguienteAccion: null,
};

afterEach(() => {
  cleanup();
  vi.resetAllMocks();
  vi.useRealTimers();
});

it("consulta al llegar a 300 segundos y presenta la decisión del servidor", async () => {
  vi.useFakeTimers({ now: start.getTime() + 299_000 });
  vi.mocked(citizenRequest).mockResolvedValue({ ...payment, estado: "VENCIDO" });
  render(<PaymentStatus actor={id} initial={payment} />);
  await act(() => vi.advanceTimersByTimeAsync(1));
  expect(screen.getByRole("timer")).toHaveTextContent("0:01");
  expect(citizenRequest).not.toHaveBeenCalled();
  await act(() => vi.advanceTimersByTimeAsync(999));
  expect(screen.getByText("La retención venció. Elige otro horario.")).toBeVisible();
  expect(citizenRequest).toHaveBeenCalledTimes(1);
  await act(() => vi.advanceTimersByTimeAsync(1000));
  expect(citizenRequest).toHaveBeenCalledTimes(1);
});

it("detiene la consulta automática si el servidor sigue pendiente al vencimiento", async () => {
  vi.useFakeTimers({ now: start.getTime() + 299_000 });
  vi.mocked(citizenRequest).mockResolvedValue(payment);
  render(<PaymentStatus actor={id} initial={payment} />);
  await act(() => vi.advanceTimersByTimeAsync(2000));
  expect(screen.getByText("Esperando el estado final del pago")).toBeVisible();
  expect(screen.getByRole("button", { name: "Consultar estado" })).toBeEnabled();
  expect(citizenRequest).toHaveBeenCalledTimes(1);
});

it("reconcilia en el vencimiento si hay una consulta anterior en curso", async () => {
  vi.useFakeTimers({ now: start.getTime() + 297_000 });
  let previousSignal: AbortSignal | undefined;
  let resolvePrevious: ((value: Pago) => void) | undefined;
  vi.mocked(citizenRequest)
    .mockImplementationOnce((_command, signal) => {
      previousSignal = signal;
      return new Promise((resolve) => { resolvePrevious = resolve; });
    })
    .mockResolvedValueOnce({ ...payment, estado: "REVERTIDO", reversionId: id });
  render(<PaymentStatus actor={id} initial={payment} />);
  await act(() => vi.advanceTimersByTimeAsync(2000));
  expect(citizenRequest).toHaveBeenCalledTimes(1);
  expect(previousSignal?.aborted).toBe(false);
  await act(() => vi.advanceTimersByTimeAsync(1000));
  expect(previousSignal?.aborted).toBe(true);
  await act(() => { resolvePrevious?.(payment); });
  expect(screen.getByText("El pago simulado fue revertido. Elige otro horario.")).toBeVisible();
  expect(screen.queryByText("Cita confirmada")).not.toBeInTheDocument();
  expect(citizenRequest).toHaveBeenCalledTimes(2);
});

it("consulta tras recargar a 301 segundos sin renovar el intento", async () => {
  vi.useFakeTimers({ now: start.getTime() + 301_000 });
  vi.mocked(citizenRequest).mockResolvedValue({ ...payment, estado: "VENCIDO" });
  render(<PaymentStatus actor={id} initial={payment} />);
  await act(() => vi.advanceTimersByTimeAsync(1));
  expect(screen.getByText("La retención venció. Elige otro horario.")).toBeVisible();
  expect(citizenRequest).toHaveBeenCalledExactlyOnceWith({ action: "payment", id }, expect.any(AbortSignal));
});

it("un abandono deja el pago sin completar y la confirmación sin activar", () => {
  render(<PaymentStatus actor={id} initial={{ ...payment, estado: "ABANDONADO" }} />);
  expect(screen.getByText("Pago simulado", { exact: true }).closest("li")).toHaveAttribute("aria-current", "step");
  expect(screen.getByText("Confirmación").closest("li")).not.toHaveAttribute("aria-current");
});
