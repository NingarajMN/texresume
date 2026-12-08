"""Pure-Python defense-in-depth LaTeX static security validator."""

from __future__ import annotations

import hmac
import re

MAX_SOURCE_BYTES = 200_000  # 200 KB max .tex payload

FORBIDDEN_PATTERNS: list[tuple[re.Pattern[str], str]] = [
    (re.compile(r"\\write(?![a-zA-Z])\s*18\b", re.IGNORECASE), "Shell escape (\\write18) is forbidden."),
    (re.compile(r"\\immediate(?![a-zA-Z])\s*\\write(?![a-zA-Z])\s*18\b", re.IGNORECASE), "Shell escape is forbidden."),
    (re.compile(r"\\pdfshellescape(?![a-zA-Z])", re.IGNORECASE), "Shell escape probing is forbidden."),
    (re.compile(r"\\usepackage(?:\[[^\]]*\])?\{[^}]*\b(?:shellesc|bashful|pythontex|minted)\b", re.IGNORECASE), "Shell-executing LaTeX packages are forbidden."),
    (re.compile(r"\\input(?![a-zA-Z])\s*\|", re.IGNORECASE), "Piped shell input (\\input|) is forbidden."),
    (re.compile(r"\\input(?![a-zA-Z])\s*\{?\s*[\"|/\\]|\.\./", re.IGNORECASE), "External path inclusion is forbidden."),
    (re.compile(r"\\include(?![a-zA-Z])\s*\{?\s*(?:/|\\|\.\.)", re.IGNORECASE), "External path inclusion is forbidden."),
    (re.compile(r"\\(?:openin|openout|newwrite|read)(?![a-zA-Z])", re.IGNORECASE), "Raw TeX file I/O primitives are forbidden."),
    (re.compile(r"\\catcode(?![a-zA-Z])\s*`?\\?0\b", re.IGNORECASE), "Unsafe catcode manipulation is forbidden."),
    (re.compile(r"\\(?:directlua|luaexec|latelua)(?![a-zA-Z])", re.IGNORECASE), "Arbitrary Lua execution is forbidden."),
    (re.compile(r"\\csname\s*write\s*\\endcsname", re.IGNORECASE), "Obfuscated \\write primitive is forbidden."),
]


class LatexSecurityError(ValueError):
    def __init__(self, status_code: int, message: str) -> None:
        super().__init__(message)
        self.status_code = status_code


def validate_tex_security(tex_source: str) -> None:
    """Reject oversized or clearly malicious TeX payloads before execution."""
    encoded = tex_source.encode("utf-8", errors="ignore")
    if len(encoded) > MAX_SOURCE_BYTES:
        raise LatexSecurityError(
            413,
            f"LaTeX source exceeds maximum allowed size ({MAX_SOURCE_BYTES // 1000} KB).",
        )
    for pattern, reason in FORBIDDEN_PATTERNS:
        if pattern.search(tex_source):
            raise LatexSecurityError(400, f"Blocked unsafe LaTeX construct: {reason}")


def verify_shared_secret(expected: str, provided: str | None) -> bool:
    """Constant-time shared secret verification."""
    if not expected:
        return True
    if not provided:
        return False
    return hmac.compare_digest(expected.encode("utf-8"), provided.encode("utf-8"))
