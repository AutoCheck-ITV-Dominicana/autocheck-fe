import { NextResponse, type NextRequest } from "next/server";
import { emailProvider } from "@/features/identity/supabase-email";

export async function GET(request: NextRequest) {
  const params = request.nextUrl.searchParams;
  const token = params.get("token_hash");
  const type = params.get("type");
  let state = "invalido";
  if (token && token.length <= 8192 && (type === "email" || type === "signup")) {
    try {
      const { error, data } = await emailProvider().verifyOtp({ token_hash: token, type });
      if (!error && data.user?.email_confirmed_at) state = "confirmado";
      if (error && (!error.status || error.status === 429 || error.status >= 500)) state = "no-disponible";
    } catch {
      state = "no-disponible";
    }
  }
  return new NextResponse(null, {
    status: 303,
    headers: { Location: "/verificar-correo?estado=" + state, "Cache-Control": "no-store", "Referrer-Policy": "no-referrer" },
  });
}
