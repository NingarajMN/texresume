export interface ContactInfo {
  fullName: string;
  headline: string;
  email: string;
  phone: string;
  location: string;
  website: string;
  linkedin: string;
  github: string;
}

export interface ExperienceItem {
  id: string;
  company: string;
  role: string;
  location: string;
  startDate: string;
  endDate: string;
  bullets: string[];
}

export interface ProjectItem {
  id: string;
  name: string;
  techStack: string;
  link: string;
  date: string;
  bullets: string[];
}

export interface EducationItem {
  id: string;
  school: string;
  degree: string;
  location: string;
  graduationDate: string;
  gpa: string;
  coursework: string;
}

export interface SkillGroup {
  id: string;
  category: string;
  items: string;
}

export interface ResumeData {
  contact: ContactInfo;
  summary: string;
  education: EducationItem[];
  experience: ExperienceItem[];
  projects: ProjectItem[];
  skills: SkillGroup[];
  certifications: string[];
}

export interface LayoutSettings {
  fontSizePt: 9.5 | 10 | 10.5 | 11;
  marginIn: 0.38 | 0.45 | 0.55 | 0.65;
  lineSpacing: 0.92 | 1.0 | 1.08 | 1.15;
  accentHex: string;
  sectionOrder: Array<"summary" | "education" | "experience" | "projects" | "skills" | "certifications">;
}

export type TemplateCategory = "software" | "finance" | "academic" | "product" | "compact";

export interface TemplateDefinition {
  id: string;
  name: string;
  tagline: string;
  category: TemplateCategory;
  atsScore: number;
  columns: 1 | 2;
  engine: "pdflatex" | "xelatex";
  defaultAccent: string;
  fontFamily: "serif" | "sans";
  badge: string;
  description: string;
  recommendedFor: string[];
}

export interface LatexDiagnostic {
  line: number | null;
  severity: "error" | "warning";
  title: string;
  detail: string;
  suggestion: string;
  raw: string;
}

export interface SyncTexRecord {
  page: number;
  line: number;
  x: number;
  y: number;
  width: number;
  height: number;
  textSnippet?: string;
}

export type ActiveCompilerEngine =
  | "server-pdflatex"
  | "server-xelatex"
  | "instant-preview";

export interface CompileResult {
  success: boolean;
  engine: ActiveCompilerEngine;
  compileMs: number;
  cached?: boolean;
  pdfBytes: Uint8Array | null;
  pageCount: number;
  errors: LatexDiagnostic[];
  warnings: LatexDiagnostic[];
  synctex: SyncTexRecord[];
  atsText: string;
  atsWarnings: string[];
  rawLog: string;
}

export interface TailorDiff {
  id: string;
  section: string;
  original: string;
  suggested: string;
  reason: string;
  addedKeywords: string[];
  status: "pending" | "accepted" | "rejected";
}

export interface AtsReport {
  overallScore: number;
  readabilityScore: number;
  sectionScore: number;
  keywordMatchScore: number | null;
  wordCount: number;
  bulletCount: number;
  quantifiedBulletPct: number;
  detectedSections: string[];
  missingSections: string[];
  warnings: string[];
  matchedKeywords: string[];
  missingKeywords: string[];
}

export interface SavedResumeProject {
  id: string;
  title: string;
  templateId: string;
  mode: "form" | "code";
  data: ResumeData;
  layout: LayoutSettings;
  texSource: string;
  updatedAt: string;
  parentId?: string;
  targetRole?: string;
}

export interface ResumeSnapshot {
  id: string;
  label: string;
  timestamp: string;
  texSource: string;
  data: ResumeData;
  templateId: string;
}
