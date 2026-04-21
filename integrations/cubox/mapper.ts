// Personal Ops Dashboard - Cubox Mapping Layer
// Dedicated mapping rules for Cubox bookmarks/highlight to FileRecord entities

import type { CuboxItem } from "./types";
import {
  RawFileRecord,
  RawNote,
} from "../types";
import { linkToProject } from "@/lib/project-linking";

// ============================================================================
// Cubox Bookmark → FileRecord Mapping
// ============================================================================

export interface CuboxToFileRecordOptions {
  includeHighlights?: boolean;
  generateSuggestedAction?: boolean;
}

/**
 * Map a Cubox bookmark to FileRecord
 *
 * Mapping Rules:
 * - Cubox title → FileRecord.name
 * - Cubox tags + folder → project linking hints
 * - Cubox articleName/source → inferredCategory
 * - Cubox highlights → suggestedAction or note excerpt
 * - Cubox createdAt → uploadedAt
 */
export function mapCuboxBookmarkToFileRecord(
  item: CuboxItem,
  options: CuboxToFileRecordOptions = {}
): RawFileRecord {
  // Try to link to project
  const projectLink = linkToProject({
    name: item.title,
    folder: item.folder,
    tags: item.tags,
  });

  // Infer category from metadata
  const inferredCategory = inferCategoryFromCuboxItem(item);

  // Generate suggested action from highlights
  const suggestedAction = options.generateSuggestedAction !== false
    ? generateSuggestedActionFromHighlights(item)
    : undefined;

  // Build summary from description + highlights preview
  const summary = buildSummaryFromItem(item, options.includeHighlights);

  return {
    externalId: item.id,
    source: "cubox",
    name: item.title,
    type: mapCuboxTypeToFileType(item.type),
    url: item.url,
    folder: item.folder,
    tags: item.tags,
    projectName: projectLink.projectId ? undefined : item.folder || undefined, // Keep folder if not linked
    summary,
    uploadedAt: item.createdAt,
    // Additional metadata attached via custom fields (in a real app)
    // inferredCategory and suggestedAction are derived
  } as RawFileRecord & {
    inferredCategory?: string;
    suggestedAction?: string;
    projectLink?: typeof projectLink;
  };
}

/**
 * Map Cubox item to enhanced FileRecord with derived fields
 */
export function mapCuboxToEnrichedFileRecord(item: CuboxItem): {
  fileRecord: RawFileRecord;
  derived: {
    inferredCategory: string | undefined;
    suggestedAction: string | undefined;
    projectLink: ReturnType<typeof linkToProject>;
    readingStatus: "unread" | "reading" | "completed";
  };
} {
  const fileRecord = mapCuboxBookmarkToFileRecord(item);
  const projectLink = linkToProject({
    name: item.title,
    folder: item.folder,
    tags: item.tags,
  });

  const inferredCategory = inferCategoryFromCuboxItem(item);
  const suggestedAction = generateSuggestedActionFromHighlights(item);
  const readingStatus = inferReadingStatus(item);

  return {
    fileRecord,
    derived: {
      inferredCategory,
      suggestedAction,
      projectLink,
      readingStatus,
    },
  };
}

// ============================================================================
// Cubox Note/Highlight → RawNote Mapping
// ============================================================================

/**
 * Map Cubox item (especially notes or items with highlights) to RawNote
 */
export function mapCuboxToNote(
  item: CuboxItem,
  options: { includeHighlights?: boolean } = {}
): RawNote {
  const projectLink = linkToProject({
    name: item.title,
    folder: item.folder,
    tags: item.tags,
  });

  // Build content
  let content = item.content || "";

  // Add highlights as structured content
  if (options.includeHighlights !== false && item.highlights?.length) {
    content += "\n\n--- Highlights ---\n";
    item.highlights.forEach((h) => {
      content += `\n[${h.color || "yellow"}] ${h.text}`;
      if (h.note) {
        content += `\n  💭 ${h.note}`;
      }
    });
  }

  return {
    externalId: item.id,
    source: "cubox",
    title: item.title,
    content: content || item.description || "",
    tags: item.tags,
    projectName: projectLink.projectId ? undefined : item.folder || undefined,
    url: item.url,
    createdAt: item.createdAt,
  };
}

