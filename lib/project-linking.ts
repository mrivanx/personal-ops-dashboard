// Personal Ops Dashboard - Project Linking Rules
// Automatic project matching based on title, tags, folder, and content

import { mockProjects } from "@/data/mock-dashboard";

// ============================================================================
// Project Keywords Mapping
// ============================================================================

export interface ProjectLinkingRule {
  projectId: string;
  projectName: string;
  keywords: string[];
  folders?: string[];
  tags?: string[];
  confidence: number; // 0-1
}

// Linking rules - order matters (first match wins)
export const projectLinkingRules: ProjectLinkingRule[] = [
  {
    projectId: "proj-001",
    projectName: "Costa Rica COE Trip",
    keywords: [
      "costa rica",
      "coe",
      "visa",
      "digital nomad",
      "san jose",
      "travel",
      "flight",
      "booking",
      "accommodation",
    ],
    folders: ["Travel/Research", "Costa Rica", "Visa"],
    tags: ["costa rica", "visa", "travel"],
    confidence: 0.9,
  },
  {
    projectId: "proj-002",
    projectName: "Coffactor / TerraTact Business",
    keywords: [
      "coffactor",
      "terratact",
      "coffee",
      "startup",
      "investor",
      "pitch",
      "seed",
      "fundraising",
      "business",
      "climate",
      "cto",
      "advisor",
    ],
    folders: ["Business/Research", "Startup", "Fundraising", "TerraTact"],
    tags: ["startup", "climate", "fundraising", "business"],
    confidence: 0.95,
  },
  {
    projectId: "proj-003",
    projectName: "YAU Lecturer Application",
    keywords: [
      "yau",
      "lecturer",
      "academic",
      "university",
      "teaching portfolio",
      "syllabus",
      "faculty",
      "professor",
      "application",
    ],
    folders: ["Academic/Career", "YAU", "Portfolio"],
    tags: ["academic", "teaching", "career", "yau"],
    confidence: 0.9,
  },
  {
    projectId: "proj-004",
    projectName: "Teaching Operations",
    keywords: [
      "teaching",
      "course",
      "student",
      "midterm",
      "grading",
      "lecture",
      "class",
      "syllabus",
      "evaluation",
      "semester",
    ],
    folders: ["Teaching/Resources", "Courses", "Students"],
    tags: ["teaching", "semester", "students"],
    confidence: 0.85,
  },
  {
    projectId: "proj-005",
    projectName: "Personal Admin / Docs",
    keywords: [
      "tax",
      "passport",
      "renewal",
      "health insurance",
      "admin",
      "personal",
      "visa",
      "document",
      "filing",
      "w2",
      "1099",
    ],
    folders: ["Personal/Admin", "Taxes", "Documents"],
    tags: ["admin", "taxes", "renewals", "personal"],
    confidence: 0.8,
  },
];

// ============================================================================
// Linking Functions
// ============================================================================

/**
 * Find project ID by exact name match
 */
export function findProjectByName(name: string): string | undefined {
  const project = mockProjects.find(
    (p) => p.name.toLowerCase() === name.toLowerCase()
  );
  return project?.id;
}

/**
 * Find project by fuzzy name matching
 */
export function findProjectByFuzzyName(name: string): { id: string; confidence: number } | undefined {
  const lowerName = name.toLowerCase();

  for (const rule of projectLinkingRules) {
    if (lowerName.includes(rule.projectName.toLowerCase())) {
      return { id: rule.projectId, confidence: 1.0 };
    }

    // Check if name contains any project keywords
    for (const keyword of rule.keywords) {
      if (lowerName.includes(keyword.toLowerCase())) {
        return { id: rule.projectId, confidence: rule.confidence };
      }
    }
  }

  return undefined;
}

/**
 * Find project by folder path
 */
