import type { NextRequest } from "next/server";
import { z } from "zod";
import { backendSession, RefreshRejected } from "@/features/identity/session-server";
import { deleteVehiclePhoto, saveVehiclePhoto, vehiclePhotoInput } from "@/features/vehicles/photo-store";
import { bffResponse, sameOrigin } from "@/shared/http/bff";

const routeParams = z.object({ id: z.guid() });

async function authorizeVehicleOwner(request: NextRequest, vehicleId: string) {
  const session = backendSession(request.cookies);
  if (!session.access()) return { session, allowed: false as const, response: bffResponse(401) };
  try {
    const result = await session.api(true).request(
      "GET /api/vehiculos/{id}",
      { params: { id: vehicleId } },
      { signal: request.signal },
    );
    if (!result.ok) {
      return {
        session,
        allowed: false as const,
        response: session.commit(bffResponse(result.status, result.error, result.headers, "application/problem+json")),
      };
    }
    return { session, allowed: true as const };
  } catch (error) {
    if (error instanceof RefreshRejected) {
      return {
        session,
        allowed: false as const,
        response: session.commit(bffResponse(error.result.status, error.result.error, error.result.headers, "application/problem+json")),
      };
    }
    return { session, allowed: false as const, response: session.commit(bffResponse(503)) };
  }
}

export async function PUT(request: NextRequest, { params }: RouteContext<"/api/vehiculos/[id]/foto">) {
  if (!sameOrigin(request)) return bffResponse(403);
  const parsedId = routeParams.safeParse(await params);
  if (!parsedId.success) return bffResponse(400);

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return bffResponse(400, { detalle: "Cuerpo JSON no válido." });
  }

  const parsedBody = vehiclePhotoInput.safeParse(body);
  if (!parsedBody.success) {
    return bffResponse(400, { detalle: parsedBody.error.issues[0]?.message ?? "Imagen no válida." });
  }

  const auth = await authorizeVehicleOwner(request, parsedId.data.id);
  if (!auth.allowed) return auth.response;

  await saveVehiclePhoto(parsedId.data.id, parsedBody.data.dataUrl);
  return auth.session.commit(bffResponse(200, { id: parsedId.data.id, dataUrl: parsedBody.data.dataUrl }));
}

export async function DELETE(request: NextRequest, { params }: RouteContext<"/api/vehiculos/[id]/foto">) {
  if (!sameOrigin(request)) return bffResponse(403);
  const parsedId = routeParams.safeParse(await params);
  if (!parsedId.success) return bffResponse(400);

  const auth = await authorizeVehicleOwner(request, parsedId.data.id);
  if (!auth.allowed) return auth.response;

  await deleteVehiclePhoto(parsedId.data.id);
  return auth.session.commit(bffResponse(200, { id: parsedId.data.id, removed: true }));
}
