import { displayUrl, escapeLatex, escapeLatexWithBold, escapeUrl } from "./latex-escape";
import type { LayoutSettings, ResumeData, TemplateDefinition } from "./types";

export const TEMPLATES: TemplateDefinition[] = [
  {
    id: "classic-swe",
    name: "Classic SWE",
    tagline: "The Clean Single-Column Software Engineering Standard",
    category: "software",
    atsScore: 99,
    columns: 1,
    engine: "pdflatex",
    defaultAccent: "#111827",
    fontFamily: "serif",
    badge: "Most Popular",
    description:
      "Clean single-column serif typography with crisp uppercase section rules and tight, scannable bullet spacing built for tech & startup recruiters.",
    recommendedFor: ["Software Engineers", "CS Interns", "Systems & ML Engineers"],
  },
  {
    id: "executive-finance",
    name: "Executive Finance & IB",
    tagline: "Wall Street, Consulting & Quant Gold Standard",
    category: "finance",
    atsScore: 99,
    columns: 1,
    engine: "pdflatex",
    defaultAccent: "#0F172A",
    fontFamily: "serif",
    badge: "99% ATS",
    description:
      "Authoritative centered header, classic serif hierarchy, and clean institutional alignment built for investment banking, consulting, and quant recruiting.",
    recommendedFor: ["Investment Banking", "Management Consulting", "Quant & Finance"],
  },
  {
    id: "modern-accent",
    name: "Modern Accent Tech",
    tagline: "Crisp Sans-Serif with Refined Color Hierarchy",
    category: "software",
    atsScore: 97,
    columns: 1,
    engine: "pdflatex",
    defaultAccent: "#1D4ED8",
    fontFamily: "sans",
    badge: "Clean Sans",
    description:
      "Modern sans-serif typography with subtle accent rules and left-aligned identity block. Stands out cleanly while staying 100% single-column ATS-safe.",
    recommendedFor: ["Full-Stack Devs", "Product Designers", "Startup Roles"],
  },
  {
    id: "compact-two-col",
    name: "Compact 2-Column",
    tagline: "High-Density Split Layout for Project-Heavy Profiles",
    category: "compact",
    atsScore: 92,
    columns: 2,
    engine: "pdflatex",
    defaultAccent: "#0F766E",
    fontFamily: "sans",
    badge: "High Density",
    description:
      "High-density 33%/67% split placing Education & Skills on the left while spotlighting Experience & Projects on the right.",
    recommendedFor: ["Hackathon Winners", "Senior Engineers", "New Grads with Many Projects"],
  },
  {
    id: "academic-cv",
    name: "Academic & Research CV",
    tagline: "Education-First Typography for PhD, MS & R&D",
    category: "academic",
    atsScore: 98,
    columns: 1,
    engine: "pdflatex",
    defaultAccent: "#1E3A5F",
    fontFamily: "serif",
    badge: "Research",
    description:
      "Structured for researchers, graduate applicants, and AI/ML scientists — prioritizes academic pedigree, publications, and peer-reviewed work.",
    recommendedFor: ["ML Researchers", "PhD / MS Applicants", "Faculty & Fellows"],
  },
  {
    id: "minimal-exec",
    name: "Executive Product & Lead",
    tagline: "Editorial Whitespace & Impact-First Framing",
    category: "product",
    atsScore: 98,
    columns: 1,
    engine: "pdflatex",
    defaultAccent: "#334155",
    fontFamily: "sans",
    badge: "Leadership",
    description:
      "Balanced breathing room, bold executive summary framing, and understated typography tailored for Product Managers, Engineering Managers, and Staff+ leaders.",
    recommendedFor: ["Product Managers", "Engineering Managers", "Staff+ Leaders"],
  },
];

export function getTemplateById(id: string): TemplateDefinition {
  return TEMPLATES.find((t) => t.id === id) ?? TEMPLATES[0];
}

