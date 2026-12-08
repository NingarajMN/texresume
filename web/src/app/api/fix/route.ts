import { NextResponse } from "next/server";
import { authorizePaidAi } from "@/lib/entitlements";
import { geminiJson } from "@/lib/gemini";
import { checkRateLimit } from "@/lib/rate-limit";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const SYSTEM = `You are a LaTeX expert fixing compile errors in a resume.
Given a numbered window of LaTeX source lines and the compiler error, return ONLY JSON:
{ "explanation": "<one sentence>", "fixes": [ { "line": <1-based line number>, "replacement": "<full corrected line>" } ] }
Rules: change as few lines as possible, keep content/meaning identical, never add \\write18, \\input of external paths, or new packages unless strictly required.`;

/** Deterministic quick-fixes for the most common resume LaTeX errors. */
function quickFix(lineText: string, errorTitle: string): string | null {
  const t = errorTitle.toLowerCase();
  if (t.includes("ampersand")) return lineText.replace(/(^|[^\\])&/g, "$1\\&");
  if (t.includes("underscore") || t.includes("missing $") || t.includes("special character"))
    return lineText.replace(/(^|[^\\])_/g, "$1\\_");
  if (t.includes("%")) return lineText.replace(/(\d)%/g, "$1\\%");
  return null;
}

export async function POST(req: Request) {
  const rl = checkRateLimit("fix", req, 25);
  if (!rl.allowed) {
    return NextResponse.json(
      { error: "Too many fix requests. Please wait a moment." },
      { status: 429, headers: { "Retry-After": String(rl.retryAfterSec) } }
    );
  }

  let body: { tex?: string; line?: number | null; error?: string; detail?: string };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }
  if (typeof body.tex === "string" && body.tex.length > 200_000) {
    return NextResponse.json({ error: "LaTeX source exceeds 200 KB limit." }, { status: 413 });
  }
  const tex = (body.tex ?? "").slice(0, 200_000);
  const lines = tex.split("\n");
  const line = body.line && body.line > 0 && body.line <= lines.length ? body.line : null;
  const errorTitle = String(body.error ?? "");

  if (line) {
    const qf = quickFix(lines[line - 1], errorTitle);
    if (qf && qf !== lines[line - 1]) {
      return NextResponse.json({
        explanation: "Escaped the special character so LaTeX treats it as literal text.",
        fixes: [{ line, replacement: qf }],
        method: "rule",
      });
    }
  }

  const access = await authorizePaidAi(req);
  if (!access.allowed) {
    return NextResponse.json(
      {
        error:
          access.reason === "out_of_credits"
            ? "You have used all AI credits on your plan."
            : "AI LaTeX Error Auto-Fix is available on the Job Hunt Pass & Pro plans. Basic syntax fixes remain free.",
        code: access.reason === "out_of_credits" ? "OUT_OF_CREDITS" : "PRO_REQUIRED",
        aiLocked: true,
      },
      { status: 402 }
    );
  }

  const center = line ?? lines.length;
  const start = Math.max(1, center - 12);
  const end = Math.min(lines.length, center + 12);
  const window = lines
    .slice(start - 1, end)
    .map((l, i) => `${start + i}: ${l}`)
    .join("\n");

  try {
    const ai = await geminiJson<{ explanation: string; fixes: Array<{ line: number; replacement: string }> }>(
      `ERROR: ${errorTitle}\nDETAIL: ${body.detail ?? ""}\nREPORTED LINE: ${line ?? "unknown"}\n\nSOURCE WINDOW:\n${window}`,
      SYSTEM
    );
    const fixes = (ai.fixes ?? [])
      .filter((f) => Number.isInteger(f.line) && f.line >= start && f.line <= end && typeof f.replacement === "string")
      .filter((f) => !/\\write\s*18|\\openin|\\directlua/i.test(f.replacement))
      .slice(0, 4);
    return NextResponse.json({ explanation: ai.explanation ?? "", fixes, method: "ai" });
  } catch (err) {
    return NextResponse.json({ error: err instanceof Error ? err.message : "AI fix failed" }, { status: 502 });
  }
}
