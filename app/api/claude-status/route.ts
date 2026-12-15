import { NextResponse } from "next/server";
import { checkClaude } from "@/lib/llm";

export const dynamic = "force-dynamic";

/** GET: is the CLI installed. POST: also make one tiny real call to confirm the login works. */
export async function GET() {
  return NextResponse.json(await checkClaude({ ping: false }));
}

export async function POST() {
  return NextResponse.json(await checkClaude({ ping: true }));
}
