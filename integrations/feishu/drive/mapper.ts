// Personal Ops Dashboard - Feishu Drive Document Mapping Layer
// Maps Feishu Drive files/documents to dashboard entities

import type { RawFileRecord, RawActionItem, RawBlocker } from "../../types";
import { linkToProject, shouldAutoLink } from "@/lib/project-linking";

// ============================================================================
// Feishu Drive API Types
// ============================================================================

export interface FeishuFile {
  token: string; // File unique ID
  name: string;
  type: "file" | "folder" | "shortcut";
  mime_type?: string;
  doc_type?: "doc" | "sheet" | "slide" | "mindnote" | "bitable";
  size?: number;
  owner_id?: string;
  owner_name?: string;
  create_time: string;
  modify_time: string;
  url?: string;
  parent_token?: string;
  parent_path?: string;
  // Extended fields
  revision?: number; // Version number for change tracking
  is_starred?: boolean;
  is_deleted?: boolean;
}

export interface FeishuDriveEvent {
  event_type: "file.created" | "file.updated" | "file.moved" | "file.shared" | "file.deleted";
  file: FeishuFile;
  timestamp: string;
  actor?: {
    id: string;
    name: string;
  };
  // For moved events
  old_parent_token?: string;
  new_parent_token?: string;
  // For updated events
  changes?: {
    field: string;
    old_value?: unknown;
    new_value?: unknown;
  }[];
}

// Enriched file with derived fields
export interface EnrichedFeishuFile extends FeishuFile {
  inferredCategory: string;
  suggestedAction?: string;
  projectLink: {
    projectId?: string;
    confidence: number;
    matchedBy?: "name" | "folder" | "tags" | "content" | "none";
  };
  isActionable: boolean;
  isBriefingWorthy: boolean;
  updateFrequency?: "high" | "normal" | "low"; // Derived from revision count
}

// ============================================================================
// Ingestion Result
// ============================================================================

export interface FeishuFileIngestResult {
  file: FeishuFile;
  eventType?: FeishuDriveEvent["event_type"];
  fileRecord: RawFileRecord;
  actionItem?: RawActionItem;
  blocker?: RawBlocker;
  projectId?: string;
  confidence: number;
  autoApplied: boolean;
  destinations: ("briefing" | "project-drawer" | "next-best-actions" | "needs-review" | "archive")[];
}

// ============================================================================
// Category Inference
// ============================================================================

const categoryKeywords: Record<string, string[]> = {
  business: ["business", "pitch", "deck", "investor", "term", "sheet", "fundraising", "coffactor", "terratact", "startup", "financial", "revenue", "plan"],
  travel: ["costa rica", "travel", "visa", "flight", "booking", "accommodation", "itinerary", "budget", "trip"],
  academic: ["academic", "yau", "lecturer", "application", "portfolio", "cv", "resume", "recommendation", "letter"],
  teaching: ["teaching", "syllabus", "course", "student", "grading", "lecture", "curriculum", "midterm", "final"],
  ops: ["contract", "agreement", "legal", "document", "filing", "tax", "admin"],
  personal: ["personal", "health", "insurance", "passport", "visa"],
};

function inferCategory(file: FeishuFile): string {
  const text = `${file.name} ${file.parent_path || ""}`.toLowerCase();

  for (const [category, keywords] of Object.entries(categoryKeywords)) {
    if (keywords.some(kw => text.includes(kw))) {
      return category;
    }
  }

  // Default by doc_type
  if (file.doc_type === "sheet") return "business";
  if (file.doc_type === "slide") return "teaching";

  return "other";
}

// ============================================================================
// Action Generation from File
// ============================================================================

