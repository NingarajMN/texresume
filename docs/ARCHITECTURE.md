# TeXResume Studio — System Architecture, Tools & Workflow Documentation

> **Live Production:** https://texresume.vercel.app · **Studio IDE:** https://texresume.vercel.app/studio · **GitHub:** https://github.com/NingarajMN/texresume

---

## 1. High-Level System Architecture

TeXResume Studio is built as a **3-tier, service-oriented architecture** separating the interactive browser IDE, the stateless Next.js API gateway, the isolated LaTeX compiler microservice, and the Supabase persistence/entitlement layer.

```mermaid
flowchart TB
    subgraph Client["Browser Client (React 19 + Next.js 16)"]
        Form["Form Editor (Auto-Escaping JSON -> .tex)"]
        CM6["CodeMirror 6 IDE (Lezer LaTeX + Linter)"]
        Instant["Instant Preview Engine (pdf-lib, <50ms)"]
        PDFJS["PDF.js v6 HiDPI Canvas + SyncTeX Overlay"]
        ATS["ATS Inspector & JD Keyword Matcher"]
        Local["localStorage Draft & Version Snapshots"]
    end

    subgraph Edge["Next.js App Router API Gateway (Vercel)"]
        RL["Per-IP Token-Bucket Rate Limiter"]
        CompAPI["/api/compile (Proxy + Size Cap)"]
        ImpAPI["/api/import (PDF/Text -> Resume JSON)"]
        TailAPI["/api/tailor (JD Diff Rewriter)"]
        FixAPI["/api/fix (Rule + AI Error Fixer)"]
        Gate["Paid Entitlement Gate (Supabase JWT + Credits)"]
    end

    subgraph Worker["Hardened LaTeX Compiler Microservice (Cloud Run / Docker)"]
        FastAPI["FastAPI Gateway + Constant-Time Secret Auth"]
        Val["Static Red-Team TeX Validator"]
        Cache["SHA-256 LRU Compile Cache"]
        Sandbox["bubblewrap + texmf.cnf Lockdown + Slim TeX Live"]
        Parse["pdftotext (ATS) + .synctex.gz + .log Parsers"]
    end

    subgraph Platform["Data & Optional Paid AI"]
        Supa[("Supabase PostgreSQL + RLS + Billing Trigger")]
        Gemini["Gemini 2.5 Flash (Paid Plans Only)"]
    end

    Form --> CM6
    CM6 --> Instant --> PDFJS
    CM6 --> Local
    PDFJS <--> ATS
    CM6 -- "POST /api/compile" --> RL --> CompAPI
    ATS -- "POST /api/tailor" --> RL --> TailAPI --> Gate
    Client -- "POST /api/import" --> RL --> ImpAPI --> Gate
    Client -- "POST /api/fix" --> RL --> FixAPI --> Gate
    Gate <--> Supa
    Gate -- "Verified Paid Plan" --> Gemini
    CompAPI -- "x-compiler-secret" --> FastAPI --> Val --> Cache --> Sandbox --> Parse --> PDFJS
```

---

## 2. Tools & Tech Stack Used

Every runtime dependency is **100% permissive (MIT / Apache-2.0 / BSD)** with **0 known vulnerabilities** (`npm audit --omit=dev`).

| Layer | Tool / Library | Purpose in TeXResume | License |
|---|---|---|---|
| **Web Framework** | **Next.js 16.4.6** (App Router, Turbopack) + **React 19** + **TypeScript 5** | SSR/Static landing & gallery, `/studio` SPA, API route handlers | MIT |
| **Styling & Icons** | **Tailwind CSS v4** + **Lucide React** | Dark IDE theme, responsive split panes, UI icons | MIT / ISC |
| **Code Editor** | **CodeMirror 6** (`@codemirror/*`, `codemirror-lang-latex`) | Incremental Lezer LaTeX syntax highlighting, autocomplete, lint gutter, line flash | MIT |
| **PDF Rendering** | **PDF.js v6** (`pdfjs-dist@6.5.438`) | HiDPI multi-page canvas rendering, client-side PDF text extraction (ATS + PDF Importer) | Apache-2.0 |
| **Instant PDF Engine** | **pdf-lib** | Sub-50ms local vector PDF generation + SyncTeX coordinate mapping | MIT |
| **Compression** | **fflate** | Client-side `.synctex.gz` gzip decompression | MIT |
| **Compiler Service** | **Python 3 / FastAPI / Uvicorn** + **Slim TeX Live (`pdflatex`/`xelatex`)** | Sandboxed server-side LaTeX compilation, SHA-256 caching, `.log` & `.synctex.gz` parsing | MIT / LPPL (CLI) |
| **Process & Kernel Sandbox** | **Bubblewrap (`bwrap`)**, **`texmf.cnf`**, **Docker**, **Google Cloud Run (gVisor)** | Defense-in-depth isolation blocking shell escapes, file traversal, and host kernel access | LGPL/Apache (OS) |
| **PDF Inspection Tools** | **Poppler (`pdftotext`, `pdfinfo`)** | Exact ATS reading-order text extraction, ligature checks, and page counting | GPL (CLI) |
| **Database & Auth** | **Supabase** (`@supabase/supabase-js`, PostgreSQL 15+) | User profiles, resumes, version history, RLS policies, billing trigger | Apache-2.0 / MIT |
| **Paid AI Layer** | **Gemini 2.5 Flash** (REST API) | Strictly gated to paid users for AI PDF import, JD bullet diffs, and complex error fixes | Commercial API |
| **Hosting & VCS** | **Vercel** + **Google Cloud Run** + **GitHub** | Production web deployment, scale-to-zero TeX worker, source control | — |

