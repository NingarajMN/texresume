import Link from "next/link";
import { ArrowRight, CheckCircle2, Code2, ShieldCheck, Sparkles } from "lucide-react";
import { TEMPLATES } from "@/lib/templates";

export const metadata = {
  title: "ATS-Verified LaTeX Resume Templates",
  description:
    "Browse free, standard LaTeX resume templates — Classic SWE, Executive Finance, Compact 2-Column, Academic CV, and Modern Accent. Edit online with instant PDF preview.",
};

export default function TemplatesPage() {
  return (
    <div className="min-h-screen bg-ink-950 text-slate-100">
      <header className="sticky top-0 z-30 border-b border-ink-800 bg-ink-950/85 backdrop-blur">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-6 py-4">
          <Link href="/" className="flex items-center gap-2 font-bold text-white">
            <span className="flex h-7 w-7 items-center justify-center rounded-md bg-brand-600 font-mono text-xs">
              TeX
            </span>
            TeXResume
          </Link>
          <div className="flex items-center gap-4 text-sm">
            <Link href="/" className="text-slate-400 hover:text-white">
              Home
            </Link>
            <Link
              href="/studio"
              className="inline-flex items-center gap-1.5 rounded-lg bg-brand-600 px-4 py-2 text-xs font-semibold text-white hover:bg-brand-500"
            >
              Open Studio <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-6 py-14">
        <div className="max-w-2xl">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-brand-500/30 bg-brand-500/10 px-3 py-1 text-xs font-medium text-brand-300">
            <Sparkles className="h-3.5 w-3.5" /> 100% Free · Zero Watermarks · Standard TeX Live
          </span>
          <h1 className="mt-4 text-3xl font-bold tracking-tight text-white sm:text-4xl">
            ATS-Verified LaTeX Resume Templates
          </h1>
          <p className="mt-3 text-sm leading-relaxed text-slate-400">
            Every template compiles cleanly in Cloud TeX Live and any standard pdfLaTeX setup with{" "}
            <code className="font-mono text-slate-300">\pdfgentounicode=1</code> enabled for clean Workday &amp;
            Greenhouse parsing. Click any template to start editing immediately — no account required.
          </p>
        </div>

        <div className="mt-10 grid gap-6 md:grid-cols-2 lg:grid-cols-3">
          {TEMPLATES.map((tpl) => (
            <div
              key={tpl.id}
              className="group flex flex-col overflow-hidden rounded-xl border border-ink-700 bg-ink-900/70 transition hover:border-brand-500/60"
            >
              {/* Miniature Paper Wireframe Preview */}
              <div className="relative flex h-56 items-center justify-center bg-gradient-to-b from-ink-850 to-ink-950 p-5">
                <div className="h-full w-40 rounded-sm bg-white p-3 text-slate-900 shadow-xl transition duration-300 group-hover:-translate-y-1">
                  <div
                    className={`mb-1.5 h-2.5 w-24 rounded-xs ${tpl.id === "modern-accent" || tpl.id === "minimal-exec" ? "" : "mx-auto"}`}
                    style={{ backgroundColor: tpl.defaultAccent }}
                  />
                  <div
                    className={`mb-2.5 h-1 w-28 rounded-xs bg-slate-300 ${tpl.id === "modern-accent" || tpl.id === "minimal-exec" ? "" : "mx-auto"}`}
                  />
                  {tpl.columns === 2 ? (
                    <div className="grid grid-cols-3 gap-2">
                      <div className="space-y-1.5">
                        <div className="h-1.5 w-full rounded-xs" style={{ backgroundColor: tpl.defaultAccent }} />
                        <div className="h-1 w-4/5 bg-slate-300" />
                        <div className="h-1 w-full bg-slate-200" />
                        <div className="mt-2 h-1.5 w-full rounded-xs" style={{ backgroundColor: tpl.defaultAccent }} />
                        <div className="h-1 w-full bg-slate-200" />
                      </div>
                      <div className="col-span-2 space-y-1.5">
                        <div className="h-1.5 w-16 rounded-xs" style={{ backgroundColor: tpl.defaultAccent }} />
                        <div className="h-1 w-full bg-slate-300" />
                        <div className="h-1 w-11/12 bg-slate-200" />
                        <div className="h-1 w-10/12 bg-slate-200" />
                        <div className="mt-2 h-1.5 w-14 rounded-xs" style={{ backgroundColor: tpl.defaultAccent }} />
                        <div className="h-1 w-full bg-slate-200" />
                        <div className="h-1 w-9/12 bg-slate-200" />
                      </div>
                    </div>
                  ) : (
                    <div className="space-y-2">
                      {[1, 2, 3].map((row) => (
                        <div key={row} className="space-y-1">
                          <div className="h-1 w-14 rounded-xs" style={{ backgroundColor: tpl.defaultAccent }} />
                          <div className="h-[1px] w-full opacity-40" style={{ backgroundColor: tpl.defaultAccent }} />
                          <div className="h-1 w-full bg-slate-300" />
                          <div className="h-1 w-11/12 bg-slate-200" />
                          <div className="h-1 w-4/5 bg-slate-200" />
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                <span className="absolute top-3 left-3 rounded-full bg-ink-900/90 px-2.5 py-0.5 text-[11px] font-medium text-brand-300 ring-1 ring-brand-500/30">
                  {tpl.badge}
                </span>
                <span className="absolute top-3 right-3 inline-flex items-center gap-1 rounded-full bg-emerald-500/15 px-2 py-0.5 font-mono text-[11px] text-emerald-300 ring-1 ring-emerald-500/30">
                  <ShieldCheck className="h-3 w-3" /> {tpl.atsScore}% ATS
                </span>
              </div>

              <div className="flex flex-1 flex-col p-5">
                <h2 className="text-base font-semibold text-white">{tpl.name}</h2>
                <p className="mt-0.5 text-xs font-medium text-brand-300">{tpl.tagline}</p>
                <p className="mt-2 flex-1 text-xs leading-relaxed text-slate-400">{tpl.description}</p>

                <div className="mt-4 flex flex-wrap gap-1.5">
                  {tpl.recommendedFor.map((r) => (
                    <span key={r} className="rounded bg-ink-800 px-2 py-0.5 text-[10px] text-slate-300">
                      {r}
                    </span>
                  ))}
                </div>

                <div className="mt-5 flex items-center justify-between border-t border-ink-800 pt-4">
                  <span className="inline-flex items-center gap-1 font-mono text-[11px] text-slate-400">
                    <Code2 className="h-3.5 w-3.5" /> {tpl.engine} · {tpl.columns}-col
                  </span>
                  <Link
                    href={`/studio?template=${tpl.id}`}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-brand-600 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-brand-500"
                  >
                    Use Template <ArrowRight className="h-3.5 w-3.5" />
                  </Link>
                </div>
              </div>
            </div>
          ))}
        </div>

        <section className="mt-16 rounded-2xl border border-ink-700 bg-ink-900/60 p-8 text-center">
          <CheckCircle2 className="mx-auto h-7 w-7 text-emerald-400" />
          <h2 className="mt-3 text-xl font-bold text-white">Already have a PDF resume?</h2>
          <p className="mx-auto mt-2 max-w-lg text-sm text-slate-400">
            Upload your existing Word or PDF resume inside the Studio and convert it into any of these clean LaTeX
            templates in seconds.
          </p>
          <Link
            href="/studio"
            className="mt-5 inline-flex items-center gap-2 rounded-lg bg-white px-5 py-2.5 text-xs font-semibold text-ink-950 hover:bg-slate-200"
          >
            Open Studio &amp; Import PDF <ArrowRight className="h-4 w-4" />
          </Link>
        </section>
      </main>
    </div>
  );
}