function generateSuggestedAction(file: FeishuFile, category: string): string | undefined {
  // High-value document types that need action
  const actionablePatterns: Record<string, string> = {
    "pitch deck": "🎯 Review pitch deck before investor meetings",
    "term sheet": "⚠️ Review term sheet terms and negotiate",
    "application": "📋 Complete application submission",
    "syllabus": "📚 Finalize course syllabus for approval",
    "contract": "📝 Review contract terms before signing",
    "budget": "💰 Review budget planning",
    "portfolio": "🎓 Update teaching portfolio",
  };

  const text = file.name.toLowerCase();

  for (const [pattern, action] of Object.entries(actionablePatterns)) {
    if (text.includes(pattern)) return action;
  }

  // Recently updated important docs
  const daysSinceUpdate = (Date.now() - new Date(file.modify_time).getTime()) / (1000 * 60 * 60 * 24);
  if (daysSinceUpdate < 3 && file.revision && file.revision > 3) {
    return `🔄 Document updated ${file.revision} times recently - review changes`;
  }

  return undefined;
}

// ============================================================================
// Type Mapping
// ============================================================================

function mapFeishuTypeToFileType(file: FeishuFile): RawFileRecord["type"] {
  const mimeType = file.mime_type?.toLowerCase() || "";
  const docType = file.doc_type;

  if (mimeType.includes("pdf") || mimeType.includes("doc")) return "doc";
  if (mimeType.includes("sheet") || docType === "sheet" || docType === "bitable") return "sheet";
  if (mimeType.includes("slide") || docType === "slide") return "slide";
  if (mimeType.includes("image")) return "image";

  if (docType === "doc") return "doc";
  if (docType === "mindnote") return "doc";

  return "other";
}

// ============================================================================
// Decision Functions
// ============================================================================

function isBriefingWorthy(file: FeishuFile, category: string): boolean {
  // Important document categories for daily briefing
  if (["pitch deck", "term sheet", "application", "contract"].some(k => file.name.toLowerCase().includes(k))) {
    return true;
  }

  // Recently updated (within 48h)
  const hoursSinceUpdate = (Date.now() - new Date(file.modify_time).getTime()) / (1000 * 60 * 60);
  if (hoursSinceUpdate < 48) return true;

  // High revision count indicates active work
  if (file.revision && file.revision > 5) return true;

  return false;
}

function shouldCreateAction(file: FeishuFile, category: string): boolean {
  const text = file.name.toLowerCase();

  // Action-triggering patterns
  const actionPatterns = [
    /draft/i,
    /todo/i,
    /action/i,
    /pending/i,
    /in.?progress/i,
    /v\d+$/i, // Version indicators
  ];

  if (actionPatterns.some(p => p.test(text))) return true;

  // Critical business documents
  if (category === "business" && text.includes("pitch")) return true;
  if (category === "academic" && text.includes("application")) return true;

  return false;
}

function shouldCreateBlocker(file: FeishuFile): boolean {
  const text = file.name.toLowerCase();

  // Documents that block other work
  if (text.includes("blocking") || text.includes("blocked")) return true;
  if (text.includes("needs review") && text.includes("urgent")) return true;

  return false;
}

// ============================================================================
// Entity Builders
// ============================================================================

function buildFileRecord(file: FeishuFile, projectId?: string): RawFileRecord {
  const inferredCategory = inferCategory(file);
  const suggestedAction = generateSuggestedAction(file, inferredCategory);

  return {
    externalId: file.token,
    source: "feishu-drive",
    name: file.name,
    type: mapFeishuTypeToFileType(file),
    url: file.url,
    folder: file.parent_path || file.parent_token,
    projectName: projectId ? undefined : file.parent_path?.split("/")[0], // Keep folder hint if no project
    summary: suggestedAction || `${inferredCategory} document`,
    uploadedAt: file.create_time,
    // Extended fields
    inferredCategory,
    suggestedAction,
  } as RawFileRecord & { inferredCategory?: string; suggestedAction?: string };
}

