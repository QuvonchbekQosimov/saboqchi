import { NextRequest, NextResponse } from "next/server";

export async function proxy(request: NextRequest) {
  const session = request.cookies.get("saboqchi_account");
  if (session) {
    const backend = process.env.SABOQCHI_BACKEND_ORIGIN || "http://127.0.0.1:8051";
    try {
      const response = await fetch(new URL("/api/auth/session", backend), {
        headers: { Cookie: "saboqchi_account=" + session.value },
        cache: "no-store",
        signal: AbortSignal.timeout(3500),
      });
      if (!response.ok) throw new Error("Account service unavailable");
      if ((await response.json()).account?.id) return NextResponse.next();
    } catch {
      return new NextResponse("Hisob xizmatiga ulanib bo‘lmadi. Qayta urinib ko‘ring.", {
        status: 503, headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "no-store" },
      });
    }
  }
  const next = request.nextUrl.pathname + request.nextUrl.search;
  const login=new URL("/login",request.url);
  login.searchParams.set("next",next);
  const response=NextResponse.redirect(login);
  response.headers.set("Cache-Control","no-store");
  return response;
}

export const config = { matcher: ["/ozlashtirish", "/hisob", "/ish-xonasi"] };
