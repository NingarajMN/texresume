import type { ResumeData } from "./types";

let idCounter = 0;
const uid = (p: string) => `${p}-${Date.now().toString(36)}-${(idCounter++).toString(36)}`;

const SECTION_PATTERNS: Array<[keyof Omit<ResumeData, "contact">, RegExp]> = [
  ["summary", /^(summary|profile|objective|about( me)?|professional summary)\b/i],
  ["experience", /^(experience|work experience|professional experience|employment( history)?|work history)\b/i],
  ["projects", /^(projects|personal projects|selected projects|publications|research)\b/i],
  ["education", /^(education|academic background|academics)\b/i],
  ["skills", /^(skills|technical skills|technologies|core competencies|tools)\b/i],
  ["certifications", /^(certifications?|awards|honors|achievements|honors (&|and) awards)\b/i],
];

const DATE_RANGE =
  /((?:jan|feb|mar|apr|may|jun|jul|aug|sep|sept|oct|nov|dec)[a-z]*\.?\s+\d{4}|\d{1,2}\/\d{4}|\d{4})\s*(?:-|–|—|to)\s*((?:jan|feb|mar|apr|may|jun|jul|aug|sep|sept|oct|nov|dec)[a-z]*\.?\s+\d{4}|\d{1,2}\/\d{4}|\d{4}|present|current|now)/i;

const BULLET = /^\s*(?:[•●▪◦\-*–·]|\d+\.)\s+/;

export function emptyResume(): ResumeData {
  return {
    contact: { fullName: "", headline: "", email: "", phone: "", location: "", website: "", linkedin: "", github: "" },
    summary: "",
    education: [],
    experience: [],
    projects: [],
    skills: [],
    certifications: [],
  };
}

/**
 * Deterministic heuristic resume text → structured JSON parser.
 * Used when no GEMINI_API_KEY is configured (and as a safety net if AI fails).
 */
export function heuristicParseResume(raw: string): ResumeData {
  const data = emptyResume();
  const lines = raw
    .replace(/\r/g, "")
    .split("\n")
    .map((l) => l.replace(/\s+/g, " ").trim())
    .filter(Boolean);

  // --- Contact block ---
  const all = lines.join(" ");
  data.contact.email = all.match(/[\w.+-]+@[\w-]+\.[\w.-]+/)?.[0] ?? "";
  data.contact.phone = all.match(/(\+?\d[\d\s().-]{8,}\d)/)?.[0]?.trim() ?? "";
  data.contact.linkedin = all.match(/(?:https?:\/\/)?(?:www\.)?linkedin\.com\/in\/[\w-]+/i)?.[0] ?? "";
  data.contact.github = all.match(/(?:https?:\/\/)?(?:www\.)?github\.com\/[\w-]+/i)?.[0] ?? "";
  const site = all.match(/\b(?:https?:\/\/)?[\w-]+\.(?:dev|io|me|com|ai|xyz|tech)\b(?!@)/i)?.[0] ?? "";
  if (site && !/linkedin|github|gmail|outlook|yahoo|example/i.test(site)) data.contact.website = site;
  data.contact.fullName = lines.find((l) => !/@|\d{3}|http|linkedin|github/i.test(l) && l.split(" ").length <= 5) ?? "";

  const locMatch = all.match(/\b([A-Z][a-zA-Z .]+,\s*(?:[A-Z]{2}|India|USA|UK|Canada|Germany))\b/);
  if (locMatch) data.contact.location = locMatch[1].trim();

  // --- Sections ---
  let current: keyof Omit<ResumeData, "contact"> | null = null;
  const buckets: Record<string, string[]> = {};
  for (const line of lines) {
    const header = SECTION_PATTERNS.find(([, re]) => re.test(line.replace(/[:|]/g, "").trim()) && line.length < 40);
    if (header) {
      current = header[0];
      buckets[current] = [];
      continue;
    }
    if (current) buckets[current].push(line);
  }

  if (buckets.summary) data.summary = buckets.summary.join(" ").slice(0, 600);

  const parseEntries = (block: string[] = []) => {
    const entries: Array<{ head: string[]; bullets: string[]; dates: string }> = [];
    let cur: { head: string[]; bullets: string[]; dates: string } | null = null;
    for (const line of block) {
      const isBullet = BULLET.test(line);
      const dateM = line.match(DATE_RANGE);
      if (!isBullet && (dateM || !cur || (cur.bullets.length > 0 && line.length < 90))) {
        if (!cur || cur.bullets.length > 0 || (dateM && cur.dates)) {
          cur = { head: [], bullets: [], dates: "" };
          entries.push(cur);
        }
        if (dateM) {
          cur.dates = dateM[0];
          const rest = line.replace(dateM[0], "").replace(/[|,–-]\s*$/, "").trim();
          if (rest) cur.head.push(rest);
        } else cur.head.push(line);
      } else if (cur) {
        if (isBullet) cur.bullets.push(line.replace(BULLET, ""));
        else if (cur.bullets.length) cur.bullets[cur.bullets.length - 1] += ` ${line}`;
        else cur.head.push(line);
      }
    }
    return entries;
  };

  const splitDates = (d: string) => {
    const parts = d.split(/\s*(?:-|–|—|to)\s*/i);
    return { start: parts[0] ?? "", end: parts[1] ?? "" };
  };

  data.experience = parseEntries(buckets.experience).map((e) => {
    const { start, end } = splitDates(e.dates);
    const [first = "", second = ""] = e.head;
    const [role, company] = first.includes(" at ") ? first.split(" at ") : [second || first, second ? first : ""];
    return {
      id: uid("exp"),
      company: (company || "").replace(/[|,]\s*$/, ""),
      role: (role || "").replace(/[|,]\s*$/, ""),
      location: e.head[2] ?? "",
      startDate: start,
      endDate: end,
      bullets: e.bullets.length ? e.bullets : [""],
    };
  });

  data.projects = parseEntries(buckets.projects).map((e) => {
    const [name = "", stack = ""] = (e.head[0] ?? "").split("|").map((s) => s.trim());
    return {
      id: uid("proj"),
      name,
      techStack: stack || e.head[1] || "",
      link: "",
      date: e.dates,
      bullets: e.bullets.length ? e.bullets : [""],
    };
  });

  data.education = parseEntries(buckets.education).map((e) => ({
    id: uid("edu"),
    school: e.head[0] ?? "",
    degree: e.head[1] ?? "",
    location: "",
    graduationDate: splitDates(e.dates).end || e.dates,
    gpa: (e.head.join(" ").match(/GPA:?\s*([\d.]+\s*\/?\s*[\d.]*)/i)?.[1] ?? "").trim(),
    coursework: e.bullets.join(", "),
  }));

  data.skills = (buckets.skills ?? []).map((line) => {
    const [cat, ...rest] = line.replace(BULLET, "").split(":");
    return rest.length
      ? { id: uid("sk"), category: cat.trim(), items: rest.join(":").trim() }
      : { id: uid("sk"), category: "Skills", items: cat.trim() };
  });

  data.certifications = (buckets.certifications ?? []).map((l) => l.replace(BULLET, ""));

  return data;
}

