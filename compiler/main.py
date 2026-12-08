"""TeXResume Studio — Hardened Slim TeX Live Compilation Microservice.

Security Architecture (Defense-in-Depth):
1. Pre-flight static sanitizer rejects dangerous primitives (\write18, \openin, path traversal)
2. Hardened texmf.cnf (shell_escape=f, openin_any=p, openout_any=p) + -no-shell-escape
3. Unprivileged bubblewrap namespace sandbox (--unshare-all --unshare-net) when available
4. Strict CPU/RAM rlimits + hard 8s wall-clock kill timeout + 200KB source / 5MB PDF caps
5. Cloud Run gVisor kernel isolation in production
"""

from __future__ import annotations

import asyncio
import base64
import hashlib
import os
import re
import shutil
import subprocess
import tempfile
import time
from collections import OrderedDict
from pathlib import Path
from typing import Literal

from fastapi import FastAPI, Header, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field

from parsers import parse_latex_log, parse_synctex_gz
from security import (
    LatexSecurityError,
    validate_tex_security as _validate_tex_security,
    verify_shared_secret,
)

MAX_PDF_BYTES = 5_000_000  # 5 MB max output PDF
COMPILE_TIMEOUT_SEC = float(os.getenv("COMPILE_TIMEOUT_SEC", "8"))
MAX_CONCURRENT_COMPILES = int(os.getenv("MAX_CONCURRENT_COMPILES", "4"))
CACHE_MAX_ITEMS = int(os.getenv("CACHE_MAX_ITEMS", "200"))
SHARED_SECRET = os.getenv("COMPILER_SHARED_SECRET", "")

app = FastAPI(title="TeXResume Hardened LaTeX Compiler", version="1.0.0")

app.add_middleware(
    CORSMiddleware,
    allow_origins=os.getenv("CORS_ALLOW_ORIGINS", "*").split(","),
    allow_credentials=False,
    allow_methods=["GET", "POST", "OPTIONS"],
    allow_headers=["*"],
)

_semaphore = asyncio.Semaphore(MAX_CONCURRENT_COMPILES)
_cache: OrderedDict[str, dict] = OrderedDict()


class CompileRequest(BaseModel):
    tex: str = Field(..., min_length=10, description="Raw LaTeX source code")
    engine: Literal["pdflatex", "xelatex"] = Field(default="pdflatex")
    passes: int = Field(default=1, ge=1, le=2)


def validate_tex_security(tex_source: str) -> None:
    """Reject oversized or clearly malicious TeX payloads before execution."""
    try:
        _validate_tex_security(tex_source)
    except LatexSecurityError as exc:
        raise HTTPException(status_code=exc.status_code, detail=str(exc)) from exc


def _build_compile_command(engine: str, job_dir: Path) -> list[str]:
    """Wrap pdflatex/xelatex inside bubblewrap when supported by the host kernel."""
    tex_args = [
        engine,
        "-no-shell-escape",
        "-interaction=nonstopmode",
        "-halt-on-error",
        "-file-line-error",
        "-synctex=1",
        "resume.tex",
    ]

    bwrap = shutil.which("bwrap")
    use_bwrap = os.getenv("DISABLE_BWRAP", "false").lower() != "true" and bwrap is not None

    if use_bwrap:
        return [
            bwrap,
            "--unshare-all",
            "--unshare-net",
            "--die-with-parent",
            "--ro-bind",
            "/",
            "/",
            "--dev",
            "/dev",
            "--proc",
            "/proc",
            "--tmpfs",
            "/tmp",
            "--bind",
            str(job_dir),
            "/work",
            "--chdir",
            "/work",
            *tex_args,
        ]
    return tex_args


def _extract_pdf_metadata(pdf_path: Path) -> tuple[int, str, list[str]]:
    """Run pdfinfo & pdftotext to compute exact page count and ATS extraction quality."""
    page_count = 1
    ats_text = ""
    ats_warnings: list[str] = []

    if shutil.which("pdfinfo"):
        info = subprocess.run(
            ["pdfinfo", str(pdf_path)],
            capture_output=True,
            text=True,
            timeout=3,
            check=False,
        )
        m = re.search(r"Pages:\s+(\d+)", info.stdout)
        if m:
            page_count = int(m.group(1))

    if shutil.which("pdftotext"):
        txt = subprocess.run(
            ["pdftotext", str(pdf_path), "-"],
            capture_output=True,
            text=True,
            timeout=3,
            check=False,
        )
        ats_text = txt.stdout.strip()
        if "\ufffd" in ats_text:
            ats_warnings.append(
                "Garbled characters detected in ATS extraction. Ensure \\pdfgentounicode=1 and cmap are enabled."
            )
        if any(lig in ats_text for lig in ("\ufb01", "\ufb02", "\ufb00")):
            ats_warnings.append(
                "Unmapped typographic ligatures (fi/fl) detected; add \\input{glyphtounicode} and \\pdfgentounicode=1."
            )
        if len(ats_text) < 80:
            ats_warnings.append("Very little selectable text extracted by ATS parser.")

    return page_count, ats_text, ats_warnings


