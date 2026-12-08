"""LaTeX .log friendly error parser and .synctex.gz coordinate parser."""

from __future__ import annotations

import gzip
import re
from typing import Any


# 1 TeX scaled point (sp) = 1 / 65536 pt
SP_PER_PT = 65536.0


def parse_latex_log(log_text: str) -> dict[str, list[dict[str, Any]]]:
    """Parse raw TeX .log output into Overleaf-style structured errors and warnings."""
    errors: list[dict[str, Any]] = []
    warnings: list[dict[str, Any]] = []
    lines = log_text.splitlines()

    i = 0
    while i < len(lines):
        line = lines[i]

        # Standard TeX fatal/error line starts with "! "
        if line.startswith("! "):
            raw_msg = line[2:].strip()
            context_lines: list[str] = [line]
            line_num: int | None = None

            # Inspect next ~8 lines for "l.<num> ..."
            for j in range(i + 1, min(i + 10, len(lines))):
                context_lines.append(lines[j])
                m = re.match(r"^l\.(\d+)\s*(.*)$", lines[j])
                if m:
                    line_num = int(m.group(1))
                    break

            title, suggestion = _diagnose_error(raw_msg, "\n".join(context_lines))
            errors.append(
                {
                    "line": line_num,
                    "severity": "error",
                    "title": title,
                    "detail": raw_msg,
                    "suggestion": suggestion,
                    "raw": "\n".join(context_lines[:6]),
                }
            )
            i += 1
            continue

        # Overfull / Underfull hbox / vbox warnings
        hbox = re.match(
            r"^(Overfull|Underfull)\s+\\(hbox|vbox)\s+\(([^)]+)\).*lines?\s+(\d+)",
            line,
        )
        if hbox:
            kind, box_type, amount, line_str = hbox.groups()
            warnings.append(
                {
                    "line": int(line_str),
                    "severity": "warning",
                    "title": f"{kind} \\{box_type} ({amount})",
                    "detail": line.strip(),
                    "suggestion": (
                        "Text slightly overflows the margin. Shorten a word, add a line break, "
                        "or slightly widen margins."
                        if kind == "Overfull"
                        else "Loose line spacing detected; usually harmless."
                    ),
                    "raw": line.strip(),
                }
            )
            i += 1
            continue

        # LaTeX Warning / Package Warning
        pkg_warn = re.match(r"^(LaTeX|Package\s+\S+)\s+Warning:\s*(.+)$", line)
        if pkg_warn:
            source, msg = pkg_warn.groups()
            line_match = re.search(r"input line (\d+)", msg)
            warnings.append(
                {
                    "line": int(line_match.group(1)) if line_match else None,
                    "severity": "warning",
                    "title": f"{source} Warning",
                    "detail": msg.strip(),
                    "suggestion": "Check package options or cross-references.",
                    "raw": line.strip(),
                }
            )

        i += 1

    return {"errors": errors, "warnings": warnings[:30]}


def _diagnose_error(raw_msg: str, context: str) -> tuple[str, str]:
    """Translate cryptic TeX error messages into plain-English resume tips."""
    lower = raw_msg.lower()

    if "undefined control sequence" in lower:
        cmd_match = re.search(r"(\\[A-Za-z@]+)\s*$", context, re.MULTILINE)
        cmd = cmd_match.group(1) if cmd_match else "a macro"
        return (
            f"Undefined command: {cmd}",
            f"Check spelling of {cmd} or make sure the required package/macro is defined in the preamble.",
        )

    if "missing $ inserted" in lower:
        return (
            "Unescaped special character (likely _ or ^ or $)",
            "In LaTeX text, underscores (_) and carets (^) trigger math mode. Escape them as \\_ or \\$ (e.g., C\\_sharp or \\$50k).",
        )

    if "misplaced alignment tab character &" in lower:
        return (
            "Unescaped ampersand (&)",
            "Replace '&' with '\\&' in normal text (e.g., 'R\\&D' or 'AT\\&T'). Unescaped '&' is reserved for tables.",
        )

    if "extra }" in lower or "missing } inserted" in lower or "runaway argument" in lower:
        return (
            "Mismatched curly braces { }",
            "Count opening '{' and closing '}' braces around this line — one is missing or extra.",
        )

    if "file `" in lower and "not found" in lower:
        return (
            "Missing LaTeX package or file",
            "This template references a .sty/.cls file not bundled in the slim TeX image. Switch to a built-in package or remove the unused \\usepackage line.",
        )

    if "emergency stop" in lower:
        return (
            "Compilation halted on fatal syntax error",
            "Fix the first error reported above this line and recompile.",
        )

    return (
        raw_msg[:90] or "LaTeX Compilation Error",
        "Inspect the highlighted line for unescaped %, &, $, _, or unclosed braces.",
    )


def parse_synctex_gz(synctex_bytes: bytes, target_filename: str = "resume.tex") -> list[dict[str, Any]]:
    """Parse a .synctex.gz binary into compact line <-> PDF point coordinate blocks.

    Returns a list of { page, line, x, y, width, height } in PDF points (origin top-left).
    """
    if not synctex_bytes:
        return []

    try:
        text = gzip.decompress(synctex_bytes).decode("utf-8", errors="replace")
    except OSError:
        # Handle uncompressed synctex text gracefully
        text = synctex_bytes.decode("utf-8", errors="replace")

    target_tags: set[str] = set()
    current_page = 0
    records: list[dict[str, Any]] = []
    seen_line_page: set[tuple[int, int]] = set()

    for raw_line in text.splitlines():
        if raw_line.startswith("Input:"):
            # Format: Input:<tag>:<filepath>
            parts = raw_line.split(":", 2)
            if len(parts) == 3 and target_filename in parts[2].replace("\\", "/"):
                target_tags.add(parts[1])
            continue

        if raw_line.startswith("{"):
            # Page start: {<page_num>
            page_str = raw_line[1:].strip()
            if page_str.isdigit():
                current_page = int(page_str)
            continue

        if current_page <= 0:
            continue

        # Horizontal / vertical / current-point records:
        # h<tag>,<line>:<h>,<v>:<W>,<H>,<D>  or  x<tag>,<line>:<h>,<v>
        if raw_line and raw_line[0] in ("h", "v", "x", "g", "("):
            m = re.match(
                r"^[hvxg(](\d+),(\d+)(?:,\d+)?:(-?\d+),(-?\d+)(?::(-?\d+),(-?\d+),(-?\d+))?",
                raw_line,
            )
            if not m:
                continue
            tag, line_str, h_str, v_str, w_str, ht_str, _d_str = m.groups()
            if target_tags and tag not in target_tags:
                continue

            line_num = int(line_str)
            if line_num <= 0:
                continue

            key = (current_page, line_num)
            if key in seen_line_page:
                continue
            seen_line_page.add(key)

            x_pt = round(int(h_str) / SP_PER_PT, 2)
            y_pt = round(int(v_str) / SP_PER_PT, 2)
            w_pt = round(abs(int(w_str)) / SP_PER_PT, 2) if w_str else 180.0
            h_pt = round(abs(int(ht_str)) / SP_PER_PT, 2) if ht_str else 12.0

            records.append(
                {
                    "page": current_page,
                    "line": line_num,
                    "x": max(0.0, x_pt),
                    "y": max(0.0, y_pt),
                    "width": max(24.0, w_pt),
                    "height": max(10.0, h_pt),
                }
            )

    records.sort(key=lambda r: (r["page"], r["y"], r["line"]))
    return records
