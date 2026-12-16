import { connection } from "next/server";
import { autoCheckApi } from "@/shared/api/server";
import { bffResponse } from "@/shared/http/bff";

export async function GET(request: Request) {
  await connection();
  try {
    if (await autoCheckApi().isReady(request.signal)) {
      return bffResponse(200, { status: "ready" });
    }
  } catch {
    // Internal configuration and upstream error details stay on the server.
  }
  return bffResponse(503, { status: "unavailable" });
}