---

## 3. Core End-to-End Workflows

### 3.1 Dual-Mode Editing & Hybrid Compilation Workflow

```mermaid
sequenceDiagram
    participant U as User
    participant UI as StudioWorkspace (Form / CM6)
    participant C as Hybrid Compiler (compiler.ts)
    participant API as /api/compile -> Cloud TeX Live
    participant PDF as PdfViewer (PDF.js v6)

    alt Form Mode Edit
        U->>UI: Edits Contact / Experience / Layout Tuner
        UI->>UI: escapeLatex() escapes %, &, $, _, #, { }
        UI->>UI: generateLatexFromData() produces clean .tex
    else Code Mode Edit
        U->>UI: Edits raw LaTeX in CodeMirror 6
        UI->>UI: lintLatexSource() shows live red/yellow gutter hints
    end

    UI->>C: Debounced compileResume(tex, layout, template)
    alt Cloud TeX Live Online (COMPILER_API_URL set)
        C->>API: POST /api/compile
        API->>API: Rate limit -> Static security validator -> SHA-256 Cache
        API->>API: bwrap + pdflatex/xelatex (8s timeout) -> pdftotext + synctex
        API-->>C: PDF bytes + SyncTeX JSON + Parsed Logs + ATS Text
    else Local / Offline / Instant Mode
        C->>C: renderInstantPreview() via pdf-lib (<50ms)
        C-->>UI: Vector PDF bytes + SyncTeX anchors + ATS Text
    end
    C-->>PDF: Updates pdfBytes (increments docVersion)
    PDF->>PDF: Renders crisp HiDPI canvas + checks 1-Page Overflow
```

---

### 3.2 Bi-Directional SyncTeX Workflow

- **Forward Sync (Code -> PDF):** Cursor movement updates `cursorLine` in `StudioWorkspace`. Clicking **Sync PDF** runs `forwardSearch(synctex, cursorLine)` in [`web/src/lib/log-synctex.ts`](../web/src/lib/log-synctex.ts), scrolls `PdfViewer` to the matching page/Y coordinate, and renders a pulsing `.pdf-sync-highlight` box.
- **Inverse Sync (PDF -> Code):** Double-clicking (or `Ctrl/Cmd + Click`) anywhere on a PDF page converts `(clientX, clientY)` into PDF points, runs `inverseSearch(synctex, page, xPt, yPt)`, switches to the **LaTeX Code** tab, scrolls CodeMirror 6 to that line, and flashes it yellow (`.cm-sync-flash`).

---

### 3.3 Paid-Only AI Entitlement & Heuristic Fallback Workflow

AI API calls are **never executed for free users or guests**, keeping free-tier AI cost at **$0**:

```mermaid
flowchart LR
    Req["POST /api/import | /api/tailor | /api/fix"]
    RL{"Rate Limit & Size Cap OK?"}
    Rule{"Rule-Based Quick Fix? (/api/fix)"}
    Gate{"authorizePaidAi(): Valid Supabase JWT + plan in (pass_90d, pro) + ai_credits > 0?"}
    Deduct["Atomic Credit Deduction (ai_credits - 1)"]
    Gemini["Call Gemini 2.5 Flash (JSON Mode)"]
    Free["Run $0 Deterministic Heuristic (or HTTP 402 PRO_REQUIRED)"]
    Reject["Return HTTP 400 / 413 / 429"]

    Req --> RL
    RL -- "No" --> Reject
    RL -- "Yes" --> Rule
    Rule -- "Matched (&, _, %)" --> DoneRule["Return 200 Instant Rule Fix"]
    Rule -- "No / Other Routes" --> Gate
    Gate -- "Yes" --> Deduct --> Gemini
    Gate -- "No (Guest / Free / 0 Credits)" --> Free
```

---

### 3.4 PDF-to-LaTeX Import & Export Workflow
1. **Import:** User drops a `.pdf` or `.txt` file in [`web/src/components/ImportModal.tsx`](../web/src/components/ImportModal.tsx) -> `extractPdfText()` parses text locally in the browser via PDF.js -> sends extracted text to `/api/import` -> returns normalized `ResumeData` JSON -> populates Form Mode & generates clean `.tex` in the selected template.
2. **Export:** Clicking **PDF** or **.tex** runs `getExportBaseName()` in [`web/src/components/StudioWorkspace.tsx`](../web/src/components/StudioWorkspace.tsx), detects the candidate's actual name from Form Mode or pasted LaTeX code, and downloads `<Candidate_Name>_Resume.pdf` or `<Candidate_Name>_Resume.tex` with zero watermarks.