/** Convert #RRGGBB to a LaTeX `rgb` model triplet (0-1 decimals) — works with both color & xcolor. */
function hexToRgbTriplet(hex: string): string {
  const clean = hex.replace("#", "").trim();
  const safe = /^[0-9a-fA-F]{6}$/.test(clean) ? clean : "111827";
  return [0, 2, 4]
    .map((i) => (parseInt(safe.slice(i, i + 2), 16) / 255).toFixed(3))
    .join(",");
}

function renderContactLinks(data: ResumeData, sep: string): string {
  const c = data.contact;
  const items: string[] = [];
  if (c.location) items.push(escapeLatex(c.location));
  if (c.phone) items.push(escapeLatex(c.phone));
  if (c.email) items.push(`\\href{mailto:${escapeLatex(c.email)}}{${escapeLatex(c.email)}}`);
  if (c.linkedin) items.push(`\\href{${escapeUrl(c.linkedin)}}{${displayUrl(c.linkedin)}}`);
  if (c.github) items.push(`\\href{${escapeUrl(c.github)}}{${displayUrl(c.github)}}`);
  if (c.website) items.push(`\\href{${escapeUrl(c.website)}}{${displayUrl(c.website)}}`);
  return items.join(sep);
}

function renderStandardPreamble(
  template: TemplateDefinition,
  layout: LayoutSettings
): string {
  const ptClass = layout.fontSizePt >= 10.75 ? "11pt" : "10pt";
  const accentRgb = hexToRgbTriplet(layout.accentHex || template.defaultAccent);
  const margin = layout.marginIn.toFixed(2);
  const stretch = layout.lineSpacing.toFixed(2);
  const isSans = template.fontFamily === "sans";

  return `% ============================================================================
% Generated by TeXResume Studio — Template: ${template.name}
% Compiles cleanly on pdfLaTeX, XeLaTeX, and any standard TeX Live setup
% ============================================================================
\\documentclass[letterpaper,${ptClass}]{article}

\\usepackage[top=${margin}in,bottom=${margin}in,left=${margin}in,right=${margin}in]{geometry}
\\usepackage{color}
\\usepackage{tabularx}
\\usepackage[hidelinks]{hyperref}

% Ensure ATS-safe Unicode glyph mapping (prevents fi/fl ligature parsing bugs)
\\IfFileExists{glyphtounicode.tex}{\\input{glyphtounicode}\\pdfgentounicode=1}{}

\\pagestyle{empty}
\\setlength{\\parindent}{0pt}
\\setlength{\\parskip}{0pt}
\\renewcommand{\\baselinestretch}{${stretch}}
\\urlstyle{same}
\\raggedbottom
\\raggedright

\\definecolor{accent}{rgb}{${accentRgb}}
\\definecolor{muted}{rgb}{0.294,0.333,0.388}
${isSans ? "\\renewcommand{\\familydefault}{\\sfdefault}" : ""}

% Clean, ATS-safe resume helper macros (LaTeX kernel + basic packages only)
\\newcommand{\\resumeSection}[1]{%
  \\vspace{7pt}%
  {\\color{accent}\\large\\bfseries\\MakeUppercase{#1}}\\par%
  \\vspace{1.5pt}%
  {\\color{accent}\\hrule height 0.7pt}%
  \\vspace{4pt}%
}

\\newcommand{\\resumeSubheading}[4]{%
  \\vspace{2pt}%
  \\begin{tabularx}{\\textwidth}{@{}X r@{}}%
    \\textbf{#1} & \\textbf{#2} \\\\%
    \\textit{\\small #3} & \\textit{\\small #4} \\\\
  \\end{tabularx}%
  \\vspace{-3pt}%
}

\\newcommand{\\resumeProjectHeading}[2]{%
  \\vspace{2pt}%
  \\begin{tabularx}{\\textwidth}{@{}X r@{}}%
    #1 & \\textit{\\small #2} \\\\
  \\end{tabularx}%
  \\vspace{-3pt}%
}

\\newcommand{\\resumeBulletListStart}{\\begin{list}{\\textbullet}{%
  \\setlength{\\leftmargin}{1.25em}\\setlength{\\labelwidth}{0.8em}\\setlength{\\labelsep}{0.45em}%
  \\setlength{\\topsep}{2pt}\\setlength{\\itemsep}{1.5pt}\\setlength{\\parsep}{0pt}\\setlength{\\partopsep}{0pt}}}
\\newcommand{\\resumeBulletListEnd}{\\end{list}\\vspace{1pt}}
\\newcommand{\\resumeItem}[1]{\\item\\small{#1}}
`;
}

