import type { AtsReport, ResumeData } from "./types";

const STOPWORDS = new Set(
  "a an and are as at be by for from has have in into is it its of on or that the their this to was were will with within you your we our they them using use used across over per via who what when where which while about after before during than then also more most such other any all each both few many some very can may must should would could not no nor only own same so too just being been do does did done having he she his her i me my mine us experience work working team teams strong ability skills skill responsibilities responsible including include includes role roles job candidate candidates years year plus preferred required requirements requirement qualifications qualification knowledge understanding excellent good great new etc like well looking join company".split(
    " "
  )
);

const SECTION_ALIASES: Record<string, string[]> = {
  Experience: ["experience", "employment", "work history", "professional experience"],
  Education: ["education", "academic", "university", "degree"],
  Skills: ["skills", "technical skills", "technologies", "competencies"],
  Projects: ["projects", "publications", "portfolio"],
  Contact: ["@", "linkedin", "phone", "email"],
};

const ACTION_VERBS = [
  "architected",
  "built",
  "designed",
  "led",
  "launched",
  "shipped",
  "optimized",
  "reduced",
  "increased",
  "automated",
  "engineered",
  "implemented",
  "developed",
  "scaled",
  "migrated",
  "drove",
  "delivered",
  "improved",
  "mentored",
  "created",
  "redesigned",
  "spearheaded",
  "published",
  "constructed",
  "authored",
];

