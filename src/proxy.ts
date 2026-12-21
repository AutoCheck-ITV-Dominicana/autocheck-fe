import { NextResponse, type NextRequest } from "next/server";
import { receiveRecoveryLink, recoveryToken } from "@/features/identity/recovery-link";

export function proxy(request: NextRequest) {
  const token = recoveryToken(request.nextUrl.searchParams);
  return request.method === "GET" && token !== null ? receiveRecoveryLink(token, request.nextUrl.origin) : NextResponse.next();
}

export const config = { matcher: "/restablecimiento" };