function renderSingleColumnSections(
  data: ResumeData,
  template: TemplateDefinition,
  layout: LayoutSettings
): string {
  const order =
    template.id === "academic-cv" || template.id === "executive-finance"
      ? (["summary", "education", "experience", "projects", "skills", "certifications"] as const)
      : layout.sectionOrder;

  const blocks: string[] = [];

  for (const section of order) {
    if (section === "summary" && data.summary.trim()) {
      blocks.push(
        `% @section:summary\n\\resumeSection{Summary}\n\\small{${escapeLatexWithBold(data.summary)}}\\par\n`
      );
    }

    if (section === "education" && data.education.length > 0) {
      const items = data.education
        .map((ed) => {
          const degreeLine = [escapeLatex(ed.degree), ed.gpa ? `GPA: ${escapeLatex(ed.gpa)}` : ""]
            .filter(Boolean)
            .join(" — ");
          const coursework = ed.coursework.trim()
            ? `\n\\vspace{1pt}{\\small\\color{muted}\\textit{Coursework:} ${escapeLatex(ed.coursework)}}\\par`
            : "";
          return `% @item:${ed.id}\n\\resumeSubheading{${escapeLatex(ed.school)}}{${escapeLatex(ed.location)}}{${degreeLine}}{${escapeLatex(ed.graduationDate)}}${coursework}`;
        })
        .join("\n\\vspace{2pt}\n");
      blocks.push(`% @section:education\n\\resumeSection{Education}\n${items}\n`);
    }

    if (section === "experience" && data.experience.length > 0) {
      const items = data.experience
        .map((exp) => {
          const dates = [exp.startDate, exp.endDate].filter(Boolean).map(escapeLatex).join(" -- ");
          const bullets = exp.bullets
            .filter((b) => b.trim())
            .map((b) => `  \\resumeItem{${escapeLatexWithBold(b)}}`)
            .join("\n");
          const listBlock = bullets
            ? `\n\\resumeBulletListStart\n${bullets}\n\\resumeBulletListEnd`
            : "";
          // Finance style puts Company first; SWE/Modern puts Role first
          const primary =
            template.id === "executive-finance"
              ? escapeLatex(exp.company)
              : escapeLatex(exp.role);
          const secondary =
            template.id === "executive-finance"
              ? escapeLatex(exp.role)
              : escapeLatex(exp.company);
          const rightTop =
            template.id === "executive-finance" ? escapeLatex(exp.location) : dates;
          const rightBot =
            template.id === "executive-finance" ? dates : escapeLatex(exp.location);
          return `% @item:${exp.id}\n\\resumeSubheading{${primary}}{${rightTop}}{${secondary}}{${rightBot}}${listBlock}`;
        })
        .join("\n");
      blocks.push(`% @section:experience\n\\resumeSection{Experience}\n${items}\n`);
    }

    if (section === "projects" && data.projects.length > 0) {
      const title =
        template.id === "academic-cv" ? "Selected Publications \\& Projects" : "Projects";
      const items = data.projects
        .map((proj) => {
          const titlePart = proj.link.trim()
            ? `\\textbf{\\href{${escapeUrl(proj.link)}}{${escapeLatex(proj.name)}}}`
            : `\\textbf{${escapeLatex(proj.name)}}`;
          const stackPart = proj.techStack.trim()
            ? ` $|$ \\emph{\\small ${escapeLatex(proj.techStack)}}`
            : "";
          const bullets = proj.bullets
            .filter((b) => b.trim())
            .map((b) => `  \\resumeItem{${escapeLatexWithBold(b)}}`)
            .join("\n");
          const listBlock = bullets
            ? `\n\\resumeBulletListStart\n${bullets}\n\\resumeBulletListEnd`
            : "";
          return `% @item:${proj.id}\n\\resumeProjectHeading{${titlePart}${stackPart}}{${escapeLatex(proj.date)}}${listBlock}`;
        })
        .join("\n");
      blocks.push(`% @section:projects\n\\resumeSection{${title}}\n${items}\n`);
    }

    if (section === "skills" && data.skills.length > 0) {
      const rows = data.skills
        .filter((s) => s.category.trim() || s.items.trim())
        .map(
          (s) =>
            `% @item:${s.id}\n\\textbf{${escapeLatex(s.category)}:} ${escapeLatex(s.items)} \\\\`
        )
        .join("\n");
      if (rows) {
        blocks.push(
          `% @section:skills\n\\resumeSection{Technical Skills}\n{\\small\n${rows}\n}\\par\n`
        );
      }
    }

    if (section === "certifications" && data.certifications.filter((c) => c.trim()).length > 0) {
      const items = data.certifications
        .filter((c) => c.trim())
        .map((c) => `  \\resumeItem{${escapeLatexWithBold(c)}}`)
        .join("\n");
      blocks.push(
        `% @section:certifications\n\\resumeSection{Honors \\& Certifications}\n\\resumeBulletListStart\n${items}\n\\resumeBulletListEnd\n`
      );
    }
  }

  return blocks.join("\n");
}