/** Normalize & sanitize untrusted (AI-returned) resume JSON into a safe ResumeData shape. */
export function normalizeResumeData(input: unknown): ResumeData {
  const base = emptyResume();
  if (!input || typeof input !== "object") return base;
  const o = input as Record<string, unknown>;
  const s = (v: unknown, max = 400) => (typeof v === "string" ? v.slice(0, max) : "");
  const arr = (v: unknown) => (Array.isArray(v) ? v : []);
  const c = (o.contact ?? {}) as Record<string, unknown>;

  base.contact = {
    fullName: s(c.fullName, 80),
    headline: s(c.headline, 140),
    email: s(c.email, 120),
    phone: s(c.phone, 40),
    location: s(c.location, 80),
    website: s(c.website, 160),
    linkedin: s(c.linkedin, 160),
    github: s(c.github, 160),
  };
  base.summary = s(o.summary, 900);
  base.experience = arr(o.experience).slice(0, 12).map((e) => {
    const x = e as Record<string, unknown>;
    return {
      id: uid("exp"),
      company: s(x.company, 120),
      role: s(x.role, 140),
      location: s(x.location, 80),
      startDate: s(x.startDate, 30),
      endDate: s(x.endDate, 30),
      bullets: arr(x.bullets).slice(0, 10).map((b) => s(b, 400)).filter(Boolean),
    };
  });
  base.projects = arr(o.projects).slice(0, 10).map((e) => {
    const x = e as Record<string, unknown>;
    return {
      id: uid("proj"),
      name: s(x.name, 140),
      techStack: s(x.techStack, 200),
      link: s(x.link, 200),
      date: s(x.date, 30),
      bullets: arr(x.bullets).slice(0, 8).map((b) => s(b, 400)).filter(Boolean),
    };
  });
  base.education = arr(o.education).slice(0, 6).map((e) => {
    const x = e as Record<string, unknown>;
    return {
      id: uid("edu"),
      school: s(x.school, 140),
      degree: s(x.degree, 200),
      location: s(x.location, 80),
      graduationDate: s(x.graduationDate, 30),
      gpa: s(x.gpa, 30),
      coursework: s(x.coursework, 300),
    };
  });
  base.skills = arr(o.skills).slice(0, 10).map((e) => {
    const x = e as Record<string, unknown>;
    return { id: uid("sk"), category: s(x.category, 60), items: s(x.items, 400) };
  });
  base.certifications = arr(o.certifications).slice(0, 10).map((v) => s(v, 200)).filter(Boolean);
  return base;
}
