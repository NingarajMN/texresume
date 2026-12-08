"use client";

import { useState } from "react";
import {
  Award,
  Briefcase,
  ChevronDown,
  ChevronRight,
  FolderGit2,
  GraduationCap,
  Plus,
  Sliders,
  Sparkles,
  Trash2,
  User,
  Wrench,
} from "lucide-react";
import { SAMPLE_ACADEMIC_RESUME, SAMPLE_FINANCE_RESUME, SAMPLE_SWE_RESUME } from "@/lib/sample-resumes";
import type { LayoutSettings, ResumeData } from "@/lib/types";

interface Props {
  data: ResumeData;
  layout: LayoutSettings;
  onChangeData: (next: ResumeData) => void;
  onChangeLayout: (next: LayoutSettings) => void;
  onAutoFitOnePage: () => void;
}

type SectionKey = "contact" | "experience" | "projects" | "education" | "skills" | "certifications" | "layout";

const ACCENT_SWATCHES = ["#111827", "#1E3A8A", "#1D4ED8", "#0F766E", "#6D28D9", "#991B1B", "#334155"];

const inputCls =
  "w-full rounded-md border border-ink-700 bg-ink-900 px-2.5 py-1.5 text-xs text-slate-100 placeholder:text-slate-500 focus:border-brand-500 focus:outline-none";

const labelCls = "mb-1 block text-[11px] font-medium text-slate-400";

