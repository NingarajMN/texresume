import Link from "next/link";
import {
  ArrowRight,
  Check,
  Code2,
  Cpu,
  Crosshair,
  FileText,
  FileUp,
  Lock,
  ShieldCheck,
  Sparkles,
  Zap,
} from "lucide-react";
import { TEMPLATES } from "@/lib/templates";

export default function HomePage() {
  return (
    <div className="min-h-screen bg-ink-950 text-slate-100">
      {/* Navbar */}
      <header className="sticky top-0 z-30 border-b border-ink-800/80 bg-ink-950/80 backdrop-blur">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-6 py-4">
          <Link href="/" className="flex items-center gap-2.5 font-bold tracking-tight text-white">
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-brand-600 font-mono text-xs text-white shadow-lg shadow-brand-600/30">
              TeX
            </span>
            <span className="text-base">TeXResume</span>
          </Link>

          <nav className="hidden items-center gap-7 text-sm text-slate-400 md:flex">
            <Link href="/templates" className="hover:text-white">
              Templates
            </Link>
            <a href="#features" className="hover:text-white">
              Features
            </a>
            <a href="#compare" className="hover:text-white">
              Compare
            </a>
            <a href="#pricing" className="hover:text-white">
              Pricing
            </a>
          </nav>

          <div className="flex items-center gap-3">
            <Link
              href="/studio"
              className="inline-flex items-center gap-1.5 rounded-lg bg-brand-600 px-4 py-2 text-xs font-semibold text-white shadow-lg shadow-brand-600/25 transition hover:bg-brand-500"
            >
              Launch Studio Free <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
        </div>
      </header>

      {/* Hero */}
      <section className="grid-bg relative overflow-hidden border-b border-ink-800/80">
        <div className="mx-auto max-w-6xl px-6 py-20 text-center lg:py-28">
          <div className="inline-flex items-center gap-2 rounded-full border border-brand-500/30 bg-brand-500/10 px-3.5 py-1 text-xs font-medium text-brand-300">
            <Sparkles className="h-3.5 w-3.5" />
            Pro-grade LaTeX IDE · Built exclusively for resumes
          </div>

          <h1 className="mx-auto mt-6 max-w-4xl text-4xl font-extrabold tracking-tight text-white sm:text-6xl">
            The crisp typography of LaTeX,{" "}
            <span className="bg-gradient-to-r from-brand-300 via-brand-400 to-emerald-300 bg-clip-text text-transparent">
              without fighting LaTeX.
            </span>
          </h1>

          <p className="mx-auto mt-6 max-w-2xl text-base leading-relaxed text-slate-400 sm:text-lg">
            Edit in a clean structured Form or full CodeMirror 6 LaTeX IDE. Compile in milliseconds via Instant Preview
            or sandboxed Cloud TeX Live, jump via SyncTeX, inspect raw ATS text, and tailor bullets to any job
            description — with zero watermarks.
          </p>

          <div className="mt-9 flex flex-wrap items-center justify-center gap-3.5">
            <Link
              href="/studio"
              className="glow inline-flex items-center gap-2 rounded-xl bg-brand-600 px-6 py-3.5 text-sm font-semibold text-white transition hover:bg-brand-500"
            >
              Start Editing (No Signup) <ArrowRight className="h-4 w-4" />
            </Link>
            <Link
              href="/templates"
              className="inline-flex items-center gap-2 rounded-xl border border-ink-600 bg-ink-900 px-6 py-3.5 text-sm font-semibold text-slate-200 transition hover:border-brand-500 hover:text-white"
            >
              Browse 6 ATS Templates
            </Link>
          </div>

          <div className="mt-10 flex flex-wrap items-center justify-center gap-x-8 gap-y-2 text-xs text-slate-400">
            <span className="inline-flex items-center gap-1.5">
              <Check className="h-4 w-4 text-emerald-400" /> Auto-escapes %, &amp;, $, _
            </span>
            <span className="inline-flex items-center gap-1.5">
              <Check className="h-4 w-4 text-emerald-400" /> Instant Preview + Cloud TeX Live
            </span>
            <span className="inline-flex items-center gap-1.5">
              <Check className="h-4 w-4 text-emerald-400" /> Clean .pdf &amp; standard .tex export
            </span>
          </div>
        </div>
      </section>

      {/* Core Differentiators */}
      <section id="features" className="mx-auto max-w-6xl px-6 py-20">
        <div className="text-center">
          <h2 className="text-2xl font-bold text-white sm:text-3xl">
            Everything generic LaTeX editors are missing for job seekers
          </h2>
          <p className="mt-2 text-sm text-slate-400">
            Purpose-built engineering so you spend time on impact metrics, not debugging curly braces.
          </p>
        </div>

        <div className="mt-12 grid gap-5 md:grid-cols-2 lg:grid-cols-3">
          {[
            {
              icon: Code2,
              title: "Dual-Mode Form + CodeMirror 6",
              desc: "Switch effortlessly between clean form fields (with 1-click template swapping) and raw LaTeX with syntax highlighting, autocomplete, and inline lint diagnostics.",
            },
            {
              icon: Cpu,
              title: "Instant Preview + Hardened Cloud TeX Live",
              desc: "Sub-50ms local vector PDF preview while you type, backed by our bubblewrap + gVisor sandboxed TeX Live workers for full pdfLaTeX and XeLaTeX builds.",
            },
            {
              icon: Crosshair,
              title: "Bi-Directional SyncTeX",
              desc: "Double-click any bullet in the live PDF preview to jump straight to its exact LaTeX line, or click Sync PDF from your cursor.",
            },
            {
              icon: ShieldCheck,
              title: "Live ATS Text Inspector",
              desc: "See the exact plain text Workday and Greenhouse extract from your compiled PDF, plus automatic ligature and section warnings.",
            },
            {
              icon: FileUp,
              title: "PDF-to-LaTeX Importer",
              desc: "Drag in your existing Word or PDF resume and transform it into Classic SWE, Executive Finance, or Compact 2-Column LaTeX in seconds.",
            },
            {
              icon: Zap,
              title: "1-Page Auto-Fit & AI JD Tailor",
              desc: "Instant red alert if your resume spills onto page 2, 1-click compact spacing, and diff-based AI bullet tailoring against any job description.",
            },
          ].map((f) => {
            const Icon = f.icon;
            return (
              <div key={f.title} className="rounded-xl border border-ink-800 bg-ink-900/60 p-6">
                <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-brand-600/15 text-brand-400 ring-1 ring-brand-500/30">
                  <Icon className="h-5 w-5" />
                </div>
                <h3 className="mt-4 text-base font-semibold text-white">{f.title}</h3>
                <p className="mt-2 text-xs leading-relaxed text-slate-400">{f.desc}</p>
              </div>
            );
          })}
        </div>
      </section>

      {/* Template Strip */}
      <section className="border-y border-ink-800 bg-ink-900/40 py-16">
        <div className="mx-auto max-w-6xl px-6">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <h2 className="text-2xl font-bold text-white">6 ATS-Verified Starter Templates</h2>
              <p className="mt-1 text-sm text-slate-400">
                Switch between all 6 templates in 1 click without rewriting a single bullet.
              </p>
            </div>
            <Link href="/templates" className="text-xs font-semibold text-brand-400 hover:text-brand-300">
              View full gallery →
            </Link>
          </div>

          <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {TEMPLATES.map((t) => (
              <Link
                key={t.id}
                href={`/studio?template=${t.id}`}
                className="flex flex-col justify-between rounded-xl border border-ink-700 bg-ink-950 p-5 transition hover:border-brand-500"
              >
                <div>
                  <div className="flex items-center justify-between">
                    <span className="text-sm font-semibold text-white">{t.name}</span>
                    <span className="rounded bg-emerald-500/15 px-2 py-0.5 font-mono text-[11px] text-emerald-300">
                      {t.atsScore}% ATS
                    </span>
                  </div>
                  <p className="mt-1 text-xs text-slate-400">{t.tagline}</p>
                </div>
                <div className="mt-4 flex items-center justify-between text-[11px] text-brand-400">
                  <span>{t.columns}-column · {t.fontFamily}</span>
                  <span className="font-semibold">Open in Studio →</span>
                </div>
              </Link>
            ))}
          </div>
        </div>
      </section>

      {/* Comparison Table */}
      <section id="compare" className="mx-auto max-w-5xl px-6 py-20">
        <h2 className="text-center text-2xl font-bold text-white sm:text-3xl">
          How TeXResume compares
        </h2>
        <div className="mt-8 overflow-x-auto rounded-xl border border-ink-700">
          <table className="w-full text-left text-xs">
            <thead className="bg-ink-900 text-slate-300">
              <tr>
                <th className="px-4 py-3 font-semibold">Capability</th>
                <th className="px-4 py-3 font-semibold text-brand-300">TeXResume</th>
                <th className="px-4 py-3 font-semibold">Generic LaTeX Editors</th>
                <th className="px-4 py-3 font-semibold">Commercial Builders</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-ink-800 bg-ink-950 text-slate-300">
              {[
                ["True LaTeX PDF & .tex export", "✓ Included free", "✓ Included free", "✗ Proprietary HTML"],
                ["Form Mode + 1-click template swap", "✓ Bi-directional", "✗ Raw code only", "✓ Form only"],
                ["Auto-escape %, &, $, _ syntax", "✓ Automatic", "✗ Breaks build", "N/A"],
                ["1-Page Overflow Alert & Auto-Fit", "✓ Built-in", "✗ Manual \\vspace", "Partial"],
                ["Raw ATS pdftotext Inspector", "✓ Live side-by-side", "✗ None", "✗ Paywalled"],
                ["No surprise PDF download paywall", "✓ Free forever", "✓ Free", "✗ Hostage paywall"],
              ].map(([cap, ours, ov, comm]) => (
                <tr key={cap}>
                  <td className="px-4 py-3 font-medium text-white">{cap}</td>
                  <td className="px-4 py-3 font-medium text-emerald-300">{ours}</td>
                  <td className="px-4 py-3 text-slate-400">{ov}</td>
                  <td className="px-4 py-3 text-slate-500">{comm}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* Pricing */}
      <section id="pricing" className="border-t border-ink-800 bg-ink-900/30 py-20">
        <div className="mx-auto max-w-5xl px-6">
          <div className="text-center">
            <h2 className="text-2xl font-bold text-white sm:text-3xl">
              Honest pricing built for a real job search
            </h2>
            <p className="mt-2 text-sm text-slate-400">
              Never hold your finished PDF hostage. Pay only for AI tailoring &amp; power features.
            </p>
          </div>

          <div className="mt-10 grid gap-6 md:grid-cols-3">
            {[
              {
                name: "Free Forever",
                price: "$0",
                sub: "No credit card required",
                features: [
                  "Full Form + LaTeX CodeMirror 6 IDE",
                  "All 6 ATS-verified templates",
                  "Unlimited clean PDF & .tex exports",
                  "Live ATS text inspector & SyncTeX",
                ],
                cta: "Start Free",
                highlight: false,
              },
              {
                name: "Job Hunt Pass",
                price: "$19",
                sub: "One-time · 90 days (₹499 INR)",
                features: [
                  "Everything in Free Forever",
                  "Unlimited PDF-to-LaTeX AI imports",
                  "50 AI Job-Description bullet tailors",
                  "1-Click AI LaTeX error auto-fixer",
                  "Unlimited role forks & snapshots",
                ],
                cta: "Launch Studio",
                highlight: true,
              },
              {
                name: "Pro",
                price: "$9/mo",
                sub: "Or $49/year (₹249/mo)",
                features: [
                  "Everything in Job Hunt Pass",
                  "Cloud XeLaTeX & custom font packs",
                  "Shareable /r/your-name live PDF links",
                  "Priority Cloud Run compile queue",
                ],
                cta: "Launch Studio",
                highlight: false,
              },
            ].map((plan) => (
              <div
                key={plan.name}
                className={`flex flex-col rounded-2xl border p-6 ${
                  plan.highlight
                    ? "border-brand-500 bg-ink-900 shadow-xl shadow-brand-600/15"
                    : "border-ink-700 bg-ink-950"
                }`}
              >
                <div className="flex items-center justify-between">
                  <h3 className="text-base font-semibold text-white">{plan.name}</h3>
                  {plan.highlight && (
                    <span className="rounded-full bg-brand-600 px-2.5 py-0.5 text-[10px] font-semibold text-white">
                      Most Popular
                    </span>
                  )}
                </div>
                <div className="mt-4 text-3xl font-extrabold text-white">{plan.price}</div>
                <div className="text-xs text-slate-400">{plan.sub}</div>
                <ul className="mt-6 flex-1 space-y-2.5 text-xs text-slate-300">
                  {plan.features.map((f) => (
                    <li key={f} className="flex items-start gap-2">
                      <Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-400" />
                      <span>{f}</span>
                    </li>
                  ))}
                </ul>
                <Link
                  href="/studio"
                  className={`mt-6 block rounded-lg py-2.5 text-center text-xs font-semibold transition ${
                    plan.highlight
                      ? "bg-brand-600 text-white hover:bg-brand-500"
                      : "border border-ink-600 bg-ink-800 text-white hover:border-brand-500"
                  }`}
                >
                  {plan.cta}
                </Link>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t border-ink-800 py-10 text-center text-xs text-slate-500">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-6">
          <div className="flex items-center gap-2 text-slate-400">
            <Lock className="h-3.5 w-3.5 text-emerald-400" />
            Resumes stay private in your browser or encrypted workspace — never used to train models.
          </div>
          <div className="flex items-center gap-4">
            <Link href="/studio" className="hover:text-white">
              Studio IDE
            </Link>
            <Link href="/templates" className="hover:text-white">
              Templates
            </Link>
            <span className="inline-flex items-center gap-1">
              <FileText className="h-3.5 w-3.5" /> TeXResume Studio
            </span>
          </div>
        </div>
      </footer>
    </div>
  );
}
