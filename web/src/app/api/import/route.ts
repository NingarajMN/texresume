import { NextResponse } from "next/server";
import { authorizePaidAi } from "@/lib/entitlements";
import { geminiJson } from "@/lib/gemini";
import { checkRateLimit } from "@/lib/rate-limit";
import { heuristicParseResume, normalizeResumeData } from "@/lib/resume-parser";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const SYSTEM = `You convert raw resume text (extracted from a PDF or DOCX) into strict JSON.
Return ONLY JSON with this exact shape:
{
  "contact": { "fullName": "", "headline": "", "email": "", "phone": "", "location": "", "website": "", "linkedin": "", "github": "" },
  "summary": "",
  "experience": [{ "company": "", "role": "", "location": "", "startDate": "", "endDate": "", "bullets": [""] }],
  "projects": [{ "name": "", "techStack": "", "link": "", "date": "", "bullets": [""] }],
  "education": [{ "school": "", "degree": "", "location": "", "graduationDate": "", "gpa": "", "coursework": "" }],
  "skills": [{ "category": "", "items": "comma, separated" }],
  "certifications": [""]
}
Rules: preserve the candidate's facts and numbers exactly; never invent employers, dates, or metrics.
Use short month format like "Jan 2024" and "Present". Plain text only — no LaTeX, no markdown.`;

export async function POST(req: Request) {
  const rl = checkRateLimit("import", req, 20);
  if (!rl.allowed) {
    return NextResponse.json(
      { error: "Too many import requests. Please wait a moment." },
      { status: 429, headers: { "Retry-After": String(rl.retryAfterSec) } }
    );
  }

  let body: { text?: string };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }
  if (typeof body.text === "string" && body.text.length > 100_000) {
    return NextResponse.json({ error: "Resume text payload too large (max 100 KB)." }, { status: 413 });
  }
  const text = (body.text ?? "").slice(0, 30_000);
  if (text.trim().length < 40) {
    return NextResponse.json({ error: "Not enough text extracted from the file." }, { status: 400 });
  }

  const access = await authorizePaidAi(req);
  if (access.allowed) {
    try {
      const ai = await geminiJson<unknown>(`RESUME TEXT:\n"""\n${text}\n"""`, SYSTEM);
      return NextResponse.json({
        data: normalizeResumeData(ai),
        method: "ai",
        creditsRemaining: access.creditsRemaining,
      });
    } catch (err) {
      console.error("[import] Gemini failed, using heuristic parser", err);
    }
  }

  return NextResponse.json({
    data: heuristicParseResume(text),
    method: "heuristic",
    aiLocked: !access.allowed,
    upgradeReason: access.reason,
  });
}
