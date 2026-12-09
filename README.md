<div align="center">

# TeXResume Studio

### The crisp typography of LaTeX — without fighting LaTeX.

A dual-mode **Form + CodeMirror 6 LaTeX Resume IDE** with instant live PDF preview, bi-directional SyncTeX, 1-page overflow auto-fit, raw ATS text inspection, and a hardened Cloud Run TeX Live compiler.

[![Live App](https://img.shields.io/badge/Live_App-texresume.vercel.app-7C3AED?style=for-the-badge&logo=vercel&logoColor=white)](https://texresume.vercel.app)
[![Open Studio](https://img.shields.io/badge/Launch-Studio_IDE-22C55E?style=for-the-badge)](https://texresume.vercel.app/studio)

![Next.js 16](https://img.shields.io/badge/Next.js-16-000000?style=flat-square&logo=nextdotjs)
![React 19](https://img.shields.io/badge/React-19-149ECA?style=flat-square&logo=react&logoColor=white)
![TypeScript](https://img.shields.io/badge/TypeScript-5-3178C6?style=flat-square&logo=typescript&logoColor=white)
![CodeMirror 6](https://img.shields.io/badge/CodeMirror-6-D30707?style=flat-square)
![FastAPI](https://img.shields.io/badge/FastAPI-TeX_Worker-009688?style=flat-square&logo=fastapi&logoColor=white)
![Supabase](https://img.shields.io/badge/Supabase-Postgres_%2B_RLS-3ECF8E?style=flat-square&logo=supabase&logoColor=white)
![Security](https://img.shields.io/badge/npm_audit-0_vulnerabilities-22C55E?style=flat-square)
![License](https://img.shields.io/badge/Stack-100%25_Permissive-7C3AED?style=flat-square)

[Live Demo](https://texresume.vercel.app) · [Studio IDE](https://texresume.vercel.app/studio) · [Templates](https://texresume.vercel.app/templates) · [Architecture Doc](docs/ARCHITECTURE.md) · [Features](#-features) · [Security](#-security-hardening) · [Quickstart](#-local-quickstart) · [Deploy](#-production-deployment)

</div>

---

## Why TeXResume Studio?

Generic LaTeX editors break on a single unescaped `%` or `&` and give zero feedback on ATS parsing or 1-page spillover. Commercial drag-and-drop resume builders lock your PDF behind surprise paywalls. **TeXResume Studio combines real LaTeX quality with purpose-built resume workflows:**

| Capability | What TeXResume Does |
|---|---|
| **Dual-Mode Form + LaTeX IDE** | Edit structured sections (with automatic escaping for `% & $ _ # { }`) or drop into a full **CodeMirror 6** LaTeX editor with Lezer syntax highlighting, autocomplete, and inline lint diagnostics. |
| **Instant Preview + Cloud TeX Live** | Sub-50ms local vector PDF preview (`pdf-lib`) while typing, seamlessly upgraded to full `pdflatex` / `xelatex` compilation when connected to the hardened Cloud Run TeX worker. |
| **Bi-Directional SyncTeX** | Double-click anywhere on the rendered PDF to jump straight to that LaTeX line, or click **Sync PDF** from your editor cursor to pulse-highlight the matching line on the page. |
| **1-Page Overflow Guardrail** | Automatically detects when your resume spills onto Page 2 and offers a **1-click Auto-Fit** that tunes font size, margins, and line spacing cleanly. |
| **Live ATS Parse Inspector** | Displays the exact plain-text stream extracted from your compiled PDF (`pdftotext` / PDF.js) alongside ATS readiness scoring, quantified-bullet metrics, and JD keyword coverage. |
| **PDF-to-LaTeX Importer** | Upload an existing PDF or paste raw resume text to convert into clean, ATS-safe LaTeX in seconds. |
| **Zero-Cost Free Tier & Paid AI Gate** | Free users get full editing, all 6 templates, clean un-watermarked `.pdf`/`.tex` exports, and deterministic heuristics at **\$0 AI cost**. Gemini AI upgrades (AI bullet rewrites, AI PDF extraction, AI LaTeX auto-fix) are strictly gated server-side to paid plans. |

---

## ATS-Verified Templates

Switch between all **6 templates in 1 click** without rewriting a single bullet. Every template uses standard LaTeX kernel packages + `\pdfgentounicode=1` for clean Workday, Greenhouse, and Lever text extraction:

| Template | ID | Columns | Style | ATS Score | Best For |
|---|---|---|---|---|---|
| **Classic SWE** | `classic-swe` | 1 | Serif | **99%** | Software Engineers, CS Interns, Systems/ML |
| **Executive Finance & IB** | `executive-finance` | 1 | Serif | **99%** | Investment Banking, Consulting, Quant |
| **Modern Accent Tech** | `modern-accent` | 1 | Sans | **97%** | Full-Stack Developers, Designers, Startups |
| **Compact 2-Column** | `compact-two-col` | 2 | Sans | **92%** | Project-Heavy Profiles, Hackathon Winners |
| **Academic & Research CV** | `academic-cv` | 1 | Serif | **98%** | PhD / MS Applicants, ML Researchers |
| **Minimalist Leadership** | `minimal-exec` | 1 | Sans | **98%** | Product Managers, EMs, Staff+ Leaders |

---

## Architecture

```mermaid
flowchart TB
    subgraph Web["Next.js 16 App (Vercel)"]
        IDE["Studio IDE (Form / CodeMirror 6 / ATS Inspector)"]
        PDF["PDF.js v6 Viewer + SyncTeX Overlay"]
        Instant["Instant Preview Engine (pdf-lib, <50ms)"]
        API["API Routes (/compile, /import, /tailor, /fix + Rate Limiter)"]
    end

    subgraph Compiler["Hardened TeX Worker (Cloud Run / Docker)"]
        FastAPI["FastAPI + SHA-256 LRU Cache + Static Validator"]
        Sandbox["bubblewrap + texmf.cnf Lockdown + Slim TeX Live"]
        Tools["pdftotext (ATS) + SyncTeX Parser + Friendly Log Parser"]
    end

    subgraph Data["Supabase + Paid AI Layer"]
        PG[("PostgreSQL + Row-Level Security + Billing Trigger")]
        Gemini["Gemini Flash (Paid Plans Only)"]
    end

    IDE --> Instant --> PDF
    IDE --> API
    API -- "Verified Paid JWT + Credit Check" --> Gemini
    API <--> PG
    API -- "POST /compile (Shared Secret)" --> FastAPI --> Sandbox --> Tools --> PDF
```

### Repository Layout

```text
texresume/
├── web/                  # Next.js 16 App Router, CodeMirror 6, PDF.js v6, Instant Preview
│   ├── src/app/          # Landing (/), Template Gallery (/templates), Studio (/studio), API routes
│   ├── src/components/   # StudioWorkspace, FormEditor, CodeEditor, PdfViewer, AtsPanel, LogDrawer, ImportModal
│   └── src/lib/          # Templates, LaTeX escaper/linter, ATS analyzer, SyncTeX/log parsers, paid gate, rate limiter
├── compiler/             # Hardened Slim TeX Live + FastAPI microservice
│   ├── Dockerfile        # Slim Debian + TeX Live + bubblewrap + poppler-utils (non-root)
│   ├── texmf.cnf         # shell_escape=f, openin_any=p, openout_any=p
│   ├── security.py       # Static red-team TeX validator + constant-time secret check
│   ├── parsers.py        # Friendly .log error parser + .synctex.gz coordinate parser
│   ├── main.py           # FastAPI /compile & /health with LRU cache + concurrency cap
│   ├── test_security.py  # Automated red-team security & parser test suite
│   └── cloudbuild.yaml   # Google Cloud Run deployment config (gVisor sandbox)
└── supabase/
    └── schema.sql        # Postgres tables, RLS policies, and billing-column protection trigger
```

---

## Security Hardening

Multi-tenant LaTeX compilation is hardened with defense-in-depth across every layer:

- **TeX Engine Lockdown (`compiler/texmf.cnf`):** `shell_escape = f`, `openin_any = p`, `openout_any = p`, plus `-no-shell-escape` and memory caps.
- **Static Red-Team Pre-Flight Filter (`compiler/security.py`):** Blocks `\write18`, `\input|`, `/etc/passwd`, `../` traversal, `\openin`/`\openout`/`\newwrite`, `\directlua`, `shellesc`/`minted`, obfuscated `\csname write\endcsname`, and >200 KB payloads.
- **Process & Kernel Isolation:** Unprivileged `bubblewrap` namespaces (`--unshare-all --unshare-net`) inside non-root Docker containers, deployed on Google Cloud Run's **gVisor** kernel sandbox with an 8-second hard timeout.
- **Zero-Vulnerability Web Stack:** `pdfjs-dist` v6 (`npm audit --omit=dev` = **0 vulnerabilities**), `X-Powered-By` disabled, `nosniff`, `X-Frame-Options: DENY`, `HSTS`, `Referrer-Policy`, `Permissions-Policy`, dangerous URI scheme blocking (`javascript:`, `data:`, `file:`), and per-IP token-bucket rate limiting on all API routes.
- **Database Privilege-Escalation Protection:** Supabase Row-Level Security on every table plus a `BEFORE UPDATE` trigger (`protect_profile_billing_columns`) blocking client-side tampering with `plan`, `plan_expires_at`, or `ai_credits`.

---

## Plans & Monetization Model

| Tier | Price | Includes |
|---|---|---|
| **Free Forever** | **\$0** | Full Form + CodeMirror 6 IDE, all 6 ATS templates, unlimited un-watermarked `.pdf` & `.tex` exports, SyncTeX, live ATS text inspector, heuristic PDF import & keyword analysis |
| **Job Hunt Pass** | **\$19 one-time** *(90 days / ₹499 INR)* | Unlimited AI PDF-to-LaTeX imports, 50 AI JD bullet tailors (diff accept/reject), 1-click AI LaTeX error fixer, unlimited role forks & snapshots |
| **Pro** | **\$9/mo** or **\$49/yr** *(₹249/mo)* | Everything in Job Hunt Pass + Cloud XeLaTeX & custom fonts, shareable `/r/slug` links, priority compile queue |

---

## Local Quickstart

### 1. Start the Web IDE
```bash
cd web
npm install
npm run dev
```
Open **http://localhost:3000** (or jump straight into **http://localhost:3000/studio**). No API keys or TeX Live install required for local development — Instant Preview works out of the box.

### 2. Optional Environment Variables
Copy `.env.example` to `web/.env.local`:

```env
# Optional: Connect Cloud Run / Docker TeX Live compiler
COMPILER_API_URL=http://localhost:8080
COMPILER_SHARED_SECRET=dev-local-secret

# Optional: Supabase (Auth, Cloud Save, Paid Plan Enforcement)
NEXT_PUBLIC_SUPABASE_URL=
NEXT_PUBLIC_SUPABASE_ANON_KEY=
SUPABASE_SERVICE_ROLE_KEY=

# Optional: Gemini AI (Strictly gated to paid customers via Supabase profiles)
GEMINI_API_KEY=
GEMINI_MODEL=gemini-2.5-flash
```

### 3. Run Tests & Security Checks
```bash
# Python compiler red-team security & parser tests
cd compiler
python -m unittest test_security.py -v

# Web dependency audit, TypeScript check & production build
cd ../web
npm audit --omit=dev
npm run typecheck
npm run build
```

---

## Production Deployment

1. **Web App (Vercel):** Import the repo, set **Root Directory** to `web`, and configure `NEXT_PUBLIC_APP_URL` (plus optional `COMPILER_API_URL`, `COMPILER_SHARED_SECRET`, Supabase keys, and `GEMINI_API_KEY`).
2. **TeX Compiler (Google Cloud Run — built-in gVisor sandbox):**
   ```bash
   gcloud builds submit --config compiler/cloudbuild.yaml compiler/
   ```
   Configure `COMPILER_SHARED_SECRET` on the Cloud Run service and point `COMPILER_API_URL` in Vercel to its URL.
3. **Database (Supabase):** Run [supabase/schema.sql](supabase/schema.sql) in the Supabase SQL Editor to create all tables, RLS policies, and the billing protection trigger.

---

## License

Application code and templates are original and built exclusively on permissive dependencies (**MIT / Apache-2.0 / BSD** — zero AGPL/GPL libraries linked).
