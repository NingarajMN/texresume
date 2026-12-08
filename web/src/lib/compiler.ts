"use client";

import { latexToPlainText } from "./ats";
import { renderInstantPreview } from "./instant-preview";
import type { CompileResult, LayoutSettings, TemplateDefinition } from "./types";

export type EnginePreference = "auto" | "server" | "instant";

export interface EngineAvailability {
  server: boolean;
  checked: boolean;
}

let availability: EngineAvailability = { server: false, checked: false };

export async function detectEngines(): Promise<EngineAvailability> {
  if (availability.checked) return availability;
  const server = await fetch("/api/compile", { method: "GET", cache: "no-store" })
    .then(async (r) => (r.ok ? Boolean((await r.json()).available) : false))
    .catch(() => false);
  availability = { server, checked: true };
  return availability;
}

function hexToRgb(hex: string): [number, number, number] {
  const c = hex.replace("#", "");
  if (!/^[0-9a-fA-F]{6}$/.test(c)) return [30, 58, 138];
  return [parseInt(c.slice(0, 2), 16), parseInt(c.slice(2, 4), 16), parseInt(c.slice(4, 6), 16)];
}

function b64ToBytes(b64: string): Uint8Array {
  const bin = atob(b64);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

/** Extract text + page count from a real PDF using pdf.js for the ATS inspector & PDF importer. */
export async function extractPdfText(pdfBytes: Uint8Array): Promise<{ text: string; pages: number }> {
  const pdfjs = await import("pdfjs-dist");
  pdfjs.GlobalWorkerOptions.workerSrc = "/pdf.worker.min.mjs";
  const loadingTask = pdfjs.getDocument({ data: pdfBytes.slice() });
  const doc = await loadingTask.promise;
  const parts: string[] = [];
  for (let p = 1; p <= doc.numPages; p++) {
    const page = await doc.getPage(p);
    const content = await page.getTextContent();
    let lastY: number | null = null;
    let line = "";
    for (const item of content.items) {
      if (!("str" in item)) continue;
      const y = item.transform[5];
      if (lastY !== null && Math.abs(y - lastY) > 2) {
        parts.push(line.trim());
        line = "";
      }
      line += item.str;
      lastY = y;
    }
    if (line.trim()) parts.push(line.trim());
  }
  const pages = doc.numPages;
  await loadingTask.destroy();
  return { text: parts.filter(Boolean).join("\n"), pages };
}

async function compileInstant(
  tex: string,
  layout: LayoutSettings,
  template: TemplateDefinition
): Promise<CompileResult> {
  const t0 = performance.now();
  const r = await renderInstantPreview(tex, {
    marginIn: layout.marginIn,
    fontSizePt: layout.fontSizePt,
    sans: template.fontFamily === "sans",
    accent: hexToRgb(layout.accentHex || template.defaultAccent),
    lineSpacing: layout.lineSpacing,
  });
  return {
    success: true,
    engine: "instant-preview",
    compileMs: Math.max(1, Math.round(performance.now() - t0)),
    pdfBytes: r.pdf,
    pageCount: r.pageCount,
    errors: [],
    warnings: [],
    synctex: r.synctex,
    atsText: r.text || latexToPlainText(tex),
    atsWarnings: [],
    rawLog:
      "Compiled with Instant Preview (<50ms). Connect the Cloud Run TeX Live compiler (COMPILER_API_URL) for full pdfLaTeX/XeLaTeX typesetting.",
  };
}

async function compileServer(tex: string, engine: "pdflatex" | "xelatex"): Promise<CompileResult> {
  const t0 = performance.now();
  const res = await fetch("/api/compile", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ tex, engine }),
  });
  const json = await res.json();
  if (!res.ok) {
    return {
      success: false,
      engine: engine === "xelatex" ? "server-xelatex" : "server-pdflatex",
      compileMs: Math.round(performance.now() - t0),
      pdfBytes: null,
      pageCount: 0,
      errors: [
        {
          line: null,
          severity: "error",
          title: "Compiler rejected request",
          detail: String(json.detail ?? json.error ?? res.statusText),
          suggestion: "Remove restricted primitives or reduce document size.",
          raw: "",
        },
      ],
      warnings: [],
      synctex: [],
      atsText: "",
      atsWarnings: [],
      rawLog: JSON.stringify(json, null, 2),
    };
  }
  return {
    success: Boolean(json.success),
    engine: engine === "xelatex" ? "server-xelatex" : "server-pdflatex",
    compileMs: json.compileMs ?? Math.round(performance.now() - t0),
    cached: json.cached,
    pdfBytes: json.pdfBase64 ? b64ToBytes(json.pdfBase64) : null,
    pageCount: json.pageCount ?? 0,
    errors: json.errors ?? [],
    warnings: json.warnings ?? [],
    synctex: json.synctex ?? [],
    atsText: json.atsText ?? "",
    atsWarnings: json.atsWarnings ?? [],
    rawLog: json.rawLog ?? "",
  };
}

export interface CompileRequest {
  tex: string;
  layout: LayoutSettings;
  template: TemplateDefinition;
  preference: EnginePreference;
}

/**
 * 100% Permissive Hybrid Compiler:
 * - "instant" → sub-50ms local vector PDF preview (MIT pdf-lib)
 * - "server" / "auto" → Cloud Run TeX Live (when COMPILER_API_URL is reachable), else Instant Preview
 */
export async function compileResume(req: CompileRequest): Promise<CompileResult> {
  const avail = await detectEngines();
  const { tex, layout, template, preference } = req;

  if (preference !== "instant" && avail.server) {
    try {
      return await compileServer(tex, template.engine);
    } catch (err) {
      console.warn("[compiler] Cloud TeX Live failed, falling back to Instant Preview:", err);
    }
  }

  return compileInstant(tex, layout, template);
}
