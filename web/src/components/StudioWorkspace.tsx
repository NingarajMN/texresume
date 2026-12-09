"use client";

import dynamic from "next/dynamic";
import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  CheckCircle2,
  Code2,
  Copy,
  Crosshair,
  Download,
  FileCode2,
  FileText,
  FileUp,
  History,
  LayoutTemplate,
  Loader2,
  Play,
  RotateCcw,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import AtsPanel from "@/components/AtsPanel";
import type { CodeEditorHandle } from "@/components/CodeEditor";
import FormEditor from "@/components/FormEditor";
import ImportModal from "@/components/ImportModal";
import LogDrawer from "@/components/LogDrawer";
import type { PdfViewerHandle } from "@/components/PdfViewer";
import {
  compileResume,
  detectEngines,
  type EngineAvailability,
  type EnginePreference,
} from "@/lib/compiler";
import { parseResumeBlocks } from "@/lib/instant-preview";
import { forwardSearch } from "@/lib/log-synctex";
import { DEFAULT_LAYOUT, SAMPLE_SWE_RESUME } from "@/lib/sample-resumes";
import { generateLatexFromData, getTemplateById, TEMPLATES } from "@/lib/templates";
import type { CompileResult, LatexDiagnostic, LayoutSettings, ResumeData, ResumeSnapshot } from "@/lib/types";

const CodeEditor = dynamic(() => import("@/components/CodeEditor"), { ssr: false });
const PdfViewer = dynamic(() => import("@/components/PdfViewer"), { ssr: false });

const STORAGE_KEY = "texresume_studio_v1";

interface StoredState {
  title: string;
  templateId: string;
  data: ResumeData;
  layout: LayoutSettings;
  texSource: string;
  codeDiverged: boolean;
  snapshots: ResumeSnapshot[];
}

