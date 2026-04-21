// Personal Ops Dashboard - File Routing Rules
// Rule-based file classification (Phase 3, AI-ready)

import { FileRecord, FileType } from "@/types/dashboard";

// Keyword-based project detection
const PROJECT_KEYWORDS: Record<string, string[]> = {
  "proj-001": ["costa rica", "coe", "visa", "digital nomad", "san jose"],
  "proj-002": ["coffactor", "terratact", "coffee", "startup", "investor", "pitch", "seed"],
  "proj-003": ["yau", "lecturer", "academic", "university", "teaching portfolio", "syllabus"],
  "proj-004": ["teaching", "course", "student", "midterm", "grading", "lecture", "class"],
  "proj-005": ["tax", "passport", "insurance", "renewal", "admin", "personal"],
};

// File type keywords
const FILE_TYPE_KEYWORDS: Record<FileType, string[]> = {
  pdf: [".pdf", "document", "statement", "form", "application"],
  image: [".jpg", ".jpeg", ".png", ".heic", "photo", "image", "scan", "passport photo"],
  doc: [".doc", ".docx", ".pages", "document", "letter", "portfolio"],
  sheet: [".xlsx", ".csv", ".numbers", "spreadsheet", "grades", "budget", "data"],
  slide: [".pptx", ".key", "presentation", "deck", "slide", "pitch"],
  other: [],
};

// Category inference rules
const CATEGORY_RULES = [
  { keywords: ["bank", "statement", "financial", "invoice", "receipt"], category: "Financial Document" },
  { keywords: ["pitch", "deck", "investor", "fundraising"], category: "Investment Material" },
  { keywords: ["portfolio", "syllabus", "curriculum", "teaching"], category: "Academic Portfolio" },
  { keywords: ["grade", "score", "assessment", "evaluation"], category: "Grade Sheet" },
  { keywords: ["tax", "w2", "1099", "filing"], category: "Tax Document" },
  { keywords: ["passport", "id", "visa", "photo"], category: "ID Document" },
  { keywords: ["contract", "agreement", "legal"], category: "Legal Document" },
  { keywords: ["travel", "flight", "booking", "itinerary"], category: "Travel Document" },
  { keywords: ["health", "insurance", "medical"], category: "Medical Document" },
];

// Suggested action rules
const ACTION_RULES = [
  {
    keywords: ["bank", "statement"],
    action: "Verify and file with tax documents",
    priority: "medium"
  },
  {
    keywords: ["pitch", "deck"],
    action: "Send to interested investors",
    priority: "high"
  },
  {
    keywords: ["portfolio", "application"],
    action: "Review and submit before deadline",
    priority: "high"
  },
  {
    keywords: ["grade", "grading"],
    action: "Upload to grading system",
    priority: "medium"
  },
  {
    keywords: ["tax", "w2", "1099"],
    action: "Organize for tax filing",
    priority: "critical"
  },
  {
    keywords: ["passport", "visa"],
    action: "Verify meets requirements",
    priority: "high"
  },
  {
    keywords: ["contract"],
    action: "Review and sign",
    priority: "high"
  },
  {
    keywords: ["receipt", "invoice"],
    action: "Log expense and file",
    priority: "low"
  },
];

/**
 * Detect project from filename
 */
export function detectProjectFromFilename(filename: string): string | undefined {
  const lower = filename.toLowerCase();

  for (const [projectId, keywords] of Object.entries(PROJECT_KEYWORDS)) {
    if (keywords.some(kw => lower.includes(kw))) {
      return projectId;
    }
  }

  return undefined;
}

/**
 * Detect file type from filename
 */
export function detectFileType(filename: string): FileType {
  const lower = filename.toLowerCase();

  for (const [type, keywords] of Object.entries(FILE_TYPE_KEYWORDS)) {
    if (type === "other") continue;
    if (keywords.some(kw => lower.includes(kw))) {
      return type as FileType;
    }
  }

  // Extension fallback
  if (lower.endsWith(".pdf")) return "pdf";
  if (lower.match(/\.(jpg|jpeg|png|gif|webp|heic)$/)) return "image";
  if (lower.match(/\.(doc|docx|pages|txt|md)$/)) return "doc";
  if (lower.match(/\.(xlsx|xls|csv|numbers)$/)) return "sheet";
  if (lower.match(/\.(pptx|ppt|key)$/)) return "slide";

  return "other";
}

/**
 * Infer category from filename
 */
export function inferCategory(filename: string): string {
  const lower = filename.toLowerCase();

  for (const rule of CATEGORY_RULES) {
    if (rule.keywords.some(kw => lower.includes(kw))) {
      return rule.category;
    }
  }

  return "General Document";
}

/**
 * Generate suggested action from filename
 */
export function generateSuggestedAction(filename: string): { action: string; priority: string } {
  const lower = filename.toLowerCase();

  for (const rule of ACTION_RULES) {
    if (rule.keywords.some(kw => lower.includes(kw))) {
      return { action: rule.action, priority: rule.priority };
    }
  }

  return { action: "Review and categorize", priority: "low" };
}

/**
 * Full file analysis - returns suggested fields
 */
export function analyzeFile(filename: string): Partial<FileRecord> {
  const type = detectFileType(filename);
  const inferredCategory = inferCategory(filename);
  const { action: suggestedAction } = generateSuggestedAction(filename);
  const linkedProjectId = detectProjectFromFilename(filename);

  return {
    name: filename,
    type,
    inferredCategory,
    suggestedAction,
    linkedProjectId,
    uploadedAt: new Date().toISOString(),
  };
}

/**
 * Validate file name
 */
export function validateFileName(name: string): { valid: boolean; error?: string } {
  if (!name || name.trim().length === 0) {
    return { valid: false, error: "File name is required" };
  }

  if (name.length > 255) {
    return { valid: false, error: "File name too long" };
  }

  // Check for invalid characters
  const invalidChars = /[<>:"/\\|?*]/;
  if (invalidChars.test(name)) {
    return { valid: false, error: "File name contains invalid characters" };
  }

  return { valid: true };
}
