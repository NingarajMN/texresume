"use client";

import { useState } from "react";
import { AlertCircle, AlertTriangle, ChevronDown, ChevronUp, Loader2, Sparkles, Terminal } from "lucide-react";
import type { LatexDiagnostic } from "@/lib/types";

interface Props {
  errors: LatexDiagnostic[];
  warnings: LatexDiagnostic[];
  rawLog: string;
  onJumpToLine: (line: number) => void;
  onFixDiagnostic: (diag: LatexDiagnostic) => Promise<string | null>;
}

export default function LogDrawer({ errors, warnings, rawLog, onJumpToLine, onFixDiagnostic }: Props) {
  const [expanded, setExpanded] = useState(false);
  const [view, setView] = useState<"parsed" | "raw">("parsed");
  const [fixingIdx, setFixingIdx] = useState<number | null>(null);
  const [fixMessage, setFixMessage] = useState<string | null>(null);

  const isOpen = expanded || errors.length > 0;

  return (
    <div className="border-t border-ink-700 bg-ink-900 text-xs">
      <div
        role="button"
        tabIndex={0}
        onClick={() => setExpanded((e) => !e)}
        onKeyDown={(e) => (e.key === "Enter" || e.key === " ") && setExpanded((v) => !v)}
        className="flex cursor-pointer items-center justify-between px-3 py-1.5 hover:bg-ink-800/60"
      >
        <div className="flex items-center gap-3">
          <span className="inline-flex items-center gap-1.5 font-medium text-slate-300">
            <Terminal className="h-3.5 w-3.5 text-slate-400" />
            Compiler Logs
          </span>
          <span className={`inline-flex items-center gap-1 rounded px-1.5 py-0.5 font-mono text-[11px] ${errors.length ? "bg-red-500/20 text-red-300" : "bg-emerald-500/15 text-emerald-300"}`}>
            <AlertCircle className="h-3 w-3" /> {errors.length} error{errors.length === 1 ? "" : "s"}
          </span>
          {warnings.length > 0 && (
            <span className="inline-flex items-center gap-1 rounded bg-amber-500/15 px-1.5 py-0.5 font-mono text-[11px] text-amber-300">
              <AlertTriangle className="h-3 w-3" /> {warnings.length} warning{warnings.length === 1 ? "" : "s"}
            </span>
          )}
        </div>
        <div className="flex items-center gap-2">
          {isOpen && (
            <div className="flex rounded bg-ink-800 p-0.5" onClick={(e) => e.stopPropagation()}>
              <button
                type="button"
                onClick={() => setView("parsed")}
                className={`rounded px-2 py-0.5 text-[11px] ${view === "parsed" ? "bg-ink-700 text-white" : "text-slate-400"}`}
              >
                Issues
              </button>
              <button
                type="button"
                onClick={() => setView("raw")}
                className={`rounded px-2 py-0.5 text-[11px] ${view === "raw" ? "bg-ink-700 text-white" : "text-slate-400"}`}
              >
                Raw .log
              </button>
            </div>
          )}
          {isOpen ? <ChevronDown className="h-3.5 w-3.5 text-slate-400" /> : <ChevronUp className="h-3.5 w-3.5 text-slate-400" />}
        </div>
      </div>

      {isOpen && (
        <div className="scroll-thin max-h-48 overflow-y-auto border-t border-ink-700/80 bg-ink-950 p-2.5">
          {fixMessage && (
            <div className="mb-2 rounded border border-brand-500/30 bg-brand-500/10 px-2.5 py-1.5 text-brand-200">
              {fixMessage}
            </div>
          )}

          {view === "parsed" ? (
            errors.length === 0 && warnings.length === 0 ? (
              <p className="py-2 text-center text-slate-500">Clean build — zero LaTeX errors or warnings.</p>
            ) : (
              <div className="space-y-1.5">
                {[...errors, ...warnings].map((d, idx) => (
                  <div
                    key={idx}
                    className={`flex items-start justify-between gap-2 rounded-md border p-2 ${
                      d.severity === "error"
                        ? "border-red-500/30 bg-red-500/10"
                        : "border-amber-500/25 bg-amber-500/5"
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => d.line && onJumpToLine(d.line)}
                      className="text-left flex-1"
                    >
                      <div className="flex items-center gap-2 font-medium text-slate-100">
                        {d.line && (
                          <span className="rounded bg-ink-800 px-1.5 py-0.5 font-mono text-[10px] text-brand-300">
                            Line {d.line}
                          </span>
                        )}
                        <span>{d.title}</span>
                      </div>
                      <p className="mt-0.5 text-[11px] text-slate-400">{d.suggestion}</p>
                    </button>
                    {d.severity === "error" && (
                      <button
                        type="button"
                        disabled={fixingIdx === idx}
                        onClick={async () => {
                          setFixingIdx(idx);
                          setFixMessage(null);
                          const msg = await onFixDiagnostic(d);
                          setFixMessage(msg);
                          setFixingIdx(null);
                        }}
                        className="inline-flex shrink-0 items-center gap-1 rounded bg-brand-600/30 px-2 py-1 text-[11px] font-medium text-brand-200 hover:bg-brand-600/50 disabled:opacity-50"
                      >
                        {fixingIdx === idx ? <Loader2 className="h-3 w-3 animate-spin" /> : <Sparkles className="h-3 w-3" />}
                        Auto-Fix
                      </button>
                    )}
                  </div>
                ))}
              </div>
            )
          ) : (
            <pre className="whitespace-pre-wrap font-mono text-[11px] text-slate-400">
              {rawLog || "No raw compiler log yet."}
            </pre>
          )}
        </div>
      )}
    </div>
  );
}
