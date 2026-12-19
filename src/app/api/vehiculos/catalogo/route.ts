import type { NextRequest } from "next/server";
import { z } from "zod";
import { backendSession, RefreshRejected } from "@/features/identity/session-server";
import { bffResponse } from "@/shared/http/bff";

const query = z.object({
  tipo: z.enum(["marcas", "modelos"]),
  padreId: z.guid().optional(),
  q: z.string().max(80),
  pagina: z.coerce.number().int().min(1).max(500000),
}).refine(({ tipo, padreId }) => (tipo === "modelos") === Boolean(padreId));

export async function GET(request: NextRequest) {
  const params = request.nextUrl.searchParams;
  const parsed = query.safeParse({
    tipo: params.get("tipo"), padreId: params.get("padreId") ?? undefined,
    q: params.get("q") ?? "", pagina: params.get("pagina") ?? 1,
  });
  if (!parsed.success) return bffResponse(400);
  const session = backendSession(request.cookies);
  if (!session.access()) return bffResponse(401);

  try {
    const { tipo, ...filters } = parsed.data;
    const result = await session.api(true).request("GET /api/catalogos/{tipo}", {
      params: { tipo },
      query: { ...filters, tamano: 20, ...(tipo === "marcas" && !filters.q ? { orden: "frecuencia", direccion: "desc" } : {}) },
    }, { signal: request.signal });
    return session.commit(bffResponse(
      result.status, result.ok ? result.body : result.error, result.headers,
      result.ok ? undefined : "application/problem+json",
    ));
  } catch (error) {
    if (error instanceof RefreshRejected) {
      return session.commit(bffResponse(error.result.status, error.result.error, error.result.headers, "application/problem+json"));
    }
    return session.commit(bffResponse(503));
  }
}