function renderDeedyTwoColumn(
  data: ResumeData,
  template: TemplateDefinition,
  layout: LayoutSettings
): string {
  const preamble = renderStandardPreamble(template, layout);
  const contactLine = renderContactLinks(data, " $|$ ");

  const eduBlock = data.education
    .map((ed) => {
      const gpa = ed.gpa ? `\\\\\\textit{\\small GPA: ${escapeLatex(ed.gpa)}}` : "";
      const cw = ed.coursework
        ? `\\\\{\\footnotesize\\color{muted}${escapeLatex(ed.coursework)}}`
        : "";
      return `% @item:${ed.id}\n\\textbf{${escapeLatex(ed.school)}}\\\\\n{\\small ${escapeLatex(ed.degree)}}\\\\\n{\\footnotesize\\color{muted}${escapeLatex(ed.graduationDate)} $|$ ${escapeLatex(ed.location)}}${gpa}${cw}\\vspace{5pt}\\\\`;
    })
    .join("\n");

  const skillsBlock = data.skills
    .filter((s) => s.category.trim() || s.items.trim())
    .map(
      (s) =>
        `% @item:${s.id}\n\\textbf{\\small ${escapeLatex(s.category)}}\\\\\n{\\footnotesize ${escapeLatex(s.items)}}\\vspace{4pt}\\\\`
    )
    .join("\n");

  const certBlock = data.certifications
    .filter((c) => c.trim())
    .map((c) => `\\textbullet\\ {\\footnotesize ${escapeLatex(c)}}\\\\`)
    .join("\n");

  const expBlock = data.experience
    .map((exp) => {
      const dates = [exp.startDate, exp.endDate].filter(Boolean).map(escapeLatex).join(" -- ");
      const bullets = exp.bullets
        .filter((b) => b.trim())
        .map((b) => `  \\resumeItem{${escapeLatexWithBold(b)}}`)
        .join("\n");
      return `% @item:${exp.id}\n\\textbf{${escapeLatex(exp.role)}} \\hfill {\\footnotesize\\color{muted}${dates}}\\\\\n{\\small\\textit{${escapeLatex(exp.company)}} \\hfill ${escapeLatex(exp.location)}}\n\\resumeBulletListStart\n${bullets}\n\\resumeBulletListEnd`;
    })
    .join("\n");

  const projBlock = data.projects
    .map((proj) => {
      const bullets = proj.bullets
        .filter((b) => b.trim())
        .map((b) => `  \\resumeItem{${escapeLatexWithBold(b)}}`)
        .join("\n");
      return `% @item:${proj.id}\n\\textbf{${escapeLatex(proj.name)}} $|$ {\\footnotesize\\textit{${escapeLatex(proj.techStack)}}} \\hfill {\\footnotesize ${escapeLatex(proj.date)}}\n\\resumeBulletListStart\n${bullets}\n\\resumeBulletListEnd`;
    })
    .join("\n");

  return `${preamble}
\\begin{document}

% @section:header
\\begin{center}
  {\\LARGE\\bfseries\\color{accent} ${escapeLatex(data.contact.fullName)}}\\\\[3pt]
  ${data.contact.headline ? `{\\small\\color{muted} ${escapeLatex(data.contact.headline)}}\\\\[3pt]` : ""}
  {\\footnotesize ${contactLine}}
\\end{center}
\\vspace{2pt}
{\\color{accent}\\hrule height 1pt}
\\vspace{8pt}

\\noindent
\\begin{minipage}[t]{0.31\\textwidth}
  % @section:education
  \\resumeSection{Education}
  ${eduBlock}

  % @section:skills
  \\resumeSection{Skills}
  ${skillsBlock}

  ${certBlock ? `% @section:certifications\n  \\resumeSection{Honors}\n  ${certBlock}` : ""}
\\end{minipage}%
\\hfill
\\begin{minipage}[t]{0.65\\textwidth}
  ${data.summary.trim() ? `% @section:summary\n  \\resumeSection{Profile}\n  {\\small ${escapeLatexWithBold(data.summary)}}\\par\n` : ""}
  % @section:experience
  \\resumeSection{Experience}
  ${expBlock}

  % @section:projects
  \\resumeSection{Projects}
  ${projBlock}
\\end{minipage}

\\end{document}
`;
}

