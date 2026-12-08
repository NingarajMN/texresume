import { gunzipSync, strFromU8 } from "fflate";
import type { LatexDiagnostic, SyncTexRecord } from "./types";

const SP_PER_PT = 65536;

/** Parse raw TeX .log into friendly Overleaf-style diagnostics (mirrors compiler/parsers.py). */
export function parseLatexLog(log: string): { errors: LatexDiagnostic[]; warnings: LatexDiagnostic[] } {
  const errors: LatexDiagnostic[] = [];
  const warnings: LatexDiagnostic[] = [];
  const lines = log.split(/\r?\n/);

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];

    // Standard "! Error" and file-line-error "./resume.tex:42: Error" formats
    const fileLine = line.match(/^(?:\.\/)?[^:\s]+\.tex:(\d+):\s*(.+)$/);
    if (line.startsWith("! ") || fileLine) {
      const rawMsg = fileLine ? fileLine[2].trim() : line.slice(2).trim();
      let lineNum: number | null = fileLine ? parseInt(fileLine[1], 10) : null;
      const context: string[] = [line];
      for (let j = i + 1; j < Math.min(i + 10, lines.length); j++) {
        context.push(lines[j]);
        const m = lines[j].match(/^l\.(\d+)/);
        if (m) {
          lineNum = lineNum ?? parseInt(m[1], 10);
          break;
        }
      }
      const { title, suggestion } = diagnose(rawMsg, context.join("\n"));
      if (!errors.some((e) => e.line === lineNum && e.title === title)) {
        errors.push({
          line: lineNum,
          severity: "error",
          title,
          detail: rawMsg,
          suggestion,
          raw: context.slice(0, 6).join("\n"),
        });
      }
      continue;
    }

    const box = line.match(/^(Overfull|Underfull)\s+\\(hbox|vbox)\s+\(([^)]+)\).*lines?\s+(\d+)/);
    if (box) {
      warnings.push({
        line: parseInt(box[4], 10),
        severity: "warning",
        title: `${box[1]} \\${box[2]} (${box[3]})`,
        detail: line.trim(),
        suggestion:
          box[1] === "Overfull"
            ? "Text slightly overflows the margin. Shorten a phrase or adjust margins."
            : "Loose spacing detected; usually harmless.",
        raw: line.trim(),
      });
      continue;
    }

    const pkg = line.match(/^(LaTeX|Package\s+\S+)\s+Warning:\s*(.+)$/);
    if (pkg) {
      const ln = pkg[2].match(/input line (\d+)/);
      warnings.push({
        line: ln ? parseInt(ln[1], 10) : null,
        severity: "warning",
        title: `${pkg[1]} Warning`,
        detail: pkg[2].trim(),
        suggestion: "Check package options or references.",
        raw: line.trim(),
      });
    }
  }

  return { errors, warnings: warnings.slice(0, 30) };
}

function diagnose(raw: string, context: string): { title: string; suggestion: string } {
  const lower = raw.toLowerCase();
  if (lower.includes("undefined control sequence")) {
    const cmd = context.match(/(\\[A-Za-z@]+)\s*$/m)?.[1] ?? "a macro";
    return {
      title: `Undefined command: ${cmd}`,
      suggestion: `Check spelling of ${cmd} or define it in the preamble.`,
    };
  }
  if (lower.includes("missing $ inserted"))
    return {
      title: "Unescaped special character (likely _ or ^)",
      suggestion: "Escape underscores as \\_ and dollar signs as \\$ in plain text.",
    };
  if (lower.includes("misplaced alignment tab"))
    return { title: "Unescaped ampersand (&)", suggestion: "Replace '&' with '\\&' outside tables." };
  if (lower.includes("extra }") || lower.includes("missing } inserted") || lower.includes("runaway argument"))
    return { title: "Mismatched curly braces { }", suggestion: "Count your { and } near this line." };
  if (lower.includes("not found"))
    return {
      title: "Missing LaTeX package or file",
      suggestion: "Remove the unused \\usepackage or switch to a bundled package.",
    };
  if (lower.includes("emergency stop"))
    return { title: "Compilation halted on fatal error", suggestion: "Fix the first error above and recompile." };
  return {
    title: raw.slice(0, 90) || "LaTeX Compilation Error",
    suggestion: "Inspect this line for unescaped %, &, $, _ or unclosed braces.",
  };
}