---

## 4. Defense-in-Depth Security Architecture

| Layer | Control Implemented | File |
|---|---|---|
| **L1 — Edge & HTTP** | `X-Powered-By` disabled, `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `HSTS`, `Referrer-Policy`, `Permissions-Policy` | [`web/next.config.ts`](../web/next.config.ts) |
| **L2 — API Protection** | Per-IP token-bucket rate limiter (`429`), strict payload caps (`413`), malformed JSON handling (`400`), URI scheme blocking (`javascript:`, `data:`, `file:`) | [`web/src/lib/rate-limit.ts`](../web/src/lib/rate-limit.ts), [`web/src/lib/latex-escape.ts`](../web/src/lib/latex-escape.ts) |
| **L3 — Auth & Billing Integrity** | Server-side Supabase JWT verification, atomic credit deduction, PostgreSQL RLS + `protect_profile_billing_columns` trigger preventing client-side plan escalation | [`web/src/lib/entitlements.ts`](../web/src/lib/entitlements.ts), [`supabase/schema.sql`](../supabase/schema.sql) |
| **L4 — TeX Static Filter** | Constant-time `hmac.compare_digest` shared secret + regex blocking 11 TeX exploit vectors (`\write18`, `\input\|`, `../`, `/etc/passwd`, `\openin1`, `\directlua`, `minted`/`shellesc`, `\csname write\endcsname`) | [`compiler/security.py`](../compiler/security.py), [`compiler/test_security.py`](../compiler/test_security.py) |
| **L5 — Runtime Sandbox** | `texmf.cnf` (`shell_escape=f`, `openin_any=p`, `openout_any=p`), `-no-shell-escape`, `bubblewrap` (`--unshare-all --unshare-net`), non-root Docker user, 8s hard timeout, Cloud Run **gVisor** kernel isolation | [`compiler/texmf.cnf`](../compiler/texmf.cnf), [`compiler/Dockerfile`](../compiler/Dockerfile), [`compiler/cloudbuild.yaml`](../compiler/cloudbuild.yaml) |

---

## 5. Key Codebase Map

| Area | Key Files | Responsibility |
|---|---|---|
| **Pages** | [`web/src/app/page.tsx`](../web/src/app/page.tsx), [`web/src/app/templates/page.tsx`](../web/src/app/templates/page.tsx), [`web/src/app/studio/page.tsx`](../web/src/app/studio/page.tsx) | Marketing landing page, 6-template gallery, Studio IDE entry |
| **IDE Components** | [`StudioWorkspace.tsx`](../web/src/components/StudioWorkspace.tsx), [`FormEditor.tsx`](../web/src/components/FormEditor.tsx), [`CodeEditor.tsx`](../web/src/components/CodeEditor.tsx), [`PdfViewer.tsx`](../web/src/components/PdfViewer.tsx), [`AtsPanel.tsx`](../web/src/components/AtsPanel.tsx), [`LogDrawer.tsx`](../web/src/components/LogDrawer.tsx), [`ImportModal.tsx`](../web/src/components/ImportModal.tsx) | Split-pane IDE, structured forms, CodeMirror 6, PDF.js canvas, ATS/JD tailor, error logs, PDF import |
| **Core Engines** | [`templates.ts`](../web/src/lib/templates.ts), [`instant-preview.ts`](../web/src/lib/instant-preview.ts), [`compiler.ts`](../web/src/lib/compiler.ts), [`ats.ts`](../web/src/lib/ats.ts), [`log-synctex.ts`](../web/src/lib/log-synctex.ts), [`resume-parser.ts`](../web/src/lib/resume-parser.ts) | 6 ATS templates, local vector PDF renderer, hybrid compiler, ATS scoring, SyncTeX & log parsers, heuristic importer |
| **API Routes** | [`compile/route.ts`](../web/src/app/api/compile/route.ts), [`import/route.ts`](../web/src/app/api/import/route.ts), [`tailor/route.ts`](../web/src/app/api/tailor/route.ts), [`fix/route.ts`](../web/src/app/api/fix/route.ts) | Rate-limited compiler proxy & paid-gated AI endpoints |
| **Compiler Worker** | [`main.py`](../compiler/main.py), [`security.py`](../compiler/security.py), [`parsers.py`](../compiler/parsers.py), [`test_security.py`](../compiler/test_security.py) | Hardened FastAPI TeX Live service & automated security tests |
| **Database** | [`supabase/schema.sql`](../supabase/schema.sql) | Postgres tables (`profiles`, `resumes`, `resume_versions`, `ats_analyses`, `billing_events`), RLS & billing trigger |