export default function FormEditor({ data, layout, onChangeData, onChangeLayout, onAutoFitOnePage }: Props) {
  const [open, setOpen] = useState<Record<SectionKey, boolean>>({
    contact: true,
    experience: true,
    projects: false,
    education: false,
    skills: false,
    certifications: false,
    layout: false,
  });

  const toggle = (k: SectionKey) => setOpen((prev) => ({ ...prev, [k]: !prev[k] }));
  const uid = (p: string) => `${p}-${Math.random().toString(36).slice(2, 8)}`;

  const updateContact = (field: keyof ResumeData["contact"], val: string) =>
    onChangeData({ ...data, contact: { ...data.contact, [field]: val } });

  return (
    <div className="scroll-thin h-full overflow-y-auto bg-ink-950 p-3 pb-24">
      {/* Quick Role Presets */}
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-ink-700 bg-ink-900/70 px-3 py-2">
        <span className="text-[11px] text-slate-400">Load sample profile:</span>
        <div className="flex gap-1.5">
          {[
            { label: "SWE", preset: SAMPLE_SWE_RESUME },
            { label: "Finance / IB", preset: SAMPLE_FINANCE_RESUME },
            { label: "Academic / ML", preset: SAMPLE_ACADEMIC_RESUME },
          ].map((p) => (
            <button
              key={p.label}
              type="button"
              onClick={() => onChangeData(structuredClone(p.preset))}
              className="rounded border border-ink-600 bg-ink-800 px-2 py-0.5 text-[11px] text-slate-200 hover:border-brand-500 hover:text-white"
            >
              {p.label}
            </button>
          ))}
        </div>
      </div>

      <p className="mb-3 rounded-md border border-emerald-500/20 bg-emerald-500/5 px-2.5 py-1.5 text-[11px] text-emerald-300">
        Auto-escaping active: type <code className="font-mono">25%</code>, <code className="font-mono">$50k</code>,{" "}
        <code className="font-mono">R&amp;D</code> freely. Wrap metrics in{" "}
        <code className="font-mono">**bold**</code>.
      </p>

      <div className="space-y-2.5">
        {/* 1. CONTACT & SUMMARY */}
        <SectionCard
          title="Contact & Summary"
          icon={<User className="h-3.5 w-3.5 text-brand-400" />}
          isOpen={open.contact}
          onToggle={() => toggle("contact")}
        >
          <div className="grid grid-cols-2 gap-2.5">
            <div>
              <label className={labelCls}>Full Name</label>
              <input className={inputCls} value={data.contact.fullName} onChange={(e) => updateContact("fullName", e.target.value)} />
            </div>
            <div>
              <label className={labelCls}>Headline (optional)</label>
              <input className={inputCls} value={data.contact.headline} onChange={(e) => updateContact("headline", e.target.value)} />
            </div>
            <div>
              <label className={labelCls}>Email</label>
              <input className={inputCls} value={data.contact.email} onChange={(e) => updateContact("email", e.target.value)} />
            </div>
            <div>
              <label className={labelCls}>Phone</label>
              <input className={inputCls} value={data.contact.phone} onChange={(e) => updateContact("phone", e.target.value)} />
            </div>
            <div>
              <label className={labelCls}>Location</label>
              <input className={inputCls} value={data.contact.location} onChange={(e) => updateContact("location", e.target.value)} />
            </div>
            <div>
              <label className={labelCls}>LinkedIn</label>
              <input className={inputCls} value={data.contact.linkedin} onChange={(e) => updateContact("linkedin", e.target.value)} />
            </div>
            <div>
              <label className={labelCls}>GitHub</label>
              <input className={inputCls} value={data.contact.github} onChange={(e) => updateContact("github", e.target.value)} />
            </div>
            <div>
              <label className={labelCls}>Portfolio / Website</label>
              <input className={inputCls} value={data.contact.website} onChange={(e) => updateContact("website", e.target.value)} />
            </div>
          </div>
          <div className="mt-2.5">
            <label className={labelCls}>Executive Summary (leave empty for classic SWE style)</label>
            <textarea
              rows={2}
              className={inputCls}
              placeholder="2-sentence summary of your impact..."
              value={data.summary}
              onChange={(e) => onChangeData({ ...data, summary: e.target.value })}
            />
          </div>
        </SectionCard>

        {/* 2. EXPERIENCE */}
        <SectionCard
          title={`Experience (${data.experience.length})`}
          icon={<Briefcase className="h-3.5 w-3.5 text-brand-400" />}
          isOpen={open.experience}
          onToggle={() => toggle("experience")}
          action={
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onChangeData({
                  ...data,
                  experience: [
                    ...data.experience,
                    { id: uid("exp"), company: "Company", role: "Role Title", location: "Remote", startDate: "Jan 2025", endDate: "Present", bullets: ["Shipped impactful feature improving latency by 40%."] },
                  ],
                });
                setOpen((p) => ({ ...p, experience: true }));
              }}
              className="inline-flex items-center gap-1 rounded bg-brand-600/20 px-2 py-0.5 text-[11px] font-medium text-brand-300 hover:bg-brand-600/35"
            >
              <Plus className="h-3 w-3" /> Add
            </button>
          }
        >
          <div className="space-y-3">
            {data.experience.map((exp, idx) => (
              <div key={exp.id} className="rounded-lg border border-ink-700 bg-ink-900/60 p-2.5">
                <div className="mb-2 flex items-center justify-between">
                  <span className="text-[11px] font-semibold text-slate-300">
                    #{idx + 1} · {exp.company || "New Role"}
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      onChangeData({ ...data, experience: data.experience.filter((x) => x.id !== exp.id) })
                    }
                    className="rounded p-1 text-slate-500 hover:bg-red-500/15 hover:text-red-400"
                    title="Delete role"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <input
                    className={inputCls}
                    placeholder="Role / Title"
                    value={exp.role}
                    onChange={(e) => {
                      const next = [...data.experience];
                      next[idx] = { ...exp, role: e.target.value };
                      onChangeData({ ...data, experience: next });
                    }}
                  />
                  <input
                    className={inputCls}
                    placeholder="Company"
                    value={exp.company}
                    onChange={(e) => {
                      const next = [...data.experience];
                      next[idx] = { ...exp, company: e.target.value };
                      onChangeData({ ...data, experience: next });
                    }}
                  />
                  <input
                    className={inputCls}
                    placeholder="Location"
                    value={exp.location}
                    onChange={(e) => {
                      const next = [...data.experience];
                      next[idx] = { ...exp, location: e.target.value };
                      onChangeData({ ...data, experience: next });
                    }}
                  />
                  <div className="grid grid-cols-2 gap-1.5">
                    <input
                      className={inputCls}
                      placeholder="Start"
                      value={exp.startDate}
                      onChange={(e) => {
                        const next = [...data.experience];
                        next[idx] = { ...exp, startDate: e.target.value };
                        onChangeData({ ...data, experience: next });
                      }}
                    />
                    <input
                      className={inputCls}
                      placeholder="End"
                      value={exp.endDate}
                      onChange={(e) => {
                        const next = [...data.experience];
                        next[idx] = { ...exp, endDate: e.target.value };
                        onChangeData({ ...data, experience: next });
                      }}
                    />
                  </div>
                </div>
                <div className="mt-2 space-y-1.5">
                  {exp.bullets.map((b, bIdx) => (
                    <div key={bIdx} className="flex gap-1.5">
                      <textarea
                        rows={2}
                        className={inputCls}
                        value={b}
                        onChange={(e) => {
                          const next = [...data.experience];
                          const bullets = [...exp.bullets];
                          bullets[bIdx] = e.target.value;
                          next[idx] = { ...exp, bullets };
                          onChangeData({ ...data, experience: next });
                        }}
                      />
                      <button
                        type="button"
                        onClick={() => {
                          const next = [...data.experience];
                          next[idx] = { ...exp, bullets: exp.bullets.filter((_, i) => i !== bIdx) };
                          onChangeData({ ...data, experience: next });
                        }}
                        className="self-start rounded p-1 text-slate-500 hover:text-red-400"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  ))}
                  <button
                    type="button"
                    onClick={() => {
                      const next = [...data.experience];
                      next[idx] = { ...exp, bullets: [...exp.bullets, ""] };
                      onChangeData({ ...data, experience: next });
                    }}
                    className="inline-flex items-center gap-1 text-[11px] text-brand-400 hover:text-brand-300"
                  >
                    <Plus className="h-3 w-3" /> Add bullet
                  </button>
                </div>
              </div>
            ))}
          </div>
        </SectionCard>

        {/* 3. PROJECTS */}
        <SectionCard
          title={`Projects (${data.projects.length})`}
          icon={<FolderGit2 className="h-3.5 w-3.5 text-brand-400" />}
          isOpen={open.projects}
          onToggle={() => toggle("projects")}
          action={
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onChangeData({
                  ...data,
                  projects: [
                    ...data.projects,
                    { id: uid("proj"), name: "New Project", techStack: "TypeScript, Next.js", link: "", date: "2026", bullets: ["Built and launched end-to-end."] },
                  ],
                });
                setOpen((p) => ({ ...p, projects: true }));
              }}
              className="inline-flex items-center gap-1 rounded bg-brand-600/20 px-2 py-0.5 text-[11px] font-medium text-brand-300 hover:bg-brand-600/35"
            >
              <Plus className="h-3 w-3" /> Add
            </button>
          }
        >
          <div className="space-y-3">
            {data.projects.map((proj, idx) => (
              <div key={proj.id} className="rounded-lg border border-ink-700 bg-ink-900/60 p-2.5">
                <div className="mb-2 flex items-center justify-between">
                  <span className="text-[11px] font-semibold text-slate-300">{proj.name || "Project"}</span>
                  <button
                    type="button"
                    onClick={() =>
                      onChangeData({ ...data, projects: data.projects.filter((x) => x.id !== proj.id) })
                    }
                    className="rounded p-1 text-slate-500 hover:text-red-400"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <input
                    className={inputCls}
                    placeholder="Project Name"
                    value={proj.name}
                    onChange={(e) => {
                      const next = [...data.projects];
                      next[idx] = { ...proj, name: e.target.value };
                      onChangeData({ ...data, projects: next });
                    }}
                  />
                  <input
                    className={inputCls}
                    placeholder="Date (e.g. 2025)"
                    value={proj.date}
                    onChange={(e) => {
                      const next = [...data.projects];
                      next[idx] = { ...proj, date: e.target.value };
                      onChangeData({ ...data, projects: next });
                    }}
                  />
                  <input
                    className={inputCls}
                    placeholder="Tech Stack"
                    value={proj.techStack}
                    onChange={(e) => {
                      const next = [...data.projects];
                      next[idx] = { ...proj, techStack: e.target.value };
                      onChangeData({ ...data, projects: next });
                    }}
                  />
                  <input
                    className={inputCls}
                    placeholder="GitHub / Live URL"
                    value={proj.link}
                    onChange={(e) => {
                      const next = [...data.projects];
                      next[idx] = { ...proj, link: e.target.value };
                      onChangeData({ ...data, projects: next });
                    }}
                  />
                </div>
                <div className="mt-2 space-y-1.5">
                  {proj.bullets.map((b, bIdx) => (
                    <div key={bIdx} className="flex gap-1.5">
                      <textarea
                        rows={2}
                        className={inputCls}
                        value={b}
                        onChange={(e) => {
                          const next = [...data.projects];
                          const bullets = [...proj.bullets];
                          bullets[bIdx] = e.target.value;
                          next[idx] = { ...proj, bullets };
                          onChangeData({ ...data, projects: next });
                        }}
                      />
                      <button
                        type="button"
                        onClick={() => {
                          const next = [...data.projects];
                          next[idx] = { ...proj, bullets: proj.bullets.filter((_, i) => i !== bIdx) };
                          onChangeData({ ...data, projects: next });
                        }}
                        className="self-start rounded p-1 text-slate-500 hover:text-red-400"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  ))}
                  <button
                    type="button"
                    onClick={() => {
                      const next = [...data.projects];
                      next[idx] = { ...proj, bullets: [...proj.bullets, ""] };
                      onChangeData({ ...data, projects: next });
                    }}
                    className="inline-flex items-center gap-1 text-[11px] text-brand-400 hover:text-brand-300"
                  >
                    <Plus className="h-3 w-3" /> Add bullet
                  </button>
                </div>
              </div>
            ))}
          </div>
        </SectionCard>

        {/* 4. EDUCATION */}
        <SectionCard
          title={`Education (${data.education.length})`}
          icon={<GraduationCap className="h-3.5 w-3.5 text-brand-400" />}
          isOpen={open.education}
          onToggle={() => toggle("education")}
          action={
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onChangeData({
                  ...data,
                  education: [
                    ...data.education,
                    { id: uid("edu"), school: "University Name", degree: "B.S. Computer Science", location: "", graduationDate: "May 2026", gpa: "", coursework: "" },
                  ],
                });
                setOpen((p) => ({ ...p, education: true }));
              }}
              className="inline-flex items-center gap-1 rounded bg-brand-600/20 px-2 py-0.5 text-[11px] font-medium text-brand-300 hover:bg-brand-600/35"
            >
              <Plus className="h-3 w-3" /> Add
            </button>
          }
        >
          <div className="space-y-2.5">
            {data.education.map((ed, idx) => (
              <div key={ed.id} className="rounded-lg border border-ink-700 bg-ink-900/60 p-2.5">
                <div className="mb-2 flex justify-between">
                  <span className="text-[11px] font-semibold text-slate-300">{ed.school || "School"}</span>
                  <button
                    type="button"
                    onClick={() => onChangeData({ ...data, education: data.education.filter((x) => x.id !== ed.id) })}
                    className="text-slate-500 hover:text-red-400"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <input className={inputCls} placeholder="School" value={ed.school} onChange={(e) => { const n = [...data.education]; n[idx] = { ...ed, school: e.target.value }; onChangeData({ ...data, education: n }); }} />
                  <input className={inputCls} placeholder="Location" value={ed.location} onChange={(e) => { const n = [...data.education]; n[idx] = { ...ed, location: e.target.value }; onChangeData({ ...data, education: n }); }} />
                  <input className={inputCls} placeholder="Degree" value={ed.degree} onChange={(e) => { const n = [...data.education]; n[idx] = { ...ed, degree: e.target.value }; onChangeData({ ...data, education: n }); }} />
                  <input className={inputCls} placeholder="Grad Date" value={ed.graduationDate} onChange={(e) => { const n = [...data.education]; n[idx] = { ...ed, graduationDate: e.target.value }; onChangeData({ ...data, education: n }); }} />
                  <input className={inputCls} placeholder="GPA" value={ed.gpa} onChange={(e) => { const n = [...data.education]; n[idx] = { ...ed, gpa: e.target.value }; onChangeData({ ...data, education: n }); }} />
                  <input className={inputCls} placeholder="Relevant Coursework" value={ed.coursework} onChange={(e) => { const n = [...data.education]; n[idx] = { ...ed, coursework: e.target.value }; onChangeData({ ...data, education: n }); }} />
                </div>
              </div>
            ))}
          </div>
        </SectionCard>

        {/* 5. SKILLS */}
        <SectionCard
          title={`Skills (${data.skills.length})`}
          icon={<Wrench className="h-3.5 w-3.5 text-brand-400" />}
          isOpen={open.skills}
          onToggle={() => toggle("skills")}
          action={
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onChangeData({ ...data, skills: [...data.skills, { id: uid("sk"), category: "Tools", items: "" }] });
                setOpen((p) => ({ ...p, skills: true }));
              }}
              className="inline-flex items-center gap-1 rounded bg-brand-600/20 px-2 py-0.5 text-[11px] font-medium text-brand-300 hover:bg-brand-600/35"
            >
              <Plus className="h-3 w-3" /> Add
            </button>
          }
        >
          <div className="space-y-2">
            {data.skills.map((sk, idx) => (
              <div key={sk.id} className="grid grid-cols-[120px_1fr_24px] items-center gap-1.5">
                <input
                  className={inputCls}
                  placeholder="Category"
                  value={sk.category}
                  onChange={(e) => {
                    const n = [...data.skills];
                    n[idx] = { ...sk, category: e.target.value };
                    onChangeData({ ...data, skills: n });
                  }}
                />
                <input
                  className={inputCls}
                  placeholder="Go, TypeScript, Docker..."
                  value={sk.items}
                  onChange={(e) => {
                    const n = [...data.skills];
                    n[idx] = { ...sk, items: e.target.value };
                    onChangeData({ ...data, skills: n });
                  }}
                />
                <button
                  type="button"
                  onClick={() => onChangeData({ ...data, skills: data.skills.filter((x) => x.id !== sk.id) })}
                  className="text-slate-500 hover:text-red-400"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            ))}
          </div>
        </SectionCard>

        {/* 6. CERTIFICATIONS */}
        <SectionCard
          title={`Honors & Certifications (${data.certifications.length})`}
          icon={<Award className="h-3.5 w-3.5 text-brand-400" />}
          isOpen={open.certifications}
          onToggle={() => toggle("certifications")}
        >
          <textarea
            rows={3}
            className={inputCls}
            placeholder="One award or certification per line..."
            value={data.certifications.join("\n")}
            onChange={(e) =>
              onChangeData({ ...data, certifications: e.target.value.split("\n") })
            }
          />
        </SectionCard>

        {/* 7. LAYOUT & 1-PAGE TUNER */}
        <SectionCard
          title="Typography & 1-Page Tuner"
          icon={<Sliders className="h-3.5 w-3.5 text-brand-400" />}
          isOpen={open.layout}
          onToggle={() => toggle("layout")}
        >
          <div className="space-y-3">
            <div className="grid grid-cols-3 gap-2">
              <div>
                <label className={labelCls}>Font Size</label>
                <select
                  className={inputCls}
                  value={layout.fontSizePt}
                  onChange={(e) =>
                    onChangeLayout({ ...layout, fontSizePt: Number(e.target.value) as LayoutSettings["fontSizePt"] })
                  }
                >
                  <option value={9.5}>9.5 pt (Compact)</option>
                  <option value={10}>10 pt</option>
                  <option value={10.5}>10.5 pt (Default)</option>
                  <option value={11}>11 pt (Spacious)</option>
                </select>
              </div>
              <div>
                <label className={labelCls}>Page Margins</label>
                <select
                  className={inputCls}
                  value={layout.marginIn}
                  onChange={(e) =>
                    onChangeLayout({ ...layout, marginIn: Number(e.target.value) as LayoutSettings["marginIn"] })
                  }
                >
                  <option value={0.38}>0.38 in (Tight)</option>
                  <option value={0.45}>0.45 in (Default)</option>
                  <option value={0.55}>0.55 in</option>
                  <option value={0.65}>0.65 in (Wide)</option>
                </select>
              </div>
              <div>
                <label className={labelCls}>Line Spacing</label>
                <select
                  className={inputCls}
                  value={layout.lineSpacing}
                  onChange={(e) =>
                    onChangeLayout({ ...layout, lineSpacing: Number(e.target.value) as LayoutSettings["lineSpacing"] })
                  }
                >
                  <option value={0.92}>0.92× (Compact)</option>
                  <option value={1.0}>1.00× (Default)</option>
                  <option value={1.08}>1.08×</option>
                  <option value={1.15}>1.15× (Airy)</option>
                </select>
              </div>
            </div>

            <div>
              <label className={labelCls}>Accent Color</label>
              <div className="flex items-center gap-2">
                {ACCENT_SWATCHES.map((hex) => (
                  <button
                    key={hex}
                    type="button"
                    onClick={() => onChangeLayout({ ...layout, accentHex: hex })}
                    className={`h-6 w-6 rounded-full border-2 ${
                      layout.accentHex.toLowerCase() === hex.toLowerCase() ? "border-white scale-110" : "border-transparent"
                    }`}
                    style={{ backgroundColor: hex }}
                    title={hex}
                  />
                ))}
              </div>
            </div>

            <button
              type="button"
              onClick={onAutoFitOnePage}
              className="flex w-full items-center justify-center gap-1.5 rounded-md bg-brand-600/20 py-1.5 text-xs font-medium text-brand-300 ring-1 ring-brand-500/40 hover:bg-brand-600/30"
            >
              <Sparkles className="h-3.5 w-3.5" />
              One-Click Compact for 1 Page
            </button>
          </div>
        </SectionCard>
      </div>
    </div>
  );
}

function SectionCard({
  title,
  icon,
  isOpen,
  onToggle,
  action,
  children,
}: {
  title: string;
  icon: React.ReactNode;
  isOpen: boolean;
  onToggle: () => void;
  action?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <div className="rounded-lg border border-ink-700 bg-ink-900/40">
      <div
        role="button"
        tabIndex={0}
        onClick={onToggle}
        onKeyDown={(e) => (e.key === "Enter" || e.key === " ") && onToggle()}
        className="flex cursor-pointer items-center justify-between px-3 py-2 text-xs font-semibold text-slate-200 hover:bg-ink-800/50"
      >
        <div className="flex items-center gap-2">
          {isOpen ? <ChevronDown className="h-3.5 w-3.5 text-slate-500" /> : <ChevronRight className="h-3.5 w-3.5 text-slate-500" />}
          {icon}
          <span>{title}</span>
        </div>
        {action}
      </div>
      {isOpen && <div className="border-t border-ink-700/80 p-3">{children}</div>}
    </div>
  );
}