/** Parse .synctex(.gz) into line <-> PDF point coordinate records (top-left origin, PDF points). */
export function parseSyncTex(data: Uint8Array | string | null | undefined, target = "resume.tex"): SyncTexRecord[] {
  if (!data) return [];
  let text: string;
  if (typeof data === "string") {
    text = data;
  } else {
    try {
      text = data[0] === 0x1f && data[1] === 0x8b ? strFromU8(gunzipSync(data)) : strFromU8(data);
    } catch {
      return [];
    }
  }

  const tags = new Set<string>();
  const records: SyncTexRecord[] = [];
  const seen = new Set<string>();
  let page = 0;

  for (const raw of text.split(/\r?\n/)) {
    if (raw.startsWith("Input:")) {
      const parts = raw.split(":");
      const path = parts.slice(2).join(":").replace(/\\/g, "/");
      if (path.includes(target) || path.endsWith("input.tex") || path.endsWith("main.tex")) tags.add(parts[1]);
      continue;
    }
    if (raw.startsWith("{")) {
      const p = parseInt(raw.slice(1), 10);
      if (!Number.isNaN(p)) page = p;
      continue;
    }
    if (page <= 0) continue;
    const m = raw.match(/^[hvxg(](\d+),(\d+)(?:,\d+)?:(-?\d+),(-?\d+)(?::(-?\d+),(-?\d+),(-?\d+))?/);
    if (!m) continue;
    const [, tag, lineStr, hStr, vStr, wStr, htStr] = m;
    if (tags.size && !tags.has(tag)) continue;
    const line = parseInt(lineStr, 10);
    if (line <= 0) continue;
    const key = `${page}:${line}`;
    if (seen.has(key)) continue;
    seen.add(key);
    records.push({
      page,
      line,
      x: Math.max(0, +(parseInt(hStr, 10) / SP_PER_PT).toFixed(2)),
      y: Math.max(0, +(parseInt(vStr, 10) / SP_PER_PT).toFixed(2)),
      width: Math.max(24, wStr ? Math.abs(parseInt(wStr, 10)) / SP_PER_PT : 180),
      height: Math.max(10, htStr ? Math.abs(parseInt(htStr, 10)) / SP_PER_PT : 12),
    });
  }
  return records.sort((a, b) => a.page - b.page || a.y - b.y || a.line - b.line);
}

/** Forward search: source line -> closest PDF record. */
export function forwardSearch(records: SyncTexRecord[], line: number): SyncTexRecord | null {
  if (!records.length) return null;
  let best: SyncTexRecord | null = null;
  let bestDist = Infinity;
  for (const r of records) {
    const d = Math.abs(r.line - line);
    if (d < bestDist) {
      best = r;
      bestDist = d;
      if (d === 0) break;
    }
  }
  return best;
}

/** Inverse search: PDF click (page, x, y in PDF points) -> source line. */
export function inverseSearch(records: SyncTexRecord[], page: number, x: number, y: number): number | null {
  const onPage = records.filter((r) => r.page === page);
  if (!onPage.length) return null;
  let best: SyncTexRecord | null = null;
  let bestScore = Infinity;
  for (const r of onPage) {
    // SyncTeX v is baseline; box spans [y - height, y]
    const top = r.y - r.height;
    const dy = y < top ? top - y : y > r.y + 2 ? y - r.y : 0;
    const dx = x < r.x ? r.x - x : x > r.x + r.width ? x - (r.x + r.width) : 0;
    const score = dy * 4 + dx;
    if (score < bestScore) {
      bestScore = score;
      best = r;
    }
  }
  return best?.line ?? null;
}
