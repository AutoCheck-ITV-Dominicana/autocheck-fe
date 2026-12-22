import type { NextRequest } from "next/server";
import { refreshRejectedHeader } from "@/features/identity/bff-client";
import { loginSchema, recoverySchema, registrationSchema, changePasswordSchema, resetSubmissionSchema } from "@/features/identity/schemas";
import { acceptsMail } from "@/features/identity/mail-domain";
import { confirmationPath, emailProvider } from "@/features/identity/supabase-email";
import { authCode, authFieldErrors } from "@/features/identity/auth-feedback";
import { viewProfile } from "@/features/identity/profile";
import { recoveryCookie, recoveryProof, setRecoveryCookie } from "@/features/identity/recovery-link";
import type { Problem } from "@/shared/api/contract.generated";
import { backendSession, directPasswordChangeEnabled, RefreshRejected } from "@/features/identity/session-server";
import { autoCheckApi } from "@/shared/api/server";
import { bffResponse, boundedJson, isJsonRequest, sameOrigin } from "@/shared/http/bff";

function relay(result: { status: number; headers: Parameters<typeof bffResponse>[2] } & (
  { ok: true; body: unknown } | { ok: false; error: unknown }
)) {
  return bffResponse(result.status, result.ok ? result.body : result.error, result.headers,
    result.ok ? undefined : "application/problem+json");
}

function relayAuth(result: { status: number; headers: Parameters<typeof bffResponse>[2] } & (
  { ok: true; body: unknown } | { ok: false; error: Problem | null }
)) {
  if (result.ok) return bffResponse(result.status, result.body);
  const codigo = authCode(result.error?.codigo);
  const errors = authFieldErrors(codigo, result.error?.errors);
  return bffResponse(result.status, { codigo, errors },
    { retryAfter: result.headers?.retryAfter ?? null, location: null, contentDisposition: null }, "application/problem+json");
}

