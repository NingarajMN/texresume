import { PDFDocument, PDFFont, PDFPage, StandardFonts, rgb } from "pdf-lib";
import type { SyncTexRecord } from "./types";

/**
 * Instant Preview Engine
 * ----------------------
 * A zero-dependency, sub-50ms approximate LaTeX resume typesetter built on pdf-lib.
 * It understands the core resume macro vocabulary (\resumeSection, \resumeSubheading,
 * \resumeItem, \textbf, \href, center/itemize, etc.) and emits SyncTeX-compatible
 * line mappings so click-to-jump works even before the WASM/Server TeX engine is ready.
 *
 * This is NOT a TeX replacement — it's the "typing feedback" layer; the real TeX
 * engines (BusyTeX WASM / Cloud Run TeX Live) provide pixel-exact typography.
 */

type Style = { bold?: boolean; italic?: boolean; size: number; color?: [number, number, number] };

type Block =
  | { kind: "name"; text: string; line: number; align: "center" | "left" }
  | { kind: "text"; text: string; line: number; style: Style; align: "center" | "left" }
  | { kind: "section"; text: string; line: number }
  | { kind: "subheading"; a: string; b: string; c: string; d: string; line: number }
  | { kind: "project"; a: string; b: string; line: number }
  | { kind: "bullet"; text: string; line: number }
  | { kind: "space"; pts: number; line: number };

const PAGE_W = 612;
const PAGE_H = 792;

function readGroup(src: string, start: number): { content: string; end: number } | null {
  let i = start;
  while (i < src.length && /\s/.test(src[i])) i++;
  if (src[i] !== "{") return null;
  let depth = 0;
  for (let j = i; j < src.length; j++) {
    const ch = src[j];
    if (ch === "\\") {
      j++;
      continue;
    }
    if (ch === "{") depth++;
    else if (ch === "}") {
      depth--;
      if (depth === 0) return { content: src.slice(i + 1, j), end: j + 1 };
    }
  }
  return null;
}

