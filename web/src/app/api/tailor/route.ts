import { NextResponse } from "next/server";
import { extractKeywords } from "@/lib/ats";
import { authorizePaidAi } from "@/lib/entitlements";
import { geminiJson } from "@/lib/gemini";
import { checkRateLimit } from "@/lib/rate-limit";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

interface BulletIn {
  id: string;
  section: string;
  text: string;
}

const SYSTEM = `You are an expert technical recruiter tailoring resume bullets to a job description.
Return ONLY JSON: { "suggestions": [ { "id": "<bullet id>", "suggested": "<rewritten bullet>", "reason": "<short why>", "addedKeywords": ["kw"] } ] }
Rules:
- Rewrite at most 6 bullets that benefit most from alignment with the job description.
- NEVER invent new employers, tools the candidate didn't use, or fake metrics. Keep every original number.
- Start with a strong action verb, keep under 220 characters, naturally weave in relevant JD keywords that are truthful.
- Plain text only (no LaTeX escaping, no markdown except optional **bold** for a key metric).`;

export async function POST(req: Request) {
  const rl = checkRateLimit("tailor", req, 20);
  if (!rl.allowed) {
    return NextResponse.json(
      { error: "Too many tailor requests. Please wait a moment." },
      { status: 429, headers: { "Retry-After": String(rl.retryAfterSec) } }
    );
  }

  let body: { jobDescription?: string; bullets?: BulletIn[] };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }
  if (typeof body.jobDescription === "string" && body.jobDescription.length > 50_000) {
    return NextResponse.json({ error: "Job description too large (max 50 KB)." }, { status: 413 });
  }
  const jd = (body.jobDescription ?? "").slice(0, 12_000);
  const bullets = (body.bullets ?? []).slice(0, 40).filter((b) => b?.text?.trim());
  if (jd.trim().length < 40 || bullets.length === 0) {
    return NextResponse.json({ error: "Provide a job description and at least one bullet." }, { status: 400 });
  }

  const access = await authorizePaidAi(req);
  if (access.allowed) {
    try {
      const ai = await geminiJson<{
        suggestions: Array<{ id: string; suggested: string; reason: string; addedKeywords: string[] }>;
      }>(
        `JOB DESCRIPTION:\n"""\n${jd}\n"""\n\nRESUME BULLETS (JSON):\n${JSON.stringify(bullets)}`,
        SYSTEM
      );
      const valid = new Set(bullets.map((b) => b.id));
      const suggestions = (ai.suggestions ?? [])
        .filter((s) => valid.has(s.id) && typeof s.suggested === "string" && s.suggested.trim())
        .slice(0, 6)
        .map((s) => ({
          id: s.id,
          suggested: s.suggested.slice(0, 400),
          reason: String(s.reason ?? "").slice(0, 200),
          addedKeywords: Array.isArray(s.addedKeywords) ? s.addedKeywords.slice(0, 6).map(String) : [],
        }));
      return NextResponse.json({
        suggestions,
        method: "ai",
        creditsRemaining: access.creditsRemaining,
      });
    } catch (err) {
      console.error("[tailor] Gemini failed; falling back to keyword hints", err);
    }
  }

  // Free tier: zero-cost JD keyword analysis & missing-keyword hints (AI rewrites reserved for paid plans).
  const keywords = extractKeywords(jd, 25);
  const resumeLower = bullets.map((b) => b.text.toLowerCase()).join(" ");
  const missing = keywords.filter((k) => !resumeLower.includes(k)).slice(0, 8);
  const suggestions = bullets
    .map((b) => {
      const words = new Set(b.text.toLowerCase().split(/\W+/));
      const overlap = keywords.filter((k) => k.split(" ").some((w) => words.has(w))).length;
      return { b, overlap };
    })
    .sort((x, y) => y.overlap - x.overlap)
    .slice(0, Math.min(3, missing.length))
    .map(({ b }, idx) => ({
      id: b.id,
      suggested: b.text,
      reason: `Consider truthfully incorporating "${missing[idx]}" here. Upgrade to Job Hunt Pass or Pro for automatic AI bullet rewrites.`,
      addedKeywords: [missing[idx]],
    }));

  return NextResponse.json({
    suggestions,
    missingKeywords: missing,
    method: "heuristic",
    aiLocked: !access.allowed,
    upgradeReason: access.reason,
  });
}
