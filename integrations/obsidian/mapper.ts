// Obsidian Mapping Layer
// Maps Obsidian notes/tasks to dashboard entities

import type {
  ObsidianNote,
  ObsidianTask,
  ParsedObsidianNote,
  EnrichedObsidianNote,
  ObsidianIngestResult,
  ObsidianDestination,
} from "./types";
import type { RawFileRecord, RawActionItem, RawBlocker } from "../types";
import { linkToProject, shouldAutoLink } from "@/lib/project-linking";
import { parseNote, extractBriefingContent } from "./parser";

// ============================================================================
// Re-export types
// ============================================================================

export type { RawFileRecord, RawActionItem } from "../types";

// ============================================================================
// Project Linking
// ============================================================================

function linkNoteToProject(parsed: ParsedObsidianNote): {
  projectId?: string;
  confidence: number;
  matchedBy?: "frontmatter" | "path" | "tags" | "title" | "none";
} {
  // Priority 1: Frontmatter project field
  if (parsed.frontmatter.project) {
    const projectMap: Record<string, string> = {
      terratact: "proj-002",
      coffactor: "proj-002",
      costarica: "proj-001",
      yau: "proj-003",
      teaching: "proj-004",
      personal: "proj-005",
    };

    const projectKey = parsed.frontmatter.project.toLowerCase().replace(/\s/g, "");
    if (projectMap[projectKey]) {
      return {
        projectId: projectMap[projectKey],
        confidence: 0.95,
        matchedBy: "frontmatter",
      };
    }
  }

  // Priority 2: Path-based linking
  const path = parsed.note.path.toLowerCase();
  if (path.includes("projects/terratct") || path.includes("projects/business")) {
    return { projectId: "proj-002", confidence: 0.9, matchedBy: "path" };
  }
  if (path.includes("projects/costa")) {
    return { projectId: "proj-001", confidence: 0.9, matchedBy: "path" };
  }
  if (path.includes("academic/yau")) {
    return { projectId: "proj-003", confidence: 0.9, matchedBy: "path" };
  }
  if (path.includes("teaching/")) {
    return { projectId: "proj-004", confidence: 0.85, matchedBy: "path" };
  }

  // Priority 3: Content-based linking
  const result = linkToProject({
    name: parsed.note.name,
    folder: parsed.note.path.split("/")[0],
    tags: parsed.tags,
    content: parsed.note.content,
  });

  if (result.projectId) {
    return {
      projectId: result.projectId,
      confidence: result.confidence,
      matchedBy: "tags",
    };
  }

  return { confidence: 0, matchedBy: "none" };
}

// ============================================================================
// Category-Based Routing
// ============================================================================

function determineDestinations(parsed: ParsedObsidianNote): ObsidianDestination[] {
  const destinations: ObsidianDestination[] = [];

  // Daily notes always go to daily panel
  if (parsed.isDailyNote) {
    destinations.push("daily-notes-panel");
  }

  // Recent notes always show
  destinations.push("recent-notes");

  // Incomplete tasks create action items
  const incompleteTasks = parsed.tasks.filter((t) => !t.completed);
  if (incompleteTasks.length > 0) {
    destinations.push("next-best-actions");
  }

  // Project notes with project link
  if (parsed.isProjectNote && parsed.frontmatter?.project) {
    destinations.push("project-drawer");
  }

  // Clippings go to briefing
  if (parsed.isClipping) {
    destinations.push("briefing-panel");
  }

  // Inbox items need review
  if (parsed.category === "inbox") {
    destinations.push("inbox", "needs-review");
  }

  // Default
  if (destinations.length === 0) {
    destinations.push("archive");
  }

  return destinations;
}

// ============================================================================
// Entity Builders
// ============================================================================