export async function POST(request: NextRequest, context: RouteContext<"/api/session/[action]">) {
  if (!sameOrigin(request)) return bffResponse(403);
  const { action } = await context.params;
  const session = backendSession(request.cookies);
  const { signal } = request;
  const bodyActions = ["login", "registro", "reenviar", "recuperacion", "restablecimiento", "cambio-directo"];
  let body: unknown;
  if (bodyActions.includes(action)) {
    if (!isJsonRequest(request)) return bffResponse(415);
    try {
      body = await boundedJson(request);
    } catch {
      return bffResponse(400);
    }
  }

  function respondProfile(profile: Awaited<ReturnType<typeof session.profile>>, login = false) {
    if (profile.state === "active") return session.commit(bffResponse(200, profile.perfil));
    if ("result" in profile && profile.result) return session.commit(login ? relayAuth(profile.result) : relay(profile.result));
    return session.commit(bffResponse(profile.state === "denied" ? 403 : 401));
  }

  try {
    switch (action) {
      case "perfil":
        // POST at the BFF because cookies may rotate. AutoCheck sees only GET and, if needed, refresh.
        return respondProfile(await session.profile(true, signal));
      case "login": {
        const parsed = loginSchema.safeParse(body);
        if (!parsed.success) return bffResponse(400);
        const result = await autoCheckApi().request("POST /api/auth/login", { body: parsed.data }, { signal });
        if (!result.ok) return relayAuth(result);
        session.establish(result.body);
        return respondProfile(await session.profile(false, signal), true);
      }
      case "registro": {
        const parsed = registrationSchema.safeParse(body);
        if (!parsed.success) return bffResponse(400);
        if (!await acceptsMail(parsed.data.correo.split("@")[1])) {
          return bffResponse(422, { codigo: "CORREO_MX_INVALIDO" }, undefined, "application/problem+json");
        }
        const result = await autoCheckApi().request("POST /api/auth/registro", { body: parsed.data }, { signal });
        if (!result.ok && result.error?.codigo === "SOLICITUD_INVALIDA"
          && result.error.detail === "El dominio del correo no admite mensajes.") {
          return bffResponse(result.status, { codigo: "CORREO_MX_INVALIDO" }, undefined, "application/problem+json");
        }
        return relayAuth(result);
      }
      case "reenviar": {
        const parsed = recoverySchema.safeParse(body);
        if (!parsed.success) return bffResponse(400);
        const emailRedirectTo = new URL(confirmationPath, process.env.AUTOCHECK_APP_ORIGIN || request.nextUrl.origin).href;
        const { error } = await emailProvider().resend({
          type: "signup", email: parsed.data.correo, options: { emailRedirectTo },
        });
        if (!error || error.code === "user_not_found" || error.code === "email_already_confirmed") return bffResponse(204);
        if (error.status === 429) return bffResponse(429);
        if (error.code === "email_address_invalid" || error.code === "validation_failed") {
          return bffResponse(422, { codigo: "CORREO_INVALIDO" }, undefined, "application/problem+json");
        }
        return bffResponse(503);
      }
      case "recuperacion": {
        const parsed = recoverySchema.safeParse(body);
        if (!parsed.success) return bffResponse(400);
        return relayAuth(await autoCheckApi().request("POST /api/auth/recuperacion", { body: parsed.data }, { signal }));
      }
      case "cambio-directo": {
        if (!directPasswordChangeEnabled()) return bffResponse(503);
        const parsed = changePasswordSchema.safeParse(body);
        if (!parsed.success) return bffResponse(400);
        const profile = await session.profile(true, signal);
        if (profile.state !== "active") return respondProfile(profile, true);
        if (profile.perfil.rol !== "Ciudadano") return session.commit(bffResponse(403));
        const result = await session.api(false).request("POST /api/auth/cambio-contrasena", { body: parsed.data }, { signal });
        if (result.ok) session.clear();
        return session.commit(result.status === 404 ? bffResponse(503) : relayAuth(result));
      }
      case "cambiar-contrasena": {
        if (!session.access()) return bffResponse(401);
        const profile = await session.api(true).request("GET /api/usuarios/me", {}, { signal });
        if (!profile.ok) return session.commit(relayAuth(profile));
        if (viewProfile(profile.body)?.rol !== "Ciudadano") return session.commit(bffResponse(403));
        const result = await autoCheckApi().request("POST /api/auth/recuperacion",
          { body: { correo: profile.body.correo } }, { signal });
        return session.commit(result.ok ? bffResponse(204) : relayAuth(result));
      }
      case "restablecimiento": {
        const parsed = resetSubmissionSchema.safeParse(body);
        if (!parsed.success) return bffResponse(400);
        const proof = recoveryProof(request.cookies.get(recoveryCookie)?.value);
        if (!proof || proof.flow !== parsed.data.flow) {
          return bffResponse(401, { codigo: "RECUPERACION_INVALIDA" }, undefined, "application/problem+json");
        }
        const result = await autoCheckApi().request("POST /api/auth/restablecimiento", {
          body: { token: proof.token, nuevaContrasena: parsed.data.nuevaContrasena },
        }, { signal });
        if (result.ok) session.clear();
        const response = session.commit(relayAuth(result));
        if (result.ok || result.status === 401) setRecoveryCookie(response);
        return response;
      }
      case "logout": {
        try {
          const initialAccess = session.access();
          const profile = await session.profile(true, signal);
          if (!initialAccess && profile.state === "anonymous") {
            session.clear();
            return session.commit(bffResponse(204));
          }
          const result = await autoCheckApi({ token: () => session.access() ?? initialAccess })
            .request("POST /api/auth/logout", {}, { signal, refresh: false });
          session.clear();
          return session.commit(relay(result));
        } catch (error) {
          session.clear();
          throw error;
        }
      }
      case "actividad": {
        if (!session.access()) return bffResponse(401);
        const result = await session.api(true).request("POST /api/auth/actividad", {}, { signal });
        // An activity response can arrive after a newer sign-in has set cookies.
        if (!result.ok && result.kind === "application-session") return relay(result);
        return session.commit(relay(result));
      }
      case "realtime": {
        if (process.env.NEXT_PUBLIC_SUPABASE_REALTIME_PRIVATE !== "true") return bffResponse(404);
        const profile = await session.profile(true, signal);
        if (profile.state !== "active") return respondProfile(profile);
        return session.commit(bffResponse(200, { accessToken: session.access() }));
      }
      default: return bffResponse(404);
    }
  } catch (error) {
    if (error instanceof RefreshRejected) {
      const response = action === "cambio-directo" || action === "cambiar-contrasena"
        ? relayAuth(error.result) : relay(error.result);
      if (error.result.kind === "application-session") response.headers.set(refreshRejectedHeader, "1");
      return session.commit(response);
    }
    return session.commit(bffResponse(503));
  }
}
