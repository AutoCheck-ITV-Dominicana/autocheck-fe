/** @vitest-environment node */
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { GET } from "./route";

vi.mock("next/server", { spy: true });

const api = "https://autocheck-api.example.invalid";
const probe = () => GET(new Request("https://autocheck.example.invalid/api/health/backend?url=http://evil.invalid", { headers: { Authorization: "Bearer test-only", Cookie: "session=test-only" } }));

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

it.each([api, "HTTPS://autocheck-api.example.invalid/", "  " + api + "  "])("comprueba el backend configurado sin enviar credenciales ni cachear (%s)", async (origin) => {
  vi.stubEnv("AUTOCHECK_API_URL", origin);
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

it.each([undefined, "not-a-url", "http://autocheck-api.example.invalid", api + "/api", api + "?x=1", api + "#fragment", "https://user:password@autocheck-api.example.invalid"])(
  "rechaza el origen de despliegue inválido %s antes de hacer fetch",
  async (origin) => {
    vi.stubEnv("AUTOCHECK_API_URL", origin);
    const fetcher = vi.fn();
    vi.stubGlobal("fetch", fetcher);
    const response = await probe();
    expect(response.status).toBe(503);
    expect(response.headers.get("cache-control")).toBe("no-store");
    expect(await response.json()).toEqual({ status: "unavailable" });
    expect(fetcher).not.toHaveBeenCalled();
  },
);

it.each([
  ["error de Azure", () => new Response("internal host details", { status: 503 })],
  ["respuesta de otro servicio", () => Response.json({ status: "Healthy" })],
  ["página de Azure", () => new Response("<html>deployment</html>")],
  ["estado inesperado", () => Response.json({ status: "Ready" }, { status: 201 })],
  ["JSON sin tipo de medio", () => new Response(JSON.stringify({ status: "Ready" }))],
  ["JSON nulo", () => Response.json(null)],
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

it("oculta errores de red y conserva no-store", async () => {
  vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new Error("internal host details")));
  const response = await probe();
  expect(response.status).toBe(503);
  expect(response.headers.get("cache-control")).toBe("no-store");
  expect(await response.json()).toEqual({ status: "unavailable" });
});

it("permite HTTP para el doble local fuera de Vercel", async () => {
  vi.stubEnv("VERCEL", undefined);
  vi.stubEnv("NODE_ENV", "production");
  vi.stubEnv("AUTOCHECK_API_URL", "http://127.0.0.1:3401/");
  const fetcher = vi.fn().mockResolvedValue(Response.json({ status: "Ready" }));
  vi.stubGlobal("fetch", fetcher);
  expect((await probe()).status).toBe(200);
  expect(fetcher).toHaveBeenCalledWith(new URL("http://127.0.0.1:3401/health/ready"), expect.anything());
});

it("rechaza HTTP remoto en producción aunque VERCEL no se exponga", async () => {
  vi.stubEnv("VERCEL", undefined);
  vi.stubEnv("NODE_ENV", "production");
  vi.stubEnv("AUTOCHECK_API_URL", "http://autocheck-api.example.invalid");
  const fetcher = vi.fn();
  vi.stubGlobal("fetch", fetcher);
  expect((await probe()).status).toBe(503);
  expect(fetcher).not.toHaveBeenCalled();
});

it("permite el servicio aislado de Compose en modo full-stack", async () => {
  vi.stubEnv("VERCEL", undefined);
  vi.stubEnv("NODE_ENV", "production");
  vi.stubEnv("AUTOCHECK_E2E_FULLSTACK", "1");
  vi.stubEnv("AUTOCHECK_API_URL", "http://postgres:8080");
  const fetcher = vi.fn().mockResolvedValue(Response.json({ status: "Ready" }));
  vi.stubGlobal("fetch", fetcher);
  expect((await probe()).status).toBe(200);
  expect(fetcher).toHaveBeenCalledWith(new URL("http://postgres:8080/health/ready"), expect.anything());
});