function buildFileRecord(
  parsed: ParsedObsidianNote,
  projectId?: string
): RawFileRecord {
  const inferredCategory = parsed.category;
  const suggestedAction = generateSuggestedAction(parsed);

  return {
    externalId: `obsidian-${parsed.note.path.replace(/\//g, "-")}`,
    source: "obsidian",
    name: parsed.frontmatter.title || parsed.note.name,
    type: "doc", // Obsidian notes are always documents
    url: `obsidian://open?vault=${encodeURIComponent(
      process.env.OBSIDIAN_VAULT_NAME || "vault"
    )}&file=${encodeURIComponent(parsed.note.path)}`,
    folder: parsed.note.path.split("/").slice(0, -1).join("/"),
    projectName: projectId ? undefined : undefined, // Link via projectId
    summary: suggestedAction || extractBriefingContent(parsed),
    uploadedAt: new Date(parsed.note.stat.mtime).toISOString(),
    // Extended
    inferredCategory,
    suggestedAction,
  } as RawFileRecord & { inferredCategory?: string; suggestedAction?: string };
}

function buildActionItems(
  parsed: ParsedObsidianNote,
  projectId?: string
): RawActionItem[] {
  const items: RawActionItem[] = [];
  const incompleteTasks = parsed.tasks.filter((t) => !t.completed);

  for (const task of incompleteTasks) {
    // Skip if task is too old (> 90 days)
    if (task.createdDate) {
      const daysOld = (Date.now() - new Date(task.createdDate).getTime()) / (1000 * 60 * 60 * 24);
      if (daysOld > 90) continue;
    }

    const priority = taskToPriority(task.priority);
    const dueAt = task.dueDate || calculateDueDate(priority);

    items.push({
      externalId: `obsidian-task-${task.id}`,
      source: "obsidian",
      title: task.text,
      description: `From: ${parsed.note.name}`,
      status: "todo",
      priority,
      dueAt,
      projectName: projectId ? undefined : task.projectHint,
      tags: [...task.tags, "obsidian", "task"],
      createdAt: task.createdDate || new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    });
  }

  return items;
}

function buildBriefingEntry(parsed: ParsedObsidianNote, projectId?: string) {
  if (!parsed.isDailyNote && !parsed.isClipping) return undefined;

  const content = extractBriefingContent(parsed);
  if (!content) return undefined;

  const priority: "high" | "medium" | "low" = parsed.isDailyNote
    ? "high"
    : parsed.frontmatter.priority === "high"
    ? "high"
    : "medium";

  return {
    title: parsed.note.name,
    content,
    priority,
    projectId,
    metadata: {
      source: "obsidian",
      path: parsed.note.path,
      tags: parsed.tags,
    },
  };
}

// ============================================================================
// Helpers
// ============================================================================

function taskToPriority(priority?: string): "low" | "medium" | "high" {
  switch (priority) {
    case "critical":
    case "high":
      return "high";
    case "medium":
      return "medium";
    case "low":
    default:
      return "low";
  }
}

function calculateDueDate(priority: "low" | "medium" | "high"): string {
  const days = priority === "high" ? 3 : priority === "medium" ? 7 : 14;
  return new Date(Date.now() + days * 24 * 60 * 60 * 1000).toISOString();
}

function generateSuggestedAction(parsed: ParsedObsidianNote): string | undefined {
  // Daily note review
  if (parsed.isDailyNote) {
    const incompleteCount = parsed.tasks.filter((t) => !t.completed).length;
    if (incompleteCount > 0) {
      return `📋 Review ${incompleteCount} incomplete tasks from daily note`;
    }
  }

  // Project with incomplete tasks
  if (parsed.isProjectNote && parsed.tasks.length > 0) {
    const incomplete = parsed.tasks.filter((t) => !t.completed).length;
    if (incomplete > 0) {
      return `🎯 ${incomplete} tasks pending in ${parsed.note.name}`;
    }
  }

  // Clipping with source
  if (parsed.isClipping && parsed.frontmatter.source) {
    return `📖 Review clipping from ${parsed.frontmatter.source}`;
  }

  // Inbox items
  if (parsed.category === "inbox") {
    return `📥 Process inbox note: ${parsed.note.name}`;
  }

  return undefined;
}

