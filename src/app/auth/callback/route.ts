import type { NextRequest } from "next/server";
import { receiveRecoveryLink, recoveryToken } from "@/features/identity/recovery-link";
import { GET as confirmEmail } from "../confirmar-correo/route";

export function GET(request: NextRequest) {
  const params = request.nextUrl.searchParams;
  return params.get("type") === "recovery" ? receiveRecoveryLink(recoveryToken(params), request.nextUrl.origin) : confirmEmail(request);
}