export default function StudioWorkspace({ initialTemplate }: { initialTemplate?: string }) {
  const startTemplate = getTemplateById(initialTemplate || "classic-swe");

  const [title, setTitle] = useState("Aarav Mehta — Senior SWE");
  const [templateId, setTemplateId] = useState(startTemplate.id);
  const [data, setData] = useState<ResumeData>(() => structuredClone(SAMPLE_SWE_RESUME));
  const [layout, setLayout] = useState<LayoutSettings>(() => ({
    ...DEFAULT_LAYOUT,
    accentHex: startTemplate.defaultAccent,
  }));
  const [texSource, setTexSource] = useState<string>(() =>
    generateLatexFromData(SAMPLE_SWE_RESUME, startTemplate.id, {
      ...DEFAULT_LAYOUT,
      accentHex: startTemplate.defaultAccent,
    })
  );
  const [codeDiverged, setCodeDiverged] = useState(false);
  const [leftTab, setLeftTab] = useState<"form" | "code" | "ats">("form");
  const [enginePref, setEnginePref] = useState<EnginePreference>("auto");
  const [avail, setAvail] = useState<EngineAvailability>({
    server: false,
    checked: false,
  });

  const [compiling, setCompiling] = useState(false);
  const [result, setResult] = useState<CompileResult | null>(null);
  const [cursorLine, setCursorLine] = useState(1);

  const [importOpen, setImportOpen] = useState(false);
  const [historyOpen, setHistoryOpen] = useState(false);
  const [snapshots, setSnapshots] = useState<ResumeSnapshot[]>([]);
  const [toast, setToast] = useState<string | null>(null);
  const [hydrated, setHydrated] = useState(false);

  const editorRef = useRef<CodeEditorHandle>(null);
  const pdfRef = useRef<PdfViewerHandle>(null);
  const compileSeq = useRef(0);

  const template = useMemo(() => getTemplateById(templateId), [templateId]);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    setTimeout(() => setToast((cur) => (cur === msg ? null : cur)), 3200);
  }, []);

  // Load persisted draft on mount (respecting explicit ?template=... query param)
  useEffect(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as StoredState;
        if (parsed.data) setData(parsed.data);
        if (parsed.layout) setLayout(parsed.layout);
        if (parsed.title) setTitle(parsed.title);
        if (parsed.snapshots) setSnapshots(parsed.snapshots);

        if (initialTemplate) {
          const tpl = getTemplateById(initialTemplate);
          const nextLayout = { ...(parsed.layout ?? DEFAULT_LAYOUT), accentHex: tpl.defaultAccent };
          setTemplateId(tpl.id);
          setLayout(nextLayout);
          setTexSource(generateLatexFromData(parsed.data ?? SAMPLE_SWE_RESUME, tpl.id, nextLayout));
          setCodeDiverged(false);
        } else {
          if (parsed.templateId) setTemplateId(parsed.templateId);
          if (parsed.texSource) setTexSource(parsed.texSource);
          setCodeDiverged(Boolean(parsed.codeDiverged));
        }
      }
    } catch {
      // ignore corrupted storage
    }
    setHydrated(true);
    detectEngines().then(setAvail);
  }, [initialTemplate]);

  // Persist draft to localStorage
  useEffect(() => {
    if (!hydrated) return;
    const payload: StoredState = { title, templateId, data, layout, texSource, codeDiverged, snapshots };
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
    } catch {
      // quota exceeded
    }
  }, [hydrated, title, templateId, data, layout, texSource, codeDiverged, snapshots]);

  // Core compile trigger — never permanently locks the Recompile button
  const runCompile = useCallback(
    async (sourceOverride?: string, prefOverride?: EnginePreference, notify = false) => {
      const seq = ++compileSeq.current;
      const src = sourceOverride ?? texSource;
      setCompiling(true);
      try {
        const out = await compileResume({
          tex: src,
          layout,
          template,
          preference: prefOverride ?? enginePref,
        });
        if (seq === compileSeq.current) {
          setResult((prev) => ({
            ...out,
            // Preserve last valid PDF on syntax error so preview doesn't go blank
            pdfBytes: out.pdfBytes ?? prev?.pdfBytes ?? null,
          }));
          if (notify) {
            showToast(
              out.success
                ? `Compiled in ${out.compileMs}ms (${out.engine})`
                : `Compile finished with ${out.errors.length} error(s)`
            );
          }
        }
      } catch (err) {
        console.error("[studio] compile failed:", err);
        if (seq === compileSeq.current) {
          showToast("Compile error — check console or logs.");
        }
      } finally {
        if (seq === compileSeq.current) setCompiling(false);
      }
    },
    [texSource, layout, template, enginePref, showToast]
  );

  // Instant first compile + debounced auto-compile on edits
  useEffect(() => {
    if (!hydrated) return;
    const delayMs = result ? 350 : 0;
    const id = setTimeout(() => {
      runCompile();
    }, delayMs);
    return () => clearTimeout(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hydrated, texSource, enginePref, runCompile]);

  // When user edits structured Form or Layout, regenerate clean LaTeX
  const handleDataChange = (next: ResumeData) => {
    setData(next);
    setCodeDiverged(false);
    setTexSource(generateLatexFromData(next, templateId, layout));
  };

  const handleLayoutChange = (next: LayoutSettings) => {
    setLayout(next);
    setCodeDiverged(false);
    setTexSource(generateLatexFromData(data, templateId, next));
  };

  const handleTemplateSwitch = (nextId: string) => {
    const nextTpl = getTemplateById(nextId);
    const nextLayout = { ...layout, accentHex: nextTpl.defaultAccent };
    setTemplateId(nextTpl.id);
    setLayout(nextLayout);
    setCodeDiverged(false);
    setTexSource(generateLatexFromData(data, nextTpl.id, nextLayout));
    showToast(`Switched to ${nextTpl.name}`);
  };

  const handleAutoFitOnePage = () => {
    const next: LayoutSettings = {
      ...layout,
      fontSizePt: layout.fontSizePt > 10 ? 10 : 9.5,
      marginIn: layout.marginIn > 0.45 ? 0.45 : 0.38,
      lineSpacing: layout.lineSpacing > 0.92 ? 0.92 : 0.92,
    };
    handleLayoutChange(next);
    showToast("Compacted margins, font & line spacing for 1-page fit.");
  };

  const handleApplyBullet = (bulletId: string, newText: string) => {
    const [kind, itemId, idxStr] = bulletId.split(":");
    const bIdx = parseInt(idxStr, 10);
    if (kind === "exp") {
      const next = {
        ...data,
        experience: data.experience.map((e) =>
          e.id === itemId ? { ...e, bullets: e.bullets.map((b, i) => (i === bIdx ? newText : b)) } : e
        ),
      };
      handleDataChange(next);
      showToast("Applied tailored bullet and recompiled.");
    } else if (kind === "proj") {
      const next = {
        ...data,
        projects: data.projects.map((p) =>
          p.id === itemId ? { ...p, bullets: p.bullets.map((b, i) => (i === bIdx ? newText : b)) } : p
        ),
      };
      handleDataChange(next);
      showToast("Applied tailored project bullet.");
    }
  };

  const handleFixDiagnostic = async (diag: LatexDiagnostic): Promise<string | null> => {
    const res = await fetch("/api/fix", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ tex: texSource, line: diag.line, error: diag.title, detail: diag.detail }),
    });
    const json = await res.json();
    if (!res.ok) return json.error || "Could not auto-fix this error.";
    const fixes = (json.fixes ?? []) as Array<{ line: number; replacement: string }>;
    if (!fixes.length) return "No automatic line patch returned.";

    const lines = texSource.split("\n");
    for (const f of fixes) {
      if (f.line >= 1 && f.line <= lines.length) {
        lines[f.line - 1] = f.replacement;
      }
    }
    const nextTex = lines.join("\n");
    setTexSource(nextTex);
    setCodeDiverged(true);
    runCompile(nextTex);
    return `Fixed (${json.method}): ${json.explanation}`;
  };

  const saveSnapshot = () => {
    const snap: ResumeSnapshot = {
      id: `snap-${Date.now()}`,
      label: `v${snapshots.length + 1} · ${template.name}`,
      timestamp: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
      texSource,
      data: structuredClone(data),
      templateId,
    };
    setSnapshots((prev) => [snap, ...prev].slice(0, 15));
    showToast("Saved version snapshot.");
  };

  const getExportBaseName = useCallback(() => {
    let candidateName = "";
    if (codeDiverged) {
      const nameBlock = parseResumeBlocks(texSource).find((b) => b.kind === "name");
      if (nameBlock && nameBlock.kind === "name") {
        candidateName = nameBlock.text.trim();
      }
    }
    if (!candidateName) {
      candidateName = data.contact.fullName.trim() || title.trim();
    }
    const clean = candidateName
      .replace(/[^a-zA-Z0-9\s]+/g, " ")
      .trim()
      .split(/\s+/)
      .filter(Boolean)
      .join("_");
    if (!clean) return "Resume";
    return /resume$/i.test(clean) ? clean : `${clean}_Resume`;
  }, [codeDiverged, texSource, data.contact.fullName, title]);

  const downloadPdf = () => {
    if (!result?.pdfBytes) return;
    const blob = new Blob([new Uint8Array(result.pdfBytes)], { type: "application/pdf" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${getExportBaseName()}.pdf`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  const downloadTex = () => {
    const blob = new Blob([texSource], { type: "application/x-tex;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${getExportBaseName()}.tex`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  const handleForwardSync = () => {
    if (!result?.synctex?.length) return;
    const rec = forwardSearch(result.synctex, cursorLine);
    if (rec) pdfRef.current?.highlight(rec);
  };

  const handleInverseSync = (line: number) => {
    setLeftTab("code");
    setTimeout(() => editorRef.current?.goToLine(line, true), 60);
  };

  const engineLabel: Record<string, string> = {
    "server-pdflatex": "Cloud TeX Live",
    "server-xelatex": "Cloud XeLaTeX",
    "instant-preview": "Instant Preview",
  };

  return (
    <div className="flex h-screen flex-col overflow-hidden bg-ink-950 text-slate-100">
      {/* Top IDE Toolbar */}
      <header className="flex flex-wrap items-center justify-between gap-2 border-b border-ink-700 bg-ink-900 px-3 py-2">
        <div className="flex items-center gap-3">
          <Link href="/" className="flex items-center gap-2 font-bold tracking-tight text-white">
            <span className="flex h-7 w-7 items-center justify-center rounded-md bg-brand-600 font-mono text-xs text-white">
              TeX
            </span>
            <span className="hidden sm:inline">TeXResume</span>
          </Link>

          <input
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            className="w-44 rounded border border-transparent bg-transparent px-2 py-1 text-xs font-medium text-slate-200 hover:border-ink-700 focus:border-brand-500 focus:bg-ink-950 focus:outline-none sm:w-56"
            aria-label="Resume title"
          />

          {/* Template Picker */}
          <div className="flex items-center gap-1.5 rounded-md border border-ink-700 bg-ink-950 px-2 py-1 text-xs">
            <LayoutTemplate className="h-3.5 w-3.5 text-brand-400" />
            <select
              value={templateId}
              onChange={(e) => handleTemplateSwitch(e.target.value)}
              className="bg-transparent text-xs text-slate-200 focus:outline-none"
            >
              {TEMPLATES.map((t) => (
                <option key={t.id} value={t.id} className="bg-ink-900">
                  {t.name} ({t.atsScore}% ATS)
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Center/Right Actions */}
        <div className="flex flex-wrap items-center gap-1.5">
          {/* Engine Selector & Status */}
          <div className="flex items-center gap-1.5 rounded-md border border-ink-700 bg-ink-950 px-2 py-1 text-[11px]">
            <span
              className={`h-2 w-2 rounded-full ${
                compiling ? "animate-pulse bg-amber-400" : result?.success ? "bg-emerald-400" : "bg-red-400"
              }`}
            />
            <select
              value={enginePref}
              onChange={(e) => setEnginePref(e.target.value as EnginePreference)}
              className="bg-transparent text-[11px] text-slate-300 focus:outline-none"
              title="Select LaTeX compilation engine"
            >
              <option value="auto" className="bg-ink-900">
                Auto ({avail.server ? "Cloud TeX Live" : "Instant Preview"})
              </option>
              <option value="server" className="bg-ink-900" disabled={!avail.server}>
                Cloud TeX Live {avail.server ? "✓" : "(deploy compiler/)"}
              </option>
              <option value="instant" className="bg-ink-900">
                Instant Preview (&lt;50ms)
              </option>
            </select>
            {result && (
              <span className="hidden border-l border-ink-700 pl-1.5 font-mono text-[10px] text-slate-400 md:inline">
                {engineLabel[result.engine]} · {result.compileMs}ms
              </span>
            )}
          </div>

          <button
            type="button"
            onClick={() => runCompile(undefined, undefined, true)}
            className="inline-flex items-center gap-1.5 rounded-md bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-500"
            title="Recompile (Ctrl+S)"
          >
            {compiling ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Play className="h-3.5 w-3.5" />}
            Recompile
          </button>

          <button
            type="button"
            onClick={() => setImportOpen(true)}
            className="inline-flex items-center gap-1.5 rounded-md border border-ink-600 bg-ink-800 px-2.5 py-1.5 text-xs font-medium text-slate-200 hover:border-brand-500 hover:text-white"
          >
            <FileUp className="h-3.5 w-3.5 text-brand-400" />
            <span className="hidden md:inline">Import PDF</span>
          </button>

          <button
            type="button"
            onClick={() => setHistoryOpen((v) => !v)}
            className="inline-flex items-center gap-1 rounded-md border border-ink-600 bg-ink-800 px-2 py-1.5 text-xs text-slate-300 hover:text-white"
            title="Version History"
          >
            <History className="h-3.5 w-3.5" />
            <span className="hidden lg:inline">{snapshots.length}</span>
          </button>

          <button
            type="button"
            onClick={downloadTex}
            className="inline-flex items-center gap-1 rounded-md border border-ink-600 bg-ink-800 px-2.5 py-1.5 text-xs text-slate-200 hover:bg-ink-700"
            title={`Download ${getExportBaseName()}.tex`}
          >
            <FileCode2 className="h-3.5 w-3.5 text-slate-400" />
            .tex
          </button>

          <button
            type="button"
            onClick={downloadPdf}
            disabled={!result?.pdfBytes}
            className="inline-flex items-center gap-1.5 rounded-md bg-brand-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-brand-500 disabled:opacity-50"
            title={`Download ${getExportBaseName()}.pdf`}
          >
            <Download className="h-3.5 w-3.5" />
            PDF
          </button>
        </div>
      </header>

      {/* Main Split Workspace */}
      <div className="grid min-h-0 flex-1 grid-cols-1 lg:grid-cols-2">
        {/* LEFT PANE: Form / LaTeX Code / ATS Inspector */}
        <div className="flex min-h-0 flex-col border-r border-ink-700">
          {/* Mode Switcher Bar */}
          <div className="flex items-center justify-between border-b border-ink-700 bg-ink-900/90 px-3 py-1.5">
            <div className="flex items-center gap-1 rounded-md bg-ink-950 p-0.5 text-xs">
              <button
                type="button"
                onClick={() => setLeftTab("form")}
                className={`inline-flex items-center gap-1.5 rounded px-2.5 py-1 font-medium transition ${
                  leftTab === "form" ? "bg-brand-600 text-white" : "text-slate-400 hover:text-white"
                }`}
              >
                <FileText className="h-3.5 w-3.5" />
                Form
              </button>
              <button
                type="button"
                onClick={() => setLeftTab("code")}
                className={`inline-flex items-center gap-1.5 rounded px-2.5 py-1 font-medium transition ${
                  leftTab === "code" ? "bg-brand-600 text-white" : "text-slate-400 hover:text-white"
                }`}
              >
                <Code2 className="h-3.5 w-3.5" />
                LaTeX Code
              </button>
              <button
                type="button"
                onClick={() => setLeftTab("ats")}
                className={`inline-flex items-center gap-1.5 rounded px-2.5 py-1 font-medium transition ${
                  leftTab === "ats" ? "bg-brand-600 text-white" : "text-slate-400 hover:text-white"
                }`}
              >
                <ShieldCheck className="h-3.5 w-3.5" />
                ATS &amp; Tailor
              </button>
            </div>

            <div className="flex items-center gap-1.5">
              {leftTab === "code" && (
                <>
                  <button
                    type="button"
                    onClick={handleForwardSync}
                    className="inline-flex items-center gap-1 rounded bg-ink-800 px-2 py-1 text-[11px] text-slate-300 hover:text-white"
                    title="Jump PDF preview to current cursor line"
                  >
                    <Crosshair className="h-3 w-3 text-brand-400" />
                    Sync PDF (L{cursorLine})
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      navigator.clipboard.writeText(texSource);
                      showToast("Copied LaTeX source to clipboard.");
                    }}
                    className="inline-flex items-center gap-1 rounded bg-ink-800 px-2 py-1 text-[11px] text-slate-300 hover:text-white"
                  >
                    <Copy className="h-3 w-3" /> Copy
                  </button>
                </>
              )}
              {codeDiverged && (
                <button
                  type="button"
                  onClick={() => {
                    setTexSource(generateLatexFromData(data, templateId, layout));
                    setCodeDiverged(false);
                    showToast("Re-synced LaTeX from Form data.");
                  }}
                  className="inline-flex items-center gap-1 rounded bg-amber-500/20 px-2 py-1 text-[11px] text-amber-200 hover:bg-amber-500/30"
                  title="Regenerate .tex from Form fields"
                >
                  <RotateCcw className="h-3 w-3" /> Reset to Form
                </button>
              )}
            </div>
          </div>

          {/* Active Left View */}
          <div className="min-h-0 flex-1 overflow-hidden">
            {leftTab === "form" && (
              <FormEditor
                data={data}
                layout={layout}
                onChangeData={handleDataChange}
                onChangeLayout={handleLayoutChange}
                onAutoFitOnePage={handleAutoFitOnePage}
              />
            )}
            {leftTab === "code" && (
              <CodeEditor
                ref={editorRef}
                value={texSource}
                onChange={(val) => {
                  setTexSource(val);
                  setCodeDiverged(true);
                }}
                onCompileShortcut={() => runCompile()}
                onCursorLine={setCursorLine}
                compileDiagnostics={[...(result?.errors ?? []), ...(result?.warnings ?? [])]}
              />
            )}
            {leftTab === "ats" && (
              <AtsPanel
                data={data}
                texSource={texSource}
                atsExtractedText={result?.atsText ?? ""}
                atsWarnings={result?.atsWarnings ?? []}
                onApplyBullet={handleApplyBullet}
              />
            )}
          </div>

          {/* Overleaf-style Compiler Log Drawer */}
          <LogDrawer
            errors={result?.errors ?? []}
            warnings={result?.warnings ?? []}
            rawLog={result?.rawLog ?? ""}
            onJumpToLine={(line) => {
              setLeftTab("code");
              setTimeout(() => editorRef.current?.goToLine(line, true), 50);
            }}
            onFixDiagnostic={handleFixDiagnostic}
          />
        </div>

        {/* RIGHT PANE: Live PDF.js Viewer + SyncTeX */}
        <div className="relative min-h-0 flex-1 overflow-hidden">
          <PdfViewer
            ref={pdfRef}
            pdfBytes={result?.pdfBytes ?? null}
            pageCount={result?.pageCount ?? 1}
            synctex={result?.synctex ?? []}
            compiling={compiling}
            onInverseSync={handleInverseSync}
            onAutoFitOnePage={handleAutoFitOnePage}
          />

          {/* Version History Slide-over */}
          {historyOpen && (
            <div className="absolute inset-y-0 right-0 z-20 flex w-72 flex-col border-l border-ink-600 bg-ink-900 shadow-2xl">
              <div className="flex items-center justify-between border-b border-ink-700 px-3 py-2.5 text-xs">
                <span className="font-semibold text-white">Version History</span>
                <button
                  type="button"
                  onClick={saveSnapshot}
                  className="inline-flex items-center gap-1 rounded bg-brand-600 px-2 py-1 text-[11px] font-medium text-white hover:bg-brand-500"
                >
                  <Sparkles className="h-3 w-3" /> Save Snapshot
                </button>
              </div>
              <div className="scroll-thin flex-1 space-y-2 overflow-y-auto p-3 text-xs">
                {snapshots.length === 0 ? (
                  <p className="text-center text-slate-500 py-6">No snapshots saved yet. Click Save Snapshot before tailoring for a role.</p>
                ) : (
                  snapshots.map((s) => (
                    <div key={s.id} className="rounded-lg border border-ink-700 bg-ink-950 p-2.5">
                      <div className="flex items-center justify-between">
                        <span className="font-medium text-slate-200">{s.label}</span>
                        <span className="font-mono text-[10px] text-slate-500">{s.timestamp}</span>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          setData(s.data);
                          setTemplateId(s.templateId);
                          setTexSource(s.texSource);
                          setHistoryOpen(false);
                          showToast(`Restored ${s.label}`);
                        }}
                        className="mt-2 text-[11px] text-brand-400 hover:text-brand-300"
                      >
                        Restore this version →
                      </button>
                    </div>
                  ))
                )}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* PDF-to-LaTeX Import Modal */}
      <ImportModal
        open={importOpen}
        onClose={() => setImportOpen(false)}
        onImported={(imported, method) => {
          handleDataChange(imported);
          setTitle(imported.contact.fullName ? `${imported.contact.fullName} — Resume` : "Imported Resume");
          showToast(`Imported resume (${method === "ai" ? "Gemini AI" : "Smart Parser"}) → generated clean LaTeX!`);
        }}
      />

      {/* Toast Notification */}
      {toast && (
        <div className="fixed bottom-5 right-5 z-50 flex items-center gap-2 rounded-lg border border-brand-500/40 bg-ink-900 px-3.5 py-2 text-xs text-slate-100 shadow-2xl">
          <CheckCircle2 className="h-4 w-4 text-emerald-400" />
          {toast}
        </div>
      )}
    </div>
  );
}
