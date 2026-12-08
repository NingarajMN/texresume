import { NextResponse } from "next/server";
import { checkRateLimit } from "@/lib/rate-limit";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const COMPILER_URL = process.env.COMPILER_API_URL?.replace(/\/$/, "");
const SECRET = process.env.COMPILER_SHARED_SECRET ?? "";
const MAX_TEX_BYTES = 200_000;

export async function GET() {
  if (!COMPILER_URL) return NextResponse.json({ available: false, reason: "COMPILER_API_URL not set" });
  try {
    const r = await fetch(`${COMPILER_URL}/health`, { cache: "no-store", signal: AbortSignal.timeout(2500) });
    const health = await r.json();
    return NextResponse.json({ available: r.ok && Boolean(health.pdflatex), health });
  } catch {
    return NextResponse.json({ available: false, reason: "Compiler unreachable" });
  }
}

export async function POST(req: Request) {
  if (!COMPILER_URL) {
    return NextResponse.json({ error: "Server compiler not configured" }, { status: 503 });
  }
  const rl = checkRateLimit("compile", req, 30);
  if (!rl.allowed) {
    return NextResponse.json(
      { error: "Rate limit exceeded. Please wait a moment." },
      { status: 429, headers: { "Retry-After": String(rl.retryAfterSec) } }
    );
  }

  let body: { tex?: string; engine?: string };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }
  const tex = typeof body.tex === "string" ? body.tex : "";
  if (tex.length < 10 || new TextEncoder().encode(tex).length > MAX_TEX_BYTES) {
    return NextResponse.json({ error: "LaTeX source missing or larger than 200 KB" }, { status: 413 });
  }
  const engine = body.engine === "xelatex" ? "xelatex" : "pdflatex";

  try {
    const r = await fetch(`${COMPILER_URL}/compile`, {
      method: "POST",
      headers: { "Content-Type": "application/json", ...(SECRET ? { "x-compiler-secret": SECRET } : {}) },
      body: JSON.stringify({ tex, engine, passes: 1 }),
      signal: AbortSignal.timeout(20_000),
    });
    const json = await r.json();
    return NextResponse.json(json, { status: r.status });
  } catch (err) {
    return NextResponse.json(
      { error: "Compiler request failed", detail: err instanceof Error ? err.message : String(err) },
      { status: 502 }
    );
  }
}