/** Convert inline LaTeX to plain display text (bold markers removed). */
export function inlineToText(s: string): string {
  let out = s;
  // \href{url}{text} -> text
  for (let guard = 0; guard < 20 && out.includes("\\href"); guard++) {
    const idx = out.indexOf("\\href");
    const g1 = readGroup(out, idx + 5);
    if (!g1) break;
    const g2 = readGroup(out, g1.end);
    if (!g2) break;
    out = out.slice(0, idx) + g2.content + out.slice(g2.end);
  }
  return out
    .replace(/\\textbackslash\{\}/g, "\\")
    .replace(/\\textasciitilde\{\}/g, "~")
    .replace(/\\textasciicircum\{\}/g, "^")
    .replace(/\\textbullet\\?\s*/g, "• ")
    .replace(/\$\|\$/g, "|")
    .replace(/\\\\(\[[^\]]*\])?/g, " ")
    .replace(/\\(?:vspace|hspace)\*?\{[^}]*\}/g, " ")
    .replace(/\\color\{[^}]*\}/g, "")
    .replace(/\\(?:textbf|textit|emph|small|footnotesize|normalsize|large|Large|LARGE|Huge|huge|scshape|bfseries|itshape|underline|MakeUppercase|textsc|mbox)\b\s*/g, "")
    .replace(/\\hfill\b/g, "   ")
    .replace(/\\([%&$#_{}])/g, "$1")
    .replace(/---/g, "\u2014")
    .replace(/--/g, "\u2013")
    .replace(/``|''/g, '"')
    .replace(/\\[a-zA-Z@]+\*?/g, "")
    .replace(/[{}]/g, "")
    .replace(/~/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function lineAt(src: string, offset: number, baseLine: number): number {
  let n = baseLine;
  for (let i = 0; i < offset && i < src.length; i++) if (src[i] === "\n") n++;
  return n;
}

function stripComments(src: string): string {
  // Preserve line structure; drop unescaped % comments
  return src
    .split("\n")
    .map((l) => {
      for (let i = 0; i < l.length; i++) {
        if (l[i] === "%" && (i === 0 || l[i - 1] !== "\\")) return l.slice(0, i);
      }
      return l;
    })
    .join("\n");
}

export function parseResumeBlocks(tex: string): Block[] {
  const beginIdx = tex.indexOf("\\begin{document}");
  const endIdx = tex.lastIndexOf("\\end{document}");
  if (beginIdx < 0) return [];
  const bodyStart = beginIdx + "\\begin{document}".length;
  const baseLine = tex.slice(0, bodyStart).split("\n").length;
  const body = stripComments(tex.slice(bodyStart, endIdx > 0 ? endIdx : undefined));

  const blocks: Block[] = [];
  let center = false;
  let pendingText = "";
  let pendingLine = baseLine;
  let nameDone = false;

  const flushText = () => {
    const t = inlineToText(pendingText);
    if (t) {
      if (!nameDone && center) {
        // first centered text = name
        blocks.push({ kind: "name", text: t, line: pendingLine, align: "center" });
        nameDone = true;
      } else {
        blocks.push({
          kind: "text",
          text: t,
          line: pendingLine,
          style: { size: 9.6 },
          align: center ? "center" : "left",
        });
      }
    }
    pendingText = "";
  };

  let i = 0;
  while (i < body.length) {
    const ch = body[i];

    if (ch === "\\") {
      const m = body.slice(i).match(/^\\([a-zA-Z@]+)\*?/);
      const cmd = m?.[1] ?? "";
      const line = lineAt(body, i, baseLine);

      if (cmd === "begin" || cmd === "end") {
        const g = readGroup(body, i + m![0].length);
        const env = g?.content ?? "";
        if (env === "center") {
          flushText();
          center = cmd === "begin";
        }
        if (env === "itemize" || env === "list" || env === "minipage" || env === "tabularx") flushText();
        if (env === "list" && cmd === "begin") {
          // \begin{list}{label}{settings} — skip both argument groups
          const g1 = g ? readGroup(body, g.end) : null;
          const g2 = g1 ? readGroup(body, g1.end) : null;
          i = g2 ? g2.end : g1 ? g1.end : g ? g.end : i + m![0].length;
          continue;
        }
        i = g ? g.end : i + m![0].length;
        // skip optional [..] and {..} args of environments like itemize[...] or minipage{..}
        while (body[i] === "[" ) {
          const close = body.indexOf("]", i);
          i = close > 0 ? close + 1 : i + 1;
        }
        if (cmd === "begin" && (env === "minipage" || env === "tabularx")) {
          const extra = readGroup(body, i);
          if (extra) i = extra.end;
          if (env === "tabularx") {
            const cols = readGroup(body, i);
            if (cols) i = cols.end;
          }
        }
        continue;
      }

      if (cmd === "resumeSection" || cmd === "section") {
        flushText();
        const g = readGroup(body, i + m![0].length);
        if (g) {
          blocks.push({ kind: "section", text: inlineToText(g.content), line });
          i = g.end;
          continue;
        }
      }

      if (cmd === "resumeSubheading") {
        flushText();
        let pos = i + m![0].length;
        const args: string[] = [];
        for (let k = 0; k < 4; k++) {
          const g = readGroup(body, pos);
          if (!g) break;
          args.push(inlineToText(g.content));
          pos = g.end;
        }
        if (args.length === 4) {
          blocks.push({ kind: "subheading", a: args[0], b: args[1], c: args[2], d: args[3], line });
          i = pos;
          continue;
        }
      }

      if (cmd === "resumeProjectHeading") {
        flushText();
        let pos = i + m![0].length;
        const args: string[] = [];
        for (let k = 0; k < 2; k++) {
          const g = readGroup(body, pos);
          if (!g) break;
          args.push(inlineToText(g.content));
          pos = g.end;
        }
        if (args.length === 2) {
          blocks.push({ kind: "project", a: args[0], b: args[1], line });
          i = pos;
          continue;
        }
      }

      if (cmd === "resumeItem" || cmd === "resumeSubItem") {
        flushText();
        const g = readGroup(body, i + m![0].length);
        if (g) {
          blocks.push({ kind: "bullet", text: inlineToText(g.content), line });
          i = g.end;
          continue;
        }
      }

      if (cmd === "item") {
        flushText();
        // capture until next \item / \end / \resumeItem
        const rest = body.slice(i + m![0].length);
        const stop = rest.search(/\\item\b|\\end\{|\\resumeItem|\\resumeBulletListEnd|\\resumeItemListEnd/);
        const content = stop >= 0 ? rest.slice(0, stop) : rest;
        const text = inlineToText(content);
        if (text) blocks.push({ kind: "bullet", text, line });
        i = i + m![0].length + (stop >= 0 ? stop : rest.length);
        continue;
      }

      if (cmd === "resumeBulletListStart" || cmd === "resumeBulletListEnd" || cmd === "resumeSubHeadingListStart" || cmd === "resumeSubHeadingListEnd" || cmd === "resumeItemListStart" || cmd === "resumeItemListEnd" || cmd === "hrule" || cmd === "noindent" || cmd === "par") {
        if (cmd === "par") flushText();
        i += m![0].length;
        if (cmd === "hrule") {
          const h = body.slice(i).match(/^\s*height\s*[\d.]+pt/);
          if (h) i += h[0].length;
        }
        continue;
      }

      if (cmd === "vspace") {
        const g = readGroup(body, i + m![0].length);
        if (g) {
          const ptMatch = g.content.trim().match(/^(-?[\d.]+)\s*(pt|in|em|baselineskip)?$/i);
          if (ptMatch) {
            const val = parseFloat(ptMatch[1]);
            const unit = (ptMatch[2] || "pt").toLowerCase();
            const pts =
              unit === "in" ? val * 72 : unit === "em" ? val * 10 : unit === "baselineskip" ? val * 12 : val;
            if (pts > 0 && pts <= 48) {
              flushText();
              blocks.push({ kind: "space", pts, line });
            }
          }
          i = g.end;
        } else {
          i += m![0].length;
        }
        continue;
      }

      if (cmd === "\\" || body.startsWith("\\\\", i)) {
        // line break
        if (pendingText.trim()) flushText();
        i += 2;
        if (body[i] === "[") {
          const close = body.indexOf("]", i);
          i = close > 0 ? close + 1 : i;
        }
        continue;
      }

      if (!cmd && body[i + 1] === "\\") {
        if (pendingText.trim()) flushText();
        i += 2;
        if (body[i] === "[") {
          const close = body.indexOf("]", i);
          i = close > 0 ? close + 1 : i;
        }
        continue;
      }

      // Inline commands: keep in pending text buffer
      if (!pendingText.trim()) pendingLine = line;
      if (m) {
        pendingText += m[0];
        i += m[0].length;
      } else {
        pendingText += body.slice(i, i + 2);
        i += 2;
      }
      continue;
    }

    if (ch === "\n" && body[i + 1] === "\n") {
      flushText();
      i += 2;
      continue;
    }

    if (!pendingText.trim() && !/\s/.test(ch)) pendingLine = lineAt(body, i, baseLine);
    pendingText += ch;
    i++;
  }
  flushText();
  return blocks;
}

function wrap(text: string, font: PDFFont, size: number, maxWidth: number): string[] {
  const words = text.split(/\s+/).filter(Boolean);
  const lines: string[] = [];
  let cur = "";
  for (const w of words) {
    const trial = cur ? `${cur} ${w}` : w;
    if (safeWidth(font, trial, size) <= maxWidth) cur = trial;
    else {
      if (cur) lines.push(cur);
      cur = w;
    }
  }
  if (cur) lines.push(cur);
  return lines.length ? lines : [""];
}

/** WinAnsi-safe text for standard PDF fonts */
function sanitize(t: string): string {
  return t
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u201C\u201D]/g, '"')
    .replace(/\u2022/g, "\u2022")
    .replace(/[^\x20-\x7E\u00A0-\u00FF\u2013\u2014\u2022\u20AC]/g, "");
}

function safeWidth(font: PDFFont, t: string, size: number) {
  return font.widthOfTextAtSize(sanitize(t), size);
}

export interface InstantPreviewOptions {
  marginIn: number;
  fontSizePt: number;
  sans: boolean;
  accent: [number, number, number];
  lineSpacing: number;
}

export async function renderInstantPreview(
  tex: string,
  opts: InstantPreviewOptions
): Promise<{ pdf: Uint8Array; pageCount: number; synctex: SyncTexRecord[]; text: string }> {
  const doc = await PDFDocument.create();
  doc.setTitle("Resume (Instant Preview)");
  doc.setProducer("TeXResume Studio Instant Preview");

  const regular = await doc.embedFont(opts.sans ? StandardFonts.Helvetica : StandardFonts.TimesRoman);
  const bold = await doc.embedFont(opts.sans ? StandardFonts.HelveticaBold : StandardFonts.TimesRomanBold);
  const italic = await doc.embedFont(opts.sans ? StandardFonts.HelveticaOblique : StandardFonts.TimesRomanItalic);

  const margin = opts.marginIn * 72;
  const contentW = PAGE_W - margin * 2;
  const base = opts.fontSizePt * (opts.sans ? 0.93 : 1);
  const lh = 1.22 * opts.lineSpacing;
  const accent = rgb(opts.accent[0] / 255, opts.accent[1] / 255, opts.accent[2] / 255);
  const muted = rgb(0.29, 0.33, 0.39);
  const black = rgb(0.07, 0.07, 0.09);

  const blocks = parseResumeBlocks(tex);
  const synctex: SyncTexRecord[] = [];
  const textOut: string[] = [];

  let page: PDFPage = doc.addPage([PAGE_W, PAGE_H]);
  let pageNo = 1;
  let y = margin; // distance from top

  const ensure = (needed: number) => {
    if (y + needed > PAGE_H - margin) {
      page = doc.addPage([PAGE_W, PAGE_H]);
      pageNo++;
      y = margin;
    }
  };

  const draw = (t: string, x: number, size: number, font: PDFFont, color = black) => {
    page.drawText(sanitize(t), { x, y: PAGE_H - y - size * 0.78, size, font, color });
  };

  const record = (line: number, x: number, h: number, w = contentW) => {
    synctex.push({ page: pageNo, line, x, y: y + h * 0.8, width: w, height: h });
  };

  for (const b of blocks) {
    switch (b.kind) {
      case "name": {
        const size = base * 2.1;
        ensure(size * 1.3);
        const w = safeWidth(bold, b.text, size);
        const x = b.align === "center" ? (PAGE_W - w) / 2 : margin;
        record(b.line, x, size, w);
        draw(b.text, x, size, bold, b.align === "left" ? accent : black);
        textOut.push(b.text);
        y += size * 1.25;
        break;
      }
      case "text": {
        const size = base * 0.92;
        const lines = wrap(b.text, regular, size, contentW);
        for (const ln of lines) {
          ensure(size * lh);
          const w = safeWidth(regular, ln, size);
          const x = b.align === "center" ? (PAGE_W - w) / 2 : margin;
          record(b.line, x, size, w);
          draw(ln, x, size, regular, b.align === "center" ? muted : black);
          y += size * lh;
        }
        textOut.push(b.text);
        y += 1;
        break;
      }
      case "section": {
        const size = base * 1.12;
        y += 14;
        ensure(size * 1.8 + 24);
        record(b.line, margin, size);
        draw(b.text.toUpperCase(), margin, size, bold, accent);
        y += size * 1.18;
        page.drawLine({
          start: { x: margin, y: PAGE_H - y },
          end: { x: PAGE_W - margin, y: PAGE_H - y },
          thickness: 0.75,
          color: accent,
        });
        y += 8;
        textOut.push(b.text.toUpperCase());
        break;
      }
      case "subheading": {
        const size = base;
        y += 3;
        ensure(size * lh * 2 + 4);
        record(b.line, margin, size * 2);
        draw(b.a, margin, size, bold);
        const bw = safeWidth(bold, b.b, size);
        draw(b.b, PAGE_W - margin - bw, size, bold);
        y += size * lh;
        const s2 = size * 0.9;
        draw(b.c, margin, s2, italic);
        const dw = safeWidth(italic, b.d, s2);
        draw(b.d, PAGE_W - margin - dw, s2, italic);
        y += s2 * lh + 3;
        textOut.push(`${b.a} ${b.b}`, `${b.c} ${b.d}`);
        break;
      }
      case "project": {
        const size = base;
        y += 3;
        ensure(size * lh + 4);
        record(b.line, margin, size);
        const bw = safeWidth(italic, b.b, size * 0.9);
        const maxA = contentW - bw - 12;
        const aLines = wrap(b.a, bold, size, maxA);
        aLines.forEach((ln, idx) => {
          ensure(size * lh);
          draw(ln, margin, size, bold);
          if (idx === 0) draw(b.b, PAGE_W - margin - bw, size * 0.9, italic);
          y += size * lh;
        });
        y += 2;
        textOut.push(`${b.a} ${b.b}`);
        break;
      }
      case "bullet": {
        const size = base * 0.92;
        const indent = margin + 14;
        const lines = wrap(b.text, regular, size, contentW - 14);
        lines.forEach((ln, idx) => {
          ensure(size * lh);
          record(b.line, indent, size);
          if (idx === 0) draw("\u2022", margin + 4, size, regular);
          draw(ln, indent, size, regular);
          y += size * lh;
        });
        y += 1.2;
        textOut.push(`• ${b.text}`);
        break;
      }
      case "space":
        y += b.pts;
        break;
    }
  }

  const pdf = await doc.save();
  return { pdf, pageCount: pageNo, synctex, text: textOut.join("\n") };
}
