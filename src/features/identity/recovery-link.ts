import { NextResponse } from "next/server";

const secure = process.env.NODE_ENV === "production";
export const recoveryCookie = secure ? "__Host-autocheck-recovery" : "autocheck-recovery";

export function recoveryToken(params: URLSearchParams) {
  return params.get("token_hash") ?? params.get("TokenHash") ?? params.get("token");
}

function validRecoveryToken(token: string | null | undefined): token is string {
  return typeof token === "string" && /^[!-~]{1,512}$/.test(token);
}

export function recoveryProof(cookie: string | undefined) {
  const flow = cookie?.slice(0, 36);
  const token = cookie?.slice(37);
  if (!flow || cookie?.[36] !== "." || !validRecoveryToken(token)) return undefined;
  return { flow, token };
}

export function setRecoveryCookie(response: NextResponse, token?: string) {
  response.cookies.set(recoveryCookie, token ? crypto.randomUUID() + "." + token : "", {
    httpOnly: true, secure, sameSite: "lax", path: "/", maxAge: token ? 15 * 60 : 0,
  });
}

export function receiveRecoveryLink(token: string | null, origin: string) {
  const valid = validRecoveryToken(token);
  const response = new NextResponse(null, {
    status: 303,
    headers: {
      Location: new URL(valid ? "/restablecimiento" : "/restablecimiento?estado=invalido",
        process.env.AUTOCHECK_APP_ORIGIN || origin).href,
      "Cache-Control": "no-store",
      "Referrer-Policy": "no-referrer",
    },
  });
  setRecoveryCookie(response, valid ? token : undefined);
  return response;
}
