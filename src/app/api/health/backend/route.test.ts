/** @vitest-environment node */
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { GET } from "./route";

vi.mock("next/server", { spy: true });

const api = "https://autocheck-api.example.invalid";
const probe = () => GET(new Request("https://autocheck.example.invalid/api/health/backend"));

beforeEach(async () => {
  const { connection } = await import("next/server");
  vi.mocked(connection).mockResolvedValue();
  vi.stubEnv("AUTOCHECK_API_URL", api);
  vi.stubEnv("AUTOCHECK_API_TIMEOUT_MS", undefined);
  vi.stubEnv("VERCEL", "1");
});

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

it("comprueba el backend configurado sin enviar credenciales ni cachear", async () => {
  const fetcher = vi.fn<typeof fetch>().mockResolvedValue(Response.json({ status: "Ready" }));
  vi.stubGlobal("fetch", fetcher);
  const response = await probe();
  expect(response.status).toBe(200);
  expect(response.headers.get("cache-control")).toBe("no-store");
  expect(await response.json()).toEqual({ status: "ready" });
  expect(fetcher).toHaveBeenCalledExactlyOnceWith(new URL("/health/ready", api), {
    cache: "no-store", redirect: "error", signal: expect.any(AbortSignal),
  });
});

it.each([undefined, "not-a-url", "http://autocheck-api.example.invalid", api + "/api"])(
  "rechaza el origen de despliegue inválido %s antes de hacer fetch",
  async (origin) => {
    vi.stubEnv("AUTOCHECK_API_URL", origin);
    const fetcher = vi.fn();
    vi.stubGlobal("fetch", fetcher);
    expect((await probe()).status).toBe(503);
    expect(fetcher).not.toHaveBeenCalled();
  },
);

it.each([
  ["error de Azure", () => new Response("internal host details", { status: 503 })],
  ["respuesta de otro servicio", () => Response.json({ status: "Healthy" })],
  ["página de Azure", () => new Response("<html>deployment</html>")],
] as const)("devuelve un 503 genérico para %s", async (_label, upstream) => {
  vi.stubGlobal("fetch", vi.fn().mockResolvedValue(upstream()));
  const response = await probe();
  expect(response.status).toBe(503);
  expect(await response.json()).toEqual({ status: "unavailable" });
});

it("cancela la consulta cuando vence el presupuesto HTTP", async () => {
  vi.useFakeTimers();
  vi.stubEnv("AUTOCHECK_API_TIMEOUT_MS", "20");
  const fetcher = vi.fn<typeof fetch>().mockImplementation(() => new Promise(() => {}));
  vi.stubGlobal("fetch", fetcher);

  const pending = probe();
  await vi.advanceTimersByTimeAsync(20);
  expect((await pending).status).toBe(503);
  expect(fetcher.mock.calls[0][1]?.signal?.aborted).toBe(true);
});