function buildActionItem(file: FeishuFile, category: string, projectId?: string): RawActionItem | undefined {
  const suggestedAction = generateSuggestedAction(file, category);
  if (!suggestedAction) return undefined;

  // Priority based on category and update recency
  let priority: 1 | 2 | 3 = 2;
  const daysSinceUpdate = (Date.now() - new Date(file.modify_time).getTime()) / (1000 * 60 * 60 * 24);
  if (daysSinceUpdate < 1) priority = 1;
  else if (["business", "academic"].includes(category) && file.name.toLowerCase().includes("urgent")) {
    priority = 1;
  }

  return {
    externalId: `${file.token}-action`,
    source: "feishu-drive",
    title: suggestedAction.replace(/^[🎯⚠️📋📚📝💰🔄]\s*/, ""), // Remove emoji
    description: `From document: ${file.name}`,
    status: "todo",
    priority,
    dueAt: priority === 1
      ? new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString()
      : new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString(),
    projectName: projectId ? undefined : file.parent_path?.split("/")[0],
    tags: [category, file.doc_type || "document"],
    createdAt: file.modify_time,
    updatedAt: file.modify_time,
  };
}

function buildBlocker(file: FeishuFile, projectId?: string): RawBlocker | undefined {
  if (!shouldCreateBlocker(file)) return undefined;

  return {
    externalId: `${file.token}-blocker`,
    source: "feishu-drive",
    title: `Document blocking: ${file.name}`,
    description: "This document is marked as blocking other work",
    severity: "medium",
    projectName: projectId ? undefined : file.parent_path?.split("/")[0],
    suggestedNextAction: "Review and resolve blocking status",
    createdAt: file.modify_time,
  };
}

// ============================================================================
// Main Mapping Function
// ============================================================================

export function mapFeishuFile(file: FeishuFile, eventType?: FeishuDriveEvent["event_type"]): FeishuFileIngestResult {
  // Step 1: Infer category
  const category = inferCategory(file);

  // Step 2: Link to project
  const projectLink = linkToProject({
    name: file.name,
    folder: file.parent_path || file.parent_token,
    tags: [category],
  });

  const projectId = shouldAutoLink(projectLink) ? projectLink.projectId : undefined;

  // Step 3: Build file record
  const fileRecord = buildFileRecord(file, projectId);

  // Step 4: Determine destinations and generate entities
  const destinations: FeishuFileIngestResult["destinations"] = [];
  let actionItem: RawActionItem | undefined;
  let blocker: RawBlocker | undefined;

  // Briefing panel for recent/important updates
  if (isBriefingWorthy(file, category)) {
    destinations.push("briefing");
  }

  // Project drawer for linked documents
  if (projectId) {
    destinations.push("project-drawer");
  }

  // Next best actions for actionable documents
  if (shouldCreateAction(file, category)) {
    actionItem = buildActionItem(file, category, projectId);
    if (actionItem) {
      destinations.push("next-best-actions");
    }
  }

  // Blockers
  if (shouldCreateBlocker(file)) {
    blocker = buildBlocker(file, projectId);
    if (blocker) {
      destinations.push("needs-review");
    }
  }

  // Archive if no other destinations
  if (destinations.length === 0) {
    destinations.push("archive");
  }

  return {
    file,
    eventType,
    fileRecord,
    actionItem,
    blocker,
    projectId,
    confidence: projectLink.confidence,
    autoApplied: shouldAutoLink(projectLink),
    destinations,
  };
}

// ============================================================================
// Event Processing
// ============================================================================

export function processFeishuDriveEvent(event: FeishuDriveEvent): FeishuFileIngestResult {
  const result = mapFeishuFile(event.file, event.event_type);

  // Event-specific handling
  switch (event.event_type) {
    case "file.created":
      // New files get higher priority
      if (result.actionItem) {
        result.actionItem.priority = 1;
      }
      break;
    case "file.updated":
      // Updated files that were already actionable stay actionable
      break;
    case "file.moved":
      // Moved files may change project linking
      break;
    case "file.deleted":
      // Deleted files - mark for cleanup
      result.destinations = ["archive"];
      break;
  }

  return result;
}

// ============================================================================
// Batch Processing
// ============================================================================

export interface FeishuBatchResult {
  files: FeishuFile[];
  events?: FeishuDriveEvent[];
  results: FeishuFileIngestResult[];
  fileRecords: RawFileRecord[];
  actionItems: RawActionItem[];
  blockers: RawBlocker[];
  summary: {
    total: number;
    created: number;
    updated: number;
    deleted: number;
    withProjectLink: number;
    autoApplied: number;
    needsReview: number;
    toBriefing: number;
    toNextBestActions: number;
    byCategory: Record<string, number>;
  };
}