/**
 * Deterministically generate clean, compilable, human-readable LaTeX source
 * from structured ResumeData + chosen Template + LayoutSettings.
 */
export function generateLatexFromData(
  data: ResumeData,
  templateId: string,
  layout: LayoutSettings
): string {
  const template = getTemplateById(templateId);

  if (template.id === "compact-two-col") {
    return renderDeedyTwoColumn(data, template, layout);
  }

  const preamble = renderStandardPreamble(template, layout);
  const contactLine = renderContactLinks(data, " \\ $|$ \\ ");

  const isLeftHeader = template.id === "modern-accent" || template.id === "minimal-exec";
  const headerBlock = isLeftHeader
    ? `% @section:header
{\\Huge\\bfseries\\color{accent} ${escapeLatex(data.contact.fullName)}}\\par
\\vspace{2pt}
${data.contact.headline ? `{\\normalsize\\color{muted} ${escapeLatex(data.contact.headline)}}\\par\\vspace{2pt}` : ""}
{\\small ${contactLine}}\\par
\\vspace{4pt}
{\\color{accent}\\hrule height 1.2pt}
\\vspace{2pt}`
    : `% @section:header
\\begin{center}
  {\\Huge\\bfseries\\scshape ${escapeLatex(data.contact.fullName)}}\\\\[4pt]
  ${data.contact.headline && template.id !== "classic-swe" ? `{\\small\\color{muted} ${escapeLatex(data.contact.headline)}}\\\\[3pt]` : ""}
  {\\small ${contactLine}}
\\end{center}
\\vspace{-6pt}`;

  const body = renderSingleColumnSections(data, template, layout);

  return `${preamble}
\\begin{document}

${headerBlock}

${body}
\\end{document}
`;
}
