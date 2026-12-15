import { NextResponse } from "next/server";
import { SESSION_COOKIE, SESSION_MAX_AGE_SECONDS, createSessionToken, passwordMatches } from "@/lib/auth";
import { appPassword } from "@/lib/env";

// Tiny in-memory throttle: 8 attempts per minute (single-user, local app).
const attempts: number[] = [];

export async function POST(req: Request) {
  const password = appPassword();
  if (!password) {
    return NextResponse.json({ error: "APP_PASSWORD is not set in .env.local" }, { status: 503 });
  }
  const now = Date.now();
  while (attempts.length && now - attempts[0] > 60_000) attempts.shift();
  if (attempts.length >= 8) {
    return NextResponse.json({ error: "Too many attempts. Wait a minute." }, { status: 429 });
  }
  attempts.push(now);

  let input = "";
  try {
    const ct = req.headers.get("content-type") ?? "";
    if (ct.includes("application/json")) input = String((await req.json()).password ?? "");
    else input = String((await req.formData()).get("password") ?? "");
  } catch {
    return NextResponse.json({ error: "Bad request" }, { status: 400 });
  }

  if (!(await passwordMatches(input, password))) {
    return NextResponse.json({ error: "Wrong password" }, { status: 401 });
  }
  const res = NextResponse.json({ ok: true });
  res.cookies.set(SESSION_COOKIE, await createSessionToken(password), {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production" && req.url.startsWith("https"),
    path: "/",
    maxAge: SESSION_MAX_AGE_SECONDS,
  });
  return res;
}