export function processFeishuBatch(
  files: FeishuFile[],
  events?: FeishuDriveEvent[]
): FeishuBatchResult {
  const results: FeishuFileIngestResult[] = [];
  const fileRecords: RawFileRecord[] = [];
  const actionItems: RawActionItem[] = [];
  const blockers: RawBlocker[] = [];

  let withProjectLink = 0;
  let autoApplied = 0;
  let toBriefing = 0;
  let toNextBestActions = 0;
  const byCategory: Record<string, number> = {};

  // Process files
  for (const file of files) {
    const result = mapFeishuFile(file);
    results.push(result);
    fileRecords.push(result.fileRecord);

    if (result.projectId) withProjectLink++;
    if (result.autoApplied) autoApplied++;
    if (result.destinations.includes("briefing")) toBriefing++;
    if (result.destinations.includes("next-best-actions")) toNextBestActions++;

    const category = inferCategory(file);
    byCategory[category] = (byCategory[category] || 0) + 1;

    if (result.actionItem) actionItems.push(result.actionItem);
    if (result.blocker) blockers.push(result.blocker);
  }

  // Process events if provided
  let created = 0;
  let updated = 0;
  let deleted = 0;
  if (events) {
    for (const event of events) {
      switch (event.event_type) {
        case "file.created": created++; break;
        case "file.updated": updated++; break;
        case "file.deleted": deleted++; break;
      }
    }
  }

  return {
    files,
    events,
    results,
    fileRecords,
    actionItems,
    blockers,
    summary: {
      total: files.length,
      created,
      updated,
      deleted,
      withProjectLink,
      autoApplied,
      needsReview: results.filter(r => r.destinations.includes("needs-review")).length,
      toBriefing,
      toNextBestActions,
      byCategory,
    },
  };
}

// ============================================================================
// Enrichment Function
// ============================================================================

export function enrichFeishuFile(file: FeishuFile): EnrichedFeishuFile {
  const category = inferCategory(file);
  const projectLink = linkToProject({
    name: file.name,
    folder: file.parent_path || file.parent_token,
    tags: [category],
  });

  // Calculate update frequency
  let updateFrequency: "high" | "normal" | "low" = "normal";
  if (file.revision) {
    if (file.revision > 10) updateFrequency = "high";
    else if (file.revision < 3) updateFrequency = "low";
  }

  return {
    ...file,
    inferredCategory: category,
    suggestedAction: generateSuggestedAction(file, category),
    projectLink,
    isActionable: shouldCreateAction(file, category),
    isBriefingWorthy: isBriefingWorthy(file, category),
    updateFrequency,
  };
}

// ============================================================================
// Filter Utilities
// ============================================================================

export function filterFeishuFiles(
  files: FeishuFile[],
  filter: {
    recentlyUpdated?: boolean;
    unlinked?: boolean;
    categories?: string[];
    docTypes?: FeishuFile["doc_type"][];
    since?: string;
  }
): FeishuFile[] {
  return files.filter(file => {
    if (filter.recentlyUpdated) {
      const hours = (Date.now() - new Date(file.modify_time).getTime()) / (1000 * 60 * 60);
      if (hours > 48) return false;
    }

    if (filter.unlinked) {
      const result = linkToProject({
        name: file.name,
        folder: file.parent_path || file.parent_token,
      });
      if (result.projectId) return false;
    }

    if (filter.categories?.length) {
      const category = inferCategory(file);
      if (!filter.categories.includes(category)) return false;
    }

    if (filter.docTypes?.length) {
      if (!file.doc_type || !filter.docTypes.includes(file.doc_type)) return false;
    }

    if (filter.since) {
      if (new Date(file.modify_time) < new Date(filter.since)) return false;
    }

    return true;
  });
}

// ============================================================================
// Export Types
// ============================================================================

export type { RawFileRecord, RawActionItem, RawBlocker } from "../../types";
