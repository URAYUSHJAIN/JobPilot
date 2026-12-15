import { NextResponse, type NextRequest } from "next/server";
import { SESSION_COOKIE, verifySessionToken } from "@/lib/auth";

const PUBLIC_PATHS = ["/login", "/api/login"];

export async function proxy(req: NextRequest) {
  const { pathname } = req.nextUrl;
  if (PUBLIC_PATHS.includes(pathname)) return NextResponse.next();

  const password = process.env.APP_PASSWORD ?? "";
  if (!password) {
    return new NextResponse(
      "JobPilot is locked: APP_PASSWORD is not set. Add APP_PASSWORD=<your password> to .env.local and restart `npm run dev`.",
      { status: 503, headers: { "content-type": "text/plain; charset=utf-8" } },
    );
  }

  const ok = await verifySessionToken(req.cookies.get(SESSION_COOKIE)?.value, password);
  if (ok) return NextResponse.next();

  if (pathname.startsWith("/api/")) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }
  const url = req.nextUrl.clone();
  url.pathname = "/login";
  url.search = "";
  return NextResponse.redirect(url);
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico).*)"],
};