// ============================================================================
// Type Mapping
// ============================================================================

function mapCuboxTypeToFileType(cuboxType: string): "pdf" | "image" | "doc" | "sheet" | "slide" | "other" {
  switch (cuboxType) {
    case "image":
      return "image";
    case "article":
    case "link":
      return "doc";
    case "note":
      return "doc";
    default:
      return "other";
  }
}

// ============================================================================
// Category Inference
// ============================================================================

function inferCategoryFromCuboxItem(item: CuboxItem): string | undefined {
  // Check folder first
  if (item.folder) {
    const folderLower = item.folder.toLowerCase();
    if (folderLower.includes("research")) return "Research Material";
    if (folderLower.includes("article")) return "Article";
    if (folderLower.includes("doc")) return "Document";
    if (folderLower.includes("ref")) return "Reference";
  }

  // Check tags
  if (item.tags) {
    const tagString = item.tags.join(" ").toLowerCase();
    if (tagString.includes("research")) return "Research Material";
    if (tagString.includes("article")) return "Article";
    if (tagString.includes("reading")) return "Reading";
    if (tagString.includes("ref")) return "Reference";
  }

  // Check article metadata
  if (item.articleWordCount && item.articleWordCount > 1000) {
    return "Article";
  }

  // Default based on type
  if (item.type === "article") return "Article";
  if (item.type === "note") return "Note";

  return "Reference";
}

// ============================================================================
// Summary Building
// ============================================================================

function buildSummaryFromItem(
  item: CuboxItem,
  includeHighlights?: boolean
): string | undefined {
  const parts: string[] = [];

  if (item.description) {
    parts.push(item.description);
  }

  if (includeHighlights && item.highlights?.length) {
    const highlightPreview = item.highlights
      .slice(0, 2)
      .map((h) => h.text.slice(0, 50) + (h.text.length > 50 ? "..." : ""))
      .join("; ");
    parts.push(`Highlights: ${highlightPreview}`);
  }

  if (item.articleWordCount) {
    parts.push(`${item.articleWordCount} words`);
  }

  return parts.length > 0 ? parts.join(" | ") : undefined;
}

// ============================================================================
// Action Generation from Highlights
// ============================================================================

function generateSuggestedActionFromHighlights(item: CuboxItem): string | undefined {
  if (!item.highlights?.length) return undefined;

  // Check for urgent/high-priority highlights
  const urgentHighlights = item.highlights.filter((h) => {
    const isRed = h.color === "red";
    const hasUrgentNote = h.note?.toLowerCase().match(/(urgent|asap|todo|action)/);
    return isRed || hasUrgentNote;
  });

  if (urgentHighlights.length > 0) {
    const actions = urgentHighlights
      .map((h) => h.note || h.text.slice(0, 30))
      .join("; ");
    return `⚠️ Action needed: ${actions}`;
  }

  // Check for items with many highlights (important reading)
  if (item.highlights.length >= 3) {
    return `📝 ${item.highlights.length} highlights - review key takeaways`;
  }

  // Default
  return `📖 Review ${item.highlights.length} highlight${item.highlights.length > 1 ? "s" : ""}`;
}

// ============================================================================
// Reading Status Inference
// ============================================================================

function inferReadingStatus(item: CuboxItem): "unread" | "reading" | "completed" {
  // If has highlights, likely being read or completed
  const highlightCount = item.highlights?.length || 0;
  if (highlightCount > 0) {
    // Many highlights = completed
    if (highlightCount >= 5) return "completed";
    return "reading";
  }

  // If has content fetched (full article), likely at least started
  if (item.content && item.content.length > 500) {
    return "reading";
  }

  // Default
  return "unread";
}

// ============================================================================
// Export Utilities
// ============================================================================

export function extractCuboxTags(item: CuboxItem): string[] {
  return item.tags || [];
}

export function extractCuboxHighlightsCount(item: CuboxItem): number {
  return item.highlights?.length || 0;
}

export function hasUrgentHighlights(item: CuboxItem): boolean {
  return item.highlights?.some((h) =>
    h.color === "red" || h.note?.toLowerCase().includes("urgent")
  ) || false;
}