export function findProjectByFolder(folder: string): { id: string; confidence: number } | undefined {
  for (const rule of projectLinkingRules) {
    if (rule.folders?.includes(folder)) {
      return { id: rule.projectId, confidence: rule.confidence };
    }

    // Check if folder contains project name
    const folderLower = folder.toLowerCase();
    const projectNameLower = rule.projectName.toLowerCase().split(" ")[0]; // First word
    if (folderLower.includes(projectNameLower)) {
      return { id: rule.projectId, confidence: rule.confidence * 0.9 };
    }
  }

  return undefined;
}

/**
 * Find project by tags
 */
export function findProjectByTags(tags: string[]): { id: string; confidence: number } | undefined {
  const tagScores = new Map<string, number>();

  for (const tag of tags) {
    const lowerTag = tag.toLowerCase();

    for (const rule of projectLinkingRules) {
      if (rule.tags?.includes(lowerTag)) {
        const current = tagScores.get(rule.projectId) || 0;
        tagScores.set(rule.projectId, current + rule.confidence);
      }

      // Check keywords too
      for (const keyword of rule.keywords) {
        if (lowerTag.includes(keyword.toLowerCase())) {
          const current = tagScores.get(rule.projectId) || 0;
          tagScores.set(rule.projectId, current + rule.confidence * 0.8);
        }
      }
    }
  }

  // Return highest scoring project
  let bestProject: { id: string; confidence: number } | undefined;
  let bestScore = 0;

  for (const [projectId, score] of tagScores) {
    if (score > bestScore) {
      bestScore = score;
      bestProject = { id: projectId, confidence: Math.min(score, 1) };
    }
  }

  return bestProject;
}

/**
 * Unified project linking - tries multiple sources
 */
export interface LinkingResult {
  projectId?: string;
  confidence: number;
  matchedBy?: "name" | "folder" | "tags" | "content" | "none";
}

export function linkToProject(options: {
  name?: string;
  folder?: string;
  tags?: string[];
  content?: string;
}): LinkingResult {
  const { name, folder, tags, content } = options;

  // Try exact name first
  if (name) {
    const exactMatch = findProjectByName(name);
    if (exactMatch) {
      return { projectId: exactMatch, confidence: 1.0, matchedBy: "name" };
    }

    const fuzzyMatch = findProjectByFuzzyName(name);
    if (fuzzyMatch && fuzzyMatch.confidence >= 0.8) {
      return { projectId: fuzzyMatch.id, confidence: fuzzyMatch.confidence, matchedBy: "name" };
    }
  }

  // Try folder
  if (folder) {
    const folderMatch = findProjectByFolder(folder);
    if (folderMatch && folderMatch.confidence >= 0.7) {
      return { projectId: folderMatch.id, confidence: folderMatch.confidence, matchedBy: "folder" };
    }
  }

  // Try tags
  if (tags && tags.length > 0) {
    const tagMatch = findProjectByTags(tags);
    if (tagMatch && tagMatch.confidence >= 0.6) {
      return { projectId: tagMatch.id, confidence: tagMatch.confidence, matchedBy: "tags" };
    }
  }

  // Try content as fallback
  if (content) {
    const contentMatch = findProjectByFuzzyName(content);
    if (contentMatch && contentMatch.confidence >= 0.9) {
      return { projectId: contentMatch.id, confidence: contentMatch.confidence * 0.7, matchedBy: "content" };
    }
  }

  return { confidence: 0, matchedBy: "none" };
}

// ============================================================================
// Confidence Thresholds
// ============================================================================

export const LINKING_THRESHOLDS = {
  AUTO_LINK: 0.85,    // Automatically link without review
  SUGGEST: 0.60,      // Suggest to user
  IGNORE: 0.30,       // Don't suggest
};

/**
 * Determine if link should be auto-applied
 */
export function shouldAutoLink(result: LinkingResult): boolean {
  return result.confidence >= LINKING_THRESHOLDS.AUTO_LINK;
}

/**
 * Determine if link should be suggested
 */
export function shouldSuggest(result: LinkingResult): boolean {
  return result.confidence >= LINKING_THRESHOLDS.SUGGEST &&
         result.confidence < LINKING_THRESHOLDS.AUTO_LINK;
}
