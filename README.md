# TeXResume Studio

**Modern LaTeX Resume IDE — 100% permissive open-source stack (MIT / Apache-2.0).**

Edit in a clean structured **Form Mode** (with auto-escaping for `% & $ _ #` and 1-click template switching) or a full **CodeMirror 6 LaTeX IDE** with **PDF.js preview**, **bi-directional SyncTeX**, **1-page overflow auto-fit**, **live ATS raw text inspection**, **PDF-to-LaTeX import**, and **paid-tier AI Job Description diff tailoring**.

---

## Architecture

```text
c:\Users\nnyam\texresume/
├── web/              # Next.js 16 App Router + CodeMirror 6 + PDF.js + Instant Preview (MIT/Apache)
├── compiler/         # Hardened Slim TeX Live + FastAPI + bubblewrap/gVisor (Cloud Run ready)
└── supabase/         # PostgreSQL schema + Row-Level Security policies
```

### Compilation Architecture
1. **Cloud TeX Live (`compiler/`):** Hardened `pdflatex` / `xelatex` running as an isolated CLI subprocess inside `bubblewrap` + strict `texmf.cnf` (`shell_escape = f`, `openin_any = p`, `openout_any = p`) + `pdftotext` ATS extraction + `.synctex.gz` parser + SHA-256 cache.
2. **Instant Preview (`pdf-lib`, MIT):** Sub-50ms local vector PDF preview + SyncTeX line mapping when running locally without a remote TeX server.

---

## Quickstart (Local Development)

### 1. Run the Next.js Web IDE
```bash
cd web
npm install
npm run dev
```
Open [http://localhost:3000](http://localhost:3000) or jump straight into [http://localhost:3000/studio](http://localhost:3000/studio).

### 2. Optional: Paid-Tier AI Features
Copy `.env.example` to `web/.env.local` and set `GEMINI_API_KEY` + Supabase keys. AI endpoints (`/api/import`, `/api/tailor`, `/api/fix`) are strictly gated server-side to verified paid plans (`pass_90d` / `pro` with `ai_credits > 0`); Free users automatically use \$0 deterministic heuristics.

### 3. Deploy Production TeX Compiler to Google Cloud Run (gVisor Sandbox)
```bash
gcloud builds submit --config compiler/cloudbuild.yaml compiler/
```
Then set `COMPILER_API_URL` and `COMPILER_SHARED_SECRET` in `web/.env.local` / Vercel Environment Variables.

### 4. Run Compiler Security & Parser Tests
```bash
cd compiler
python -m unittest test_security.py -v
```
