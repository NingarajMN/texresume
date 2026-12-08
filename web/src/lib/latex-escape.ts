import type { LatexDiagnostic } from "./types";

const ESCAPE_MAP: Record<string, string> = {
  "\\": "\\textbackslash{}",
  "{": "\\{",
  "}": "\\}",
  "$": "\\$",
  "&": "\\&",
  "#": "\\#",
  "^": "\\textasciicircum{}",
  "_": "\\_",
  "~": "\\textasciitilde{}",
  "%": "\\%",
};

/**
 * Deterministically escape user text so Form Mode NEVER breaks LaTeX compilation
 * (e.g. "Increased revenue 20% & saved $50k on C_sharp" compiles cleanly!).
 */
export function escapeLatex(input: string): string {
  if (!input) return "";
  return input
    .replace(/[\\{}$&#^_~%]/g, (ch) => ESCAPE_MAP[ch] ?? ch)
    .replace(/\u2013/g, "--")
    .replace(/\u2014/g, "---")
    .replace(/\u2018|\u2019/g, "'")
    .replace(/\u201C/g, "``")
    .replace(/\u201D/g, "''")
    .replace(/\u2022/g, "-")
    .trim();
}

/**
 * Allow intentional lightweight **bold** markup inside resume bullets while escaping everything else.
 */
export function escapeLatexWithBold(input: string): string {
  if (!input) return "";
  const parts = input.split(/(\*\*[^*]+\*\*)/g);
  return parts
    .map((part) => {
      if (part.startsWith("**") && part.endsWith("**") && part.length > 4) {
        return `\\textbf{${escapeLatex(part.slice(2, -2))}}`;
      }
      return escapeLatex(part);
    })
    .join("");
}

export function escapeUrl(raw: string): string {
  if (!raw) return "";
  const trimmed = raw.trim();
  // Explicitly block dangerous URI schemes (XSS / local file injection in PDF annotations)
  if (/^(javascript|data|vbscript|file):/i.test(trimmed)) return "";
  const withScheme = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
  return withScheme.replace(/%/g, "\\%").replace(/#/g, "\\#");
}

export function displayUrl(raw: string): string {
  return escapeLatex(raw.trim().replace(/^https?:\/\/(www\.)?/i, "").replace(/\/$/, ""));
}

/**
 * Fast client-side LaTeX pre-flight linter for instant red/yellow gutter feedback
 * before compilation even returns (catches the #1 Overleaf beginner mistakes!).
 */
export function lintLatexSource(tex: string): LatexDiagnostic[] {
  const diagnostics: LatexDiagnostic[] = [];
  const lines = tex.split(/\r?\n/);

  let braceBalance = 0;
  let inDocument = false;
  const envStack: Array<{ name: string; line: number }> = [];

  for (let idx = 0; idx < lines.length; idx++) {
    const lineNum = idx + 1;
    const rawLine = lines[idx];

    // Strip unescaped % comments for syntax analysis
    let codePart = rawLine;
    for (let c = 0; c < rawLine.length; c++) {
      if (rawLine[c] === "%" && (c === 0 || rawLine[c - 1] !== "\\")) {
        // Check if user accidentally wrote a percentage like "25% faster" inside document body!
        if (inDocument && c > 0 && /\d/.test(rawLine[c - 1])) {
          diagnostics.push({
            line: lineNum,
            severity: "warning",
            title: "Possible unescaped '%' after a number",
            detail: `Text after '%' on line ${lineNum} is treated as a LaTeX comment and hidden from the PDF.`,
            suggestion: "Use '\\%' for percentages (e.g., '25\\% faster').",
            raw: rawLine.trim(),
          });
        }
        codePart = rawLine.slice(0, c);
        break;
      }
    }

    if (codePart.includes("\\begin{document}")) {
      inDocument = true;
    }

    // Security check warning
    if (/\\write\s*18\b|\\openin\b|\\directlua\b/i.test(codePart)) {
      diagnostics.push({
        line: lineNum,
        severity: "error",
        title: "Restricted TeX primitive detected",
        detail: "Shell execution (\\write18) and raw host file I/O are blocked in sandboxed compilation.",
        suggestion: "Remove restricted TeX system primitives.",
        raw: rawLine.trim(),
      });
    }

    // Unescaped & outside tabular environments
    const insideTabular = envStack.some((e) => e.name.startsWith("tabular") || e.name === "align");
    if (inDocument && !insideTabular && /(^|[^\\])&/.test(codePart)) {
      diagnostics.push({
        line: lineNum,
        severity: "error",
        title: "Unescaped ampersand '&'",
        detail: `Found raw '&' outside a table on line ${lineNum}.`,
        suggestion: "Escape it as '\\&' (e.g., 'R\\&D' or 'Data \\& AI').",
        raw: rawLine.trim(),
      });
    }

    // Unescaped _ outside math mode ($...$) and URLs (\href/\url)
    if (
      inDocument &&
      !codePart.includes("\\href") &&
      !codePart.includes("\\url") &&
      !codePart.includes("$") &&
      /(^|[^\\])_/.test(codePart)
    ) {
      diagnostics.push({
        line: lineNum,
        severity: "error",
        title: "Unescaped underscore '_'",
        detail: `Raw '_' outside math mode triggers 'Missing $ inserted' on line ${lineNum}.`,
        suggestion: "Replace '_' with '\\_' in plain text.",
        raw: rawLine.trim(),
      });
    }

    // Track \begin{...} and \end{...}
    const envMatches = codePart.matchAll(/\\(begin|end)\{([^}]+)\}/g);
    for (const match of envMatches) {
      const kind = match[1];
      const name = match[2];
      if (kind === "begin") {
        envStack.push({ name, line: lineNum });
      } else {
        const top = envStack.pop();
        if (!top || top.name !== name) {
          diagnostics.push({
            line: lineNum,
            severity: "error",
            title: `Mismatched \\end{${name}}`,
            detail: top
              ? `Expected \\end{${top.name}} (opened on line ${top.line}), found \\end{${name}}.`
              : `Found \\end{${name}} without a matching \\begin{${name}}.`,
            suggestion: "Ensure every \\begin{env} has a matching \\end{env}.",
            raw: rawLine.trim(),
          });
        }
      }
    }

    // Track brace balance (ignoring escaped \{ and \})
    for (let c = 0; c < codePart.length; c++) {
      const prevEsc = c > 0 && codePart[c - 1] === "\\" && (c < 2 || codePart[c - 2] !== "\\");
      if (prevEsc) continue;
      if (codePart[c] === "{") braceBalance++;
      if (codePart[c] === "}") {
        braceBalance--;
        if (braceBalance < 0) {
          diagnostics.push({
            line: lineNum,
            severity: "error",
            title: "Extra closing brace '}'",
            detail: `Unmatched '}' on line ${lineNum}.`,
            suggestion: "Remove the extra '}' or add its matching opening '{'.",
            raw: rawLine.trim(),
          });
          braceBalance = 0;
        }
      }
    }
  }

  if (braceBalance > 0) {
    diagnostics.push({
      line: lines.length,
      severity: "error",
      title: `Unclosed curly brace (${braceBalance} missing '}')`,
      detail: `Document ended with ${braceBalance} unclosed '{' brace(s).`,
      suggestion: "Check recent edits for a missing closing '}'.",
      raw: "EOF",
    });
  }

  if (envStack.length > 0) {
    const unclosed = envStack[envStack.length - 1];
    diagnostics.push({
      line: unclosed.line,
      severity: "error",
      title: `Unclosed environment \\begin{${unclosed.name}}`,
      detail: `Opened on line ${unclosed.line} without a matching \\end{${unclosed.name}}.`,
      suggestion: `Add \\end{${unclosed.name}} before the end of your document.`,
      raw: `\\begin{${unclosed.name}}`,
    });
  }

  return diagnostics;
}
