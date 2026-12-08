"use client";

import { useMemo, useState } from "react";
import { Check, FileSearch, Loader2, ShieldCheck, Sparkles, X } from "lucide-react";
import { analyzeAts, flattenResumeText, latexToPlainText } from "@/lib/ats";
import type { ResumeData, TailorDiff } from "@/lib/types";

interface Props {
  data: ResumeData;
  texSource: string;
  atsExtractedText: string;
  atsWarnings: string[];
  onApplyBullet: (bulletId: string, newText: string) => void;
}

export default function AtsPanel({ data, texSource, atsExtractedText, atsWarnings, onApplyBullet }: Props) {
  const [tab, setTab] = useState<"score" | "tailor" | "raw">("score");
  const [jd, setJd] = useState("");
  const [tailoring, setTailoring] = useState(false);
  const [diffs, setDiffs] = useState<TailorDiff[]>([]);
  const [tailorError, setTailorError] = useState<string | null>(null);
  const [aiLocked, setAiLocked] = useState(false);

  const plainFromData = useMemo(() => flattenResumeText(data), [data]);
  const effectiveAtsText = atsExtractedText || latexToPlainText(texSource);

  const report = useMemo(
    () => analyzeAts(plainFromData, data, jd, effectiveAtsText),
    [plainFromData, data, jd, effectiveAtsText]
  );

  const allBullets = useMemo(() => {
    const list: Array<{ id: string; section: string; text: string }> = [];
    data.experience.forEach((e) =>
      e.bullets.forEach((b, i) => b.trim() && list.push({ id: `exp:${e.id}:${i}`, section: `${e.company} — ${e.role}`, text: b }))
    );
    data.projects.forEach((p) =>
      p.bullets.forEach((b, i) => b.trim() && list.push({ id: `proj:${p.id}:${i}`, section: p.name, text: b }))
    );
    return list;
  }, [data]);

  const runTailor = async () => {
    if (jd.trim().length < 40) {
      setTailorError("Paste a full job description (at least 40 characters) to tailor your bullets.");
      return;
    }
    setTailoring(true);
    setTailorError(null);
    try {
      const res = await fetch("/api/tailor", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ jobDescription: jd, bullets: allBullets }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Tailoring failed");
      const lookup = new Map(allBullets.map((b) => [b.id, b]));
      const mapped: TailorDiff[] = (json.suggestions ?? [])
        .map((s: { id: string; suggested: string; reason: string; addedKeywords?: string[] }) => {
          const orig = lookup.get(s.id);
          if (!orig) return null;
          return {
            id: s.id,
            section: orig.section,
            original: orig.text,
            suggested: s.suggested,
            reason: s.reason,
            addedKeywords: s.addedKeywords ?? [],
            status: "pending" as const,
          };
        })
        .filter(Boolean);
      setAiLocked(Boolean(json.aiLocked));
      setDiffs(mapped);
    } catch (err) {
      setTailorError(err instanceof Error ? err.message : "Failed to run tailor.");
    } finally {
      setTailoring(false);
    }
  };

  const scoreColor =
    report.overallScore >= 85
      ? "text-emerald-400"
      : report.overallScore >= 65
        ? "text-amber-400"
        : "text-red-400";

  return (
    <div className="flex h-full flex-col bg-ink-950 text-xs">
      {/* Sub-tabs */}
      <div className="flex items-center gap-1 border-b border-ink-700 bg-ink-900 px-3 py-1.5">
        {[
          { id: "score", label: "ATS Score", icon: ShieldCheck },
          { id: "tailor", label: "AI JD Tailor", icon: Sparkles },
          { id: "raw", label: "Raw ATS Text", icon: FileSearch },
        ].map((t) => {
          const Icon = t.icon;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id as typeof tab)}
              className={`inline-flex items-center gap-1.5 rounded px-2.5 py-1 font-medium transition ${
                tab === t.id ? "bg-brand-600/25 text-brand-300 ring-1 ring-brand-500/40" : "text-slate-400 hover:text-white"
              }`}
            >
              <Icon className="h-3.5 w-3.5" />
              {t.label}
            </button>
          );
        })}
      </div>

      <div className="scroll-thin flex-1 overflow-y-auto p-3 space-y-3">
        {tab === "score" && (
          <>
            <div className="grid grid-cols-3 gap-2">
              <div className="rounded-lg border border-ink-700 bg-ink-900 p-3 text-center">
                <div className={`text-2xl font-bold ${scoreColor}`}>{report.overallScore}</div>
                <div className="mt-0.5 text-[11px] text-slate-400">ATS Readiness</div>
              </div>
              <div className="rounded-lg border border-ink-700 bg-ink-900 p-3 text-center">
                <div className="text-2xl font-bold text-slate-100">{report.quantifiedBulletPct}%</div>
                <div className="mt-0.5 text-[11px] text-slate-400">Quantified Bullets</div>
              </div>
              <div className="rounded-lg border border-ink-700 bg-ink-900 p-3 text-center">
                <div className="text-2xl font-bold text-slate-100">{report.wordCount}</div>
                <div className="mt-0.5 text-[11px] text-slate-400">Words Extracted</div>
              </div>
            </div>

            <div className="rounded-lg border border-ink-700 bg-ink-900/60 p-3">
              <div className="mb-2 font-semibold text-slate-200">Detected Standard Sections</div>
              <div className="flex flex-wrap gap-1.5">
                {report.detectedSections.map((s) => (
                  <span key={s} className="rounded bg-emerald-500/15 px-2 py-0.5 text-[11px] text-emerald-300">
                    ✓ {s}
                  </span>
                ))}
                {report.missingSections.map((s) => (
                  <span key={s} className="rounded bg-amber-500/15 px-2 py-0.5 text-[11px] text-amber-300">
                    Missing: {s}
                  </span>
                ))}
              </div>
            </div>

            {(atsWarnings.length > 0 || report.warnings.length > 0) && (
              <div className="rounded-lg border border-amber-500/30 bg-amber-500/5 p-3 space-y-1.5">
                <div className="font-semibold text-amber-300">Recommendations</div>
                {[...atsWarnings, ...report.warnings].map((w, i) => (
                  <p key={i} className="text-slate-300">• {w}</p>
                ))}
              </div>
            )}
          </>
        )}

        {tab === "tailor" && (
          <>
            <div>
              <label className="mb-1 block font-medium text-slate-300">Paste Target Job Description</label>
              <textarea
                rows={5}
                value={jd}
                onChange={(e) => setJd(e.target.value)}
                placeholder="Paste the role requirements from LinkedIn, Greenhouse, or Lever..."
                className="w-full rounded-lg border border-ink-700 bg-ink-900 p-2.5 text-xs text-slate-100 placeholder:text-slate-500 focus:border-brand-500 focus:outline-none"
              />
              <button
                type="button"
                disabled={tailoring}
                onClick={runTailor}
                className="mt-2 flex w-full items-center justify-center gap-1.5 rounded-lg bg-brand-600 py-2 text-xs font-semibold text-white hover:bg-brand-500 disabled:opacity-50"
              >
                {tailoring ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Sparkles className="h-3.5 w-3.5" />}
                {tailoring ? "Analyzing JD & generating diffs..." : "Analyze Keyword Match & Tailor Bullets"}
              </button>
            </div>

            {tailorError && (
              <div className="rounded border border-red-500/30 bg-red-500/10 p-2.5 text-red-200">{tailorError}</div>
            )}

            {aiLocked && (
              <div className="rounded-lg border border-brand-500/30 bg-brand-500/10 p-3 text-brand-200">
                <span className="font-semibold text-white">Free Keyword Analysis Active:</span> Automatic AI bullet
                rewrites are reserved for <strong>Job Hunt Pass ($19)</strong> &amp; <strong>Pro</strong> members.
              </div>
            )}

            {report.keywordMatchScore !== null && (
              <div className="rounded-lg border border-ink-700 bg-ink-900/70 p-3 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="font-semibold text-slate-200">JD Keyword Coverage</span>
                  <span className="font-mono font-bold text-brand-300">{report.keywordMatchScore}%</span>
                </div>
                {report.matchedKeywords.length > 0 && (
                  <div className="flex flex-wrap gap-1">
                    {report.matchedKeywords.slice(0, 14).map((k) => (
                      <span key={k} className="rounded bg-emerald-500/15 px-1.5 py-0.5 text-[10px] text-emerald-300">
                        {k}
                      </span>
                    ))}
                  </div>
                )}
                {report.missingKeywords.length > 0 && (
                  <div>
                    <div className="mb-1 text-[11px] text-slate-400">Missing keywords to consider:</div>
                    <div className="flex flex-wrap gap-1">
                      {report.missingKeywords.slice(0, 14).map((k) => (
                        <span key={k} className="rounded bg-amber-500/15 px-1.5 py-0.5 text-[10px] text-amber-300">
                          + {k}
                        </span>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}

            {diffs.length > 0 && (
              <div className="space-y-2.5">
                <div className="font-semibold text-slate-200">Suggested Bullet Diffs ({diffs.length})</div>
                {diffs.map((d) => (
                  <div key={d.id} className="rounded-lg border border-ink-700 bg-ink-900 p-3 space-y-2">
                    <div className="flex items-center justify-between text-[11px] text-slate-400">
                      <span className="font-medium text-slate-300">{d.section}</span>
                      {d.status !== "pending" && (
                        <span className={d.status === "accepted" ? "text-emerald-400" : "text-slate-500"}>
                          {d.status === "accepted" ? "Applied" : "Dismissed"}
                        </span>
                      )}
                    </div>
                    <p className="rounded bg-red-500/10 p-2 text-red-200/80 line-through">{d.original}</p>
                    <p className="rounded bg-emerald-500/10 p-2 text-emerald-200">{d.suggested}</p>
                    <p className="text-[11px] text-slate-400">{d.reason}</p>
                    {d.status === "pending" && (
                      <div className="flex gap-2 pt-1">
                        <button
                          type="button"
                          onClick={() => {
                            onApplyBullet(d.id, d.suggested);
                            setDiffs((prev) => prev.map((x) => (x.id === d.id ? { ...x, status: "accepted" } : x)));
                          }}
                          className="inline-flex items-center gap-1 rounded bg-emerald-600/25 px-2.5 py-1 font-medium text-emerald-200 hover:bg-emerald-600/40"
                        >
                          <Check className="h-3 w-3" /> Accept
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            setDiffs((prev) => prev.map((x) => (x.id === d.id ? { ...x, status: "rejected" } : x)))
                          }
                          className="inline-flex items-center gap-1 rounded bg-ink-800 px-2.5 py-1 text-slate-400 hover:text-white"
                        >
                          <X className="h-3 w-3" /> Dismiss
                        </button>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </>
        )}

        {tab === "raw" && (
          <div className="space-y-2">
            <p className="text-slate-400">
              Exact plain-text stream extracted from your compiled PDF (what Workday, Greenhouse &amp; Lever read):
            </p>
            <pre className="whitespace-pre-wrap rounded-lg border border-ink-700 bg-ink-900 p-3 font-mono text-[11px] leading-relaxed text-slate-300">
              {effectiveAtsText || "Compile your resume to inspect ATS text extraction."}
            </pre>
          </div>
        )}
      </div>
    </div>
  );
}