export function extractKeywords(text: string, limit = 40): string[] {
  const normalized = text
    .toLowerCase()
    .replace(/[^a-z0-9+#./\-\s]/g, " ")
    .replace(/\s+/g, " ");

  const tokens = normalized.split(" ").filter((t) => t.length > 1 && !STOPWORDS.has(t));

  const counts = new Map<string, number>();

  // Unigrams
  for (const tok of tokens) {
    const clean = tok.replace(/^[./\-]+|[./\-]+$/g, "");
    if (clean.length < 2 || STOPWORDS.has(clean) || /^\d+$/.test(clean)) continue;
    counts.set(clean, (counts.get(clean) ?? 0) + 1);
  }

  // Bigrams (e.g., "machine learning", "distributed systems", "react native")
  for (let i = 0; i < tokens.length - 1; i++) {
    const a = tokens[i];
    const b = tokens[i + 1];
    if (STOPWORDS.has(a) || STOPWORDS.has(b) || a.length < 2 || b.length < 2) continue;
    if (/^\d+$/.test(a) || /^\d+$/.test(b)) continue;
    const bigram = `${a} ${b}`;
    counts.set(bigram, (counts.get(bigram) ?? 0) + 1.5);
  }

  return [...counts.entries()]
    .filter(([term, score]) => score >= 1.5 || /[+#.]|^[a-z]{2,}$/.test(term))
    .sort((x, y) => y[1] - x[1])
    .slice(0, limit)
    .map(([term]) => term);
}

export function flattenResumeText(data: ResumeData): string {
  const parts: string[] = [
    data.contact.fullName,
    data.contact.headline,
    data.contact.email,
    data.contact.linkedin,
    data.summary,
    ...data.education.flatMap((e) => [e.school, e.degree, e.coursework]),
    ...data.experience.flatMap((e) => [e.company, e.role, ...e.bullets]),
    ...data.projects.flatMap((p) => [p.name, p.techStack, ...p.bullets]),
    ...data.skills.flatMap((s) => [s.category, s.items]),
    ...data.certifications,
  ];
  return parts.filter(Boolean).join("\n");
}

/**
 * Strip LaTeX commands to approximate what an ATS parser extracts from the PDF text layer.
 */
export function latexToPlainText(tex: string): string {
  const bodyMatch = tex.match(/\\begin\{document\}([\s\S]*?)\\end\{document\}/);
  const body = bodyMatch ? bodyMatch[1] : tex;
  return body
    .replace(/(^|[^\\])%.*$/gm, "$1")
    .replace(/\\href\{[^}]*\}\{([^}]*)\}/g, "$1")
    .replace(/\\(?:textbf|textit|emph|small|footnotesize|large|Large|LARGE|Huge|huge|scshape|underline|MakeUppercase|resumeItem|resumeSection)\b\s*/g, " ")
    .replace(/\\resumeSubheading\{([^}]*)\}\{([^}]*)\}\{([^}]*)\}\{([^}]*)\}/g, "$1 $2\n$3 $4")
    .replace(/\\resumeProjectHeading\{([^}]*)\}\{([^}]*)\}/g, "$1 $2")
    .replace(/\\(?:begin|end)\{[^}]*\}(\[[^\]]*\])?(\{[^}]*\})?/g, "\n")
    .replace(/\\(?:vspace|hspace)\*?\{[^}]*\}/g, " ")
    .replace(/\\color\{[^}]*\}/g, "")
    .replace(/\\hrule(?:\s+height\s+[\d.]+pt)?/g, "\n")
    .replace(/\\\\(\[[^\]]*\])?/g, "\n")
    .replace(/\\([%&$#_{}])/g, "$1")
    .replace(/\\textbackslash\{\}/g, "\\")
    .replace(/\\[a-zA-Z@]+\*?/g, " ")
    .replace(/[{}]/g, " ")
    .replace(/\$\|\$/g, "|")
    .replace(/[ \t]+/g, " ")
    .replace(/\n\s*\n+/g, "\n")
    .trim();
}

export function analyzeAts(
  resumeText: string,
  data: ResumeData | null,
  jobDescription?: string,
  extractedPdfText?: string
): AtsReport {
  const text = (extractedPdfText && extractedPdfText.length > 80 ? extractedPdfText : resumeText) || "";
  const lower = text.toLowerCase();
  const warnings: string[] = [];

  // Section detection
  const detectedSections: string[] = [];
  const missingSections: string[] = [];
  for (const [section, aliases] of Object.entries(SECTION_ALIASES)) {
    if (aliases.some((alias) => lower.includes(alias))) {
      detectedSections.push(section);
    } else {
      missingSections.push(section);
    }
  }

  // Bullet quality analysis
  const bullets = data
    ? [...data.experience.flatMap((e) => e.bullets), ...data.projects.flatMap((p) => p.bullets)].filter(
        (b) => b.trim()
      )
    : text.split("\n").filter((l) => l.trim().length > 40);

  const quantified = bullets.filter((b) => /\d|%|\$|x\b/i.test(b));
  const quantifiedBulletPct = bullets.length ? Math.round((quantified.length / bullets.length) * 100) : 0;
  const strongVerbBullets = bullets.filter((b) =>
    ACTION_VERBS.some((v) => b.trim().toLowerCase().startsWith(v))
  );

  const words = text.split(/\s+/).filter(Boolean);
  const wordCount = words.length;

  if (wordCount < 180) warnings.push("Resume is quite short (<180 words). Add more measurable impact detail.");
  if (wordCount > 850) warnings.push("Resume exceeds ~850 words; recruiters skim — tighten to fit 1 page.");
  if (quantifiedBulletPct < 50)
    warnings.push(`Only ${quantifiedBulletPct}% of bullets contain metrics. Aim for 60%+ quantified results (%, $, x, time saved).`);
  if (bullets.length > 0 && strongVerbBullets.length / bullets.length < 0.6)
    warnings.push("Start more bullets with strong action verbs (Architected, Led, Optimized, Shipped).");
  if (/\ufb01|\ufb02|\ufffd/.test(text))
    warnings.push("Ligature/garbled glyphs detected in text extraction; enable \\pdfgentounicode=1.");
  if (data && !data.contact.email) warnings.push("Missing email address in contact header.");
  if (data && !data.contact.linkedin) warnings.push("Add a LinkedIn URL — 87% of recruiters verify it.");

  const sectionScore = Math.round((detectedSections.length / Object.keys(SECTION_ALIASES).length) * 100);
  const readabilityScore = Math.max(
    40,
    Math.min(
      100,
      100 -
        (wordCount > 850 ? 15 : 0) -
        (wordCount < 180 ? 20 : 0) -
        (quantifiedBulletPct < 50 ? 15 : 0) -
        (bullets.length && strongVerbBullets.length / bullets.length < 0.6 ? 10 : 0)
    )
  );

  let keywordMatchScore: number | null = null;
  let matchedKeywords: string[] = [];
  let missingKeywords: string[] = [];

  if (jobDescription && jobDescription.trim().length > 40) {
    const jdKeywords = extractKeywords(jobDescription, 30);
    matchedKeywords = jdKeywords.filter((kw) => lower.includes(kw));
    missingKeywords = jdKeywords.filter((kw) => !lower.includes(kw));
    keywordMatchScore = jdKeywords.length
      ? Math.round((matchedKeywords.length / jdKeywords.length) * 100)
      : 0;
  }

  const overallScore =
    keywordMatchScore === null
      ? Math.round(sectionScore * 0.4 + readabilityScore * 0.6)
      : Math.round(sectionScore * 0.2 + readabilityScore * 0.35 + keywordMatchScore * 0.45);

  return {
    overallScore,
    readabilityScore,
    sectionScore,
    keywordMatchScore,
    wordCount,
    bulletCount: bullets.length,
    quantifiedBulletPct,
    detectedSections,
    missingSections,
    warnings,
    matchedKeywords,
    missingKeywords,
  };
}