// ============================================================================
// Main Mapping Function
// ============================================================================

export function mapObsidianNote(note: ObsidianNote): ObsidianIngestResult {
  // Step 1: Parse the note
  const parsed = parseNote(note);

  // Step 2: Link to project
  const projectLink = linkNoteToProject(parsed);
  const projectId = projectLink.projectId && projectLink.confidence >= 0.85 ? projectLink.projectId : undefined;

  // Step 3: Determine destinations
  const destinations = determineDestinations({ ...parsed, projectId } as ParsedObsidianNote & { projectId?: string });

  // Step 4: Build entities
  const fileRecord = buildFileRecord(parsed, projectId);
  const actionItems = buildActionItems(parsed, projectId);
  const briefingEntry = buildBriefingEntry(parsed, projectId);

  // Step 5: Determine auto-apply
  const autoApplied =
    projectLink.confidence >= 0.85 &&
    (parsed.isDailyNote ||
      (parsed.isProjectNote && actionItems.some((a) => a.priority === "high")));

  return {
    note,
    parsed,
    fileRecord,
    actionItems,
    briefingEntry,
    projectId,
    confidence: projectLink.confidence,
    autoApplied,
    destinations,
  };
}

// ============================================================================
// Enrichment
// ============================================================================

export function enrichObsidianNote(note: ObsidianNote): EnrichedObsidianNote {
  const parsed = parseNote(note);
  const projectLink = linkNoteToProject(parsed);

  return {
    ...parsed,
    projectLink,
    suggestedActions: [generateSuggestedAction(parsed)].filter(
      Boolean
    ) as string[],
    briefingContent: extractBriefingContent(parsed),
    shouldCreateAction: parsed.tasks.some((t) => !t.completed),
    shouldIncludeInBriefing: parsed.isDailyNote || parsed.isClipping,
  };
}

// ============================================================================
// Batch Processing
// ============================================================================

export interface ObsidianBatchResult {
  notes: ObsidianNote[];
  results: ObsidianIngestResult[];
  fileRecords: RawFileRecord[];
  actionItems: RawActionItem[];
  summary: {
    total: number;
    withProjectLink: number;
    withTasks: number;
    actionItemsCreated: number;
    dailyNotes: number;
    byCategory: Record<string, number>;
  };
}

export function processObsidianBatch(notes: ObsidianNote[]): ObsidianBatchResult {
  const results: ObsidianIngestResult[] = [];
  const fileRecords: RawFileRecord[] = [];
  const actionItems: RawActionItem[] = [];

  let withProjectLink = 0;
  let withTasks = 0;
  let dailyNotes = 0;
  const byCategory: Record<string, number> = {};

  for (const note of notes) {
    const result = mapObsidianNote(note);
    results.push(result);

    if (result.fileRecord) fileRecords.push(result.fileRecord);
    if (result.actionItems) actionItems.push(...result.actionItems);

    if (result.projectId) withProjectLink++;
    if (result.parsed.tasks.length > 0) withTasks++;
    if (result.parsed.isDailyNote) dailyNotes++;

    const cat = result.parsed.category;
    byCategory[cat] = (byCategory[cat] || 0) + 1;
  }

  return {
    notes,
    results,
    fileRecords,
    actionItems,
    summary: {
      total: notes.length,
      withProjectLink,
      withTasks,
      actionItemsCreated: actionItems.length,
      dailyNotes,
      byCategory,
    },
  };
}

// ============================================================================
// Filter Utilities
// ============================================================================

export function filterObsidianNotes(
  notes: ObsidianNote[],
  filter: {
    category?: string;
    withTasks?: boolean;
    projectId?: string;
    since?: string;
  }
): ObsidianNote[] {
  return notes.filter((note) => {
    const parsed = parseNote(note);

    if (filter.category && parsed.category !== filter.category) return false;
    if (filter.withTasks && parsed.tasks.length === 0) return false;
    if (filter.since && new Date(note.stat.mtime) < new Date(filter.since)) return false;

    return true;
  });
}