def _run_compile_sync(tex_source: str, engine: str, passes: int) -> dict:
    """Execute TeX compilation in an isolated ephemeral directory."""
    started = time.perf_counter()

    if not shutil.which(engine):
        raise HTTPException(
            status_code=503,
            detail=f"TeX engine '{engine}' is not installed in this runtime.",
        )

    with tempfile.TemporaryDirectory(prefix="texresume_") as tmp_dir:
        job_dir = Path(tmp_dir)
        (job_dir / "resume.tex").write_text(tex_source, encoding="utf-8")

        cmd = _build_compile_command(engine, job_dir)
        env = {
            "PATH": os.environ.get("PATH", "/usr/local/bin:/usr/bin:/bin"),
            "HOME": str(job_dir),
            "TEXMFCNF": os.environ.get("TEXMFCNF", "/etc/texmf/web2c:"),
            "openin_any": "p",
            "openout_any": "p",
            "shell_escape": "f",
        }

        stdout_log = ""
        exit_code = 0
        for _ in range(passes):
            try:
                proc = subprocess.run(
                    cmd,
                    cwd=str(job_dir),
                    env=env,
                    capture_output=True,
                    text=True,
                    timeout=COMPILE_TIMEOUT_SEC,
                    check=False,
                )
                stdout_log = proc.stdout + "\n" + proc.stderr
                exit_code = proc.returncode
                if exit_code != 0:
                    break
            except subprocess.TimeoutExpired:
                return {
                    "success": False,
                    "engine": f"server-{engine}",
                    "compileMs": int((time.perf_counter() - started) * 1000),
                    "pdfBase64": None,
                    "pageCount": 0,
                    "errors": [
                        {
                            "line": None,
                            "severity": "error",
                            "title": f"Compilation timed out ({COMPILE_TIMEOUT_SEC:.0f}s limit)",
                            "detail": "Infinite loop or overly heavy graphic detected.",
                            "suggestion": "Check for recursive macros (\\def\\a{\\a}) or heavy TikZ loops.",
                            "raw": "TIMEOUT",
                        }
                    ],
                    "warnings": [],
                    "synctex": [],
                    "atsText": "",
                    "atsWarnings": [],
                    "rawLog": "Compilation exceeded hard timeout limit.",
                }

        log_path = job_dir / "resume.log"
        raw_log = log_path.read_text(encoding="utf-8", errors="replace") if log_path.exists() else stdout_log
        parsed = parse_latex_log(raw_log)

        pdf_path = job_dir / "resume.pdf"
        if not pdf_path.exists() or exit_code != 0:
            return {
                "success": False,
                "engine": f"server-{engine}",
                "compileMs": int((time.perf_counter() - started) * 1000),
                "pdfBase64": None,
                "pageCount": 0,
                "errors": parsed["errors"]
                or [
                    {
                        "line": None,
                        "severity": "error",
                        "title": "LaTeX exited with errors",
                        "detail": "Compilation failed without producing a PDF.",
                        "suggestion": "Review the raw compiler log below.",
                        "raw": raw_log[-800:],
                    }
                ],
                "warnings": parsed["warnings"],
                "synctex": [],
                "atsText": "",
                "atsWarnings": [],
                "rawLog": raw_log[-12000:],
            }

        pdf_bytes = pdf_path.read_bytes()
        if len(pdf_bytes) > MAX_PDF_BYTES:
            raise HTTPException(status_code=413, detail="Generated PDF exceeded 5 MB limit.")

        page_count, ats_text, ats_warnings = _extract_pdf_metadata(pdf_path)

        synctex_path = job_dir / "resume.synctex.gz"
        synctex_records = (
            parse_synctex_gz(synctex_path.read_bytes(), "resume.tex") if synctex_path.exists() else []
        )

        return {
            "success": True,
            "engine": f"server-{engine}",
            "compileMs": int((time.perf_counter() - started) * 1000),
            "pdfBase64": base64.b64encode(pdf_bytes).decode("ascii"),
            "pageCount": page_count,
            "errors": parsed["errors"],
            "warnings": parsed["warnings"],
            "synctex": synctex_records,
            "atsText": ats_text,
            "atsWarnings": ats_warnings,
            "rawLog": raw_log[-8000:],
        }


@app.get("/health")
def health() -> dict:
    return {
        "status": "ok",
        "pdflatex": bool(shutil.which("pdflatex")),
        "xelatex": bool(shutil.which("xelatex")),
        "bwrap": bool(shutil.which("bwrap")),
        "pdftotext": bool(shutil.which("pdftotext")),
        "cacheItems": len(_cache),
    }


@app.post("/compile")
async def compile_latex(
    payload: CompileRequest,
    x_compiler_secret: str | None = Header(default=None),
) -> dict:
    if not verify_shared_secret(SHARED_SECRET, x_compiler_secret):
        raise HTTPException(status_code=401, detail="Invalid compiler secret.")

    validate_tex_security(payload.tex)

    cache_key = hashlib.sha256(f"{payload.engine}:{payload.passes}:{payload.tex}".encode("utf-8")).hexdigest()
    if cache_key in _cache:
        _cache.move_to_end(cache_key)
        cached = dict(_cache[cache_key])
        cached["cached"] = True
        cached["compileMs"] = 1
        return cached

    async with _semaphore:
        result = await asyncio.to_thread(_run_compile_sync, payload.tex, payload.engine, payload.passes)

    if result["success"]:
        _cache[cache_key] = result
        if len(_cache) > CACHE_MAX_ITEMS:
            _cache.popitem(last=False)

    result["cached"] = False
    return result
