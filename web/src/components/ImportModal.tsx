"use client";

import { useState } from "react";
import { FileUp, Loader2, Sparkles, X } from "lucide-react";
import { extractPdfText } from "@/lib/compiler";
import type { ResumeData } from "@/lib/types";

interface Props {
  open: boolean;
  onClose: () => void;
  onImported: (data: ResumeData, method: string) => void;
}

export default function ImportModal({ open, onClose, onImported }: Props) {
  const [text, setText] = useState("");
  const [fileName, setFileName] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!open) return null;

  const handleFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setError(null);
    setFileName(file.name);
    setLoading(true);
    try {
      if (file.name.toLowerCase().endsWith(".pdf")) {
        const buf = new Uint8Array(await file.arrayBuffer());
        const extracted = await extractPdfText(buf);
        if (!extracted.text.trim()) throw new Error("No selectable text found in PDF (is it a scanned image?).");
        setText(extracted.text);
      } else {
        setText(await file.text());
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to read file.");
    } finally {
      setLoading(false);
    }
  };

  const handleConvert = async () => {
    if (text.trim().length < 40) {
      setError("Upload a PDF or paste at least 40 characters of resume text.");
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/import", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Conversion failed");
      onImported(json.data as ResumeData, String(json.method ?? "heuristic"));
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to convert resume.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm">
      <div className="w-full max-w-xl rounded-xl border border-ink-600 bg-ink-900 shadow-2xl">
        <div className="flex items-center justify-between border-b border-ink-700 px-5 py-3.5">
          <div className="flex items-center gap-2">
            <Sparkles className="h-4 w-4 text-brand-400" />
            <h2 className="text-sm font-semibold text-white">Import PDF / Text Resume → LaTeX</h2>
          </div>
          <button type="button" onClick={onClose} className="rounded p-1 text-slate-400 hover:bg-ink-800 hover:text-white">
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="space-y-4 p-5 text-xs">
          <label className="flex cursor-pointer flex-col items-center justify-center gap-2 rounded-lg border-2 border-dashed border-ink-600 bg-ink-950/60 p-6 text-center transition hover:border-brand-500">
            <FileUp className="h-6 w-6 text-brand-400" />
            <span className="font-medium text-slate-200">
              {fileName ? `Loaded: ${fileName}` : "Drop your existing PDF or .txt resume here, or click to browse"}
            </span>
            <span className="text-[11px] text-slate-400">
              Parsed locally with PDF.js, then structured into clean ATS-safe LaTeX
            </span>
            <input type="file" accept=".pdf,.txt,.md" onChange={handleFile} className="hidden" />
          </label>

          <div>
            <label className="mb-1 block font-medium text-slate-300">Or paste raw resume text directly</label>
            <textarea
              rows={7}
              value={text}
              onChange={(e) => setText(e.target.value)}
              placeholder="Paste your LinkedIn profile text or existing resume here..."
              className="w-full rounded-lg border border-ink-700 bg-ink-950 p-3 font-mono text-[11px] text-slate-200 placeholder:text-slate-500 focus:border-brand-500 focus:outline-none"
            />
          </div>

          {error && <div className="rounded-md border border-red-500/30 bg-red-500/10 p-2.5 text-red-200">{error}</div>}
        </div>

        <div className="flex items-center justify-end gap-2 border-t border-ink-700 px-5 py-3">
          <button
            type="button"
            onClick={onClose}
            className="rounded-md border border-ink-600 px-3 py-1.5 text-xs text-slate-300 hover:bg-ink-800"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={loading || text.trim().length < 40}
            onClick={handleConvert}
            className="inline-flex items-center gap-1.5 rounded-md bg-brand-600 px-4 py-1.5 text-xs font-semibold text-white hover:bg-brand-500 disabled:opacity-50"
          >
            {loading ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Sparkles className="h-3.5 w-3.5" />}
            Convert to Clean LaTeX
          </button>
        </div>
      </div>
    </div>
  );
}
