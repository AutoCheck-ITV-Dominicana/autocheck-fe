import type { NextRequest } from "next/server";
import { z } from "zod";
import { backendSession, RefreshRejected } from "@/features/identity/session-server";
import { MAX_PHOTO_REQUEST_BYTES, normalizeVehiclePhoto } from "@/features/vehicles/photo-input";
import { checkPhotoOwner } from "@/features/vehicles/photo-owner";
import { deleteVehiclePhoto, saveVehiclePhoto } from "@/features/vehicles/photo-store";
import { uuid } from "@/shared/forms/portal-input";
import { bffResponse, boundedJson, isJsonRequest, sameOrigin } from "@/shared/http/bff";

const routeParams = z.object({ id: uuid });

async function authorizeVehicleOwner(request: NextRequest, vehicleId: string) {
  const session = backendSession(request.cookies);
  if (!session.access()) return { session, allowed: false as const, response: bffResponse(401) };
  try {
    const api = session.api(true);
    const result = await api.request(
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
    if (result.body.id !== vehicleId) {
      return { session, allowed: false as const, response: session.commit(bffResponse(403)) };
    }
    const owner = await checkPhotoOwner(result.body, input =>
      api.request("GET /api/vehiculos", input, { signal: request.signal }));
    if (!owner.owned) {
      const failure = owner.failure;
      const response = failure
        ? bffResponse(failure.status, failure.error, failure.headers, "application/problem+json")
        : bffResponse(403);
      return { session, allowed: false as const, response: session.commit(response) };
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
  const vehicleId = parsedId.data.id.toLowerCase();
  const auth = await authorizeVehicleOwner(request, vehicleId);
  if (!auth.allowed) return auth.response;

  let body: unknown;
  try {
    if (!isJsonRequest(request)) throw new SyntaxError();
    body = await boundedJson(request, request.signal, MAX_PHOTO_REQUEST_BYTES);
  } catch {
    return auth.session.commit(bffResponse(400, { detalle: "Cuerpo JSON no válido o demasiado grande." }));
  }

  const dataUrl = await normalizeVehiclePhoto(body);
  if (!dataUrl) {
    return auth.session.commit(bffResponse(400, { detalle: "Usa una imagen JPG, PNG o WebP válida de hasta 650 KiB." }));
  }

  try {
    await saveVehiclePhoto(vehicleId, dataUrl);
    return auth.session.commit(bffResponse(200, { id: vehicleId, dataUrl }));
  } catch {
    return auth.session.commit(bffResponse(503));
  }
}

export async function DELETE(request: NextRequest, { params }: RouteContext<"/api/vehiculos/[id]/foto">) {
  if (!sameOrigin(request)) return bffResponse(403);
  const parsedId = routeParams.safeParse(await params);
  if (!parsedId.success) return bffResponse(400);

  const vehicleId = parsedId.data.id.toLowerCase();
  const auth = await authorizeVehicleOwner(request, vehicleId);
  if (!auth.allowed) return auth.response;

  try {
    await deleteVehiclePhoto(vehicleId);
    return auth.session.commit(bffResponse(200, { id: vehicleId, removed: true }));
  } catch {
    return auth.session.commit(bffResponse(503));
  }
}
