// Personal Ops Dashboard - Integration Mappers
// Unified mapping layer from external entities to dashboard entities

import {
  ActionItem,
  ActionItemSource,
  Blocker,
  TimelineEvent,
  FileRecord,
  Project,
} from "@/types/dashboard";
import {
  RawActionItem,
  RawBlocker,
  RawTimelineEvent,
  RawFileRecord,
  RawNote,
  ConnectorId,
} from "@/integrations/types";
import { findProjectByName } from "./project-linking";

// ============================================================================
// Action Item Mapper
// ============================================================================

export function mapToActionItem(raw: RawActionItem): ActionItem {
  // Find linked project
  const projectId = raw.projectName
    ? findProjectByName(raw.projectName)
    : undefined;

  // Map priority
  const priority = mapPriority(raw.priority);

  return {
    id: generateInternalId("act", raw.externalId, raw.source),
    title: raw.title,
    source: mapSource(raw.source),
    priority,
    dueAt: raw.dueAt,
    linkedProjectId: projectId,
    status: mapStatus(raw.status),
    note: raw.description,
  };
}

// ============================================================================
// Blocker Mapper
// ============================================================================

export function mapToBlocker(raw: RawBlocker): Blocker {
  const projectId = raw.projectName
    ? findProjectByName(raw.projectName)
    : undefined;

  return {
    id: generateInternalId("blk", raw.externalId, raw.source),
    title: raw.title,
    projectId: projectId || "unknown", // Blocker requires project
    severity: raw.severity,
    dueAt: raw.dueAt,
    owner: undefined, // External items don't have internal owner
    suggestedNextAction: raw.suggestedNextAction,
    resolved: false,
  };
}

// ============================================================================
// Timeline Event Mapper
// ============================================================================

export function mapToTimelineEvent(raw: RawTimelineEvent): TimelineEvent {
  const projectId = raw.projectName
    ? findProjectByName(raw.projectName)
    : undefined;

  return {
    id: generateInternalId("evt", raw.externalId, raw.source),
    title: raw.title,
    type: raw.type,
    startAt: raw.startAt,
    endAt: raw.endAt,
    linkedProjectId: projectId,
    critical: raw.critical,
  };
}

// ============================================================================
// File Record Mapper
// ============================================================================

export function mapToFileRecord(raw: RawFileRecord): FileRecord {
  const projectId = raw.projectName
    ? findProjectByName(raw.projectName)
    : undefined;

  return {
    id: generateInternalId("file", raw.externalId, raw.source),
    name: raw.name,
    uploadedAt: raw.uploadedAt || new Date().toISOString(),
    type: raw.type,
    linkedProjectId: projectId,
    inferredCategory: inferCategoryFromTags(raw.tags, raw.name),
    suggestedAction: raw.summary
      ? `Review: ${raw.summary.slice(0, 50)}...`
      : undefined,
  };
}

// ============================================================================
// Note Mapper (maps to Action Item for now)
// ============================================================================

export function mapNoteToActionItem(raw: RawNote): ActionItem {
  const projectId = raw.projectName
    ? findProjectByName(raw.projectName)
    : undefined;

  return {
    id: generateInternalId("note", raw.externalId, raw.source),
    title: raw.title,
    source: "manual", // Notes become manual items
    priority: 2,
    linkedProjectId: projectId,
    status: "todo",
    note: raw.content.slice(0, 200), // First 200 chars
  };
}

// ============================================================================
// Helper Functions
// ============================================================================

function generateInternalId(
  prefix: string,
  externalId: string,
  source: ConnectorId
): string {
  // Create a stable internal ID from external ID
  // This prevents duplicates on re-sync
  const hash = hashString(`${source}:${externalId}`);
  return `${prefix}-${source}-${hash}`;
}

function hashString(str: string): string {
  // Simple hash for ID generation
  let hash = 0;
  for (let i = 0; i < str.length; i++) {
    const char = str.charCodeAt(i);
    hash = (hash << 5) - hash + char;
    hash = hash & hash;
  }
  return Math.abs(hash).toString(36).slice(0, 9);
}

function mapPriority(
  priority?: "low" | "medium" | "high" | 1 | 2 | 3
): 1 | 2 | 3 {
  switch (priority) {
    case "high":
      return 1;
    case "medium":
      return 2;
    case "low":
      return 3;
    default:
      return 2;
  }
}

function mapStatus(
  status?: "todo" | "doing" | "done"
): ActionItem["status"] {
  switch (status) {
    case "todo":
      return "todo";
    case "doing":
      return "doing";
    case "done":
      return "done";
    default:
      return "todo";
  }
}

function mapSource(source: ConnectorId): ActionItemSource {
  const sourceMap: Partial<Record<ConnectorId, ActionItemSource>> = {
    ticktick: "task",
    "google-calendar": "calendar",
    "google-tasks": "task",
    gmail: "manual",
    "google-drive": "file",
    "feishu-bot": "manual",
    "feishu-calendar": "calendar",
    "feishu-drive": "file",
    cubox: "file",
    openclaw: "manual",
    hermes: "manual",
    obsidian: "manual",
  };
  return sourceMap[source] || "manual";
}

function inferCategoryFromTags(
  tags?: string[],
  name?: string
): string | undefined {
  if (!tags && !name) return undefined;

  const text = `${tags?.join(" ")} ${name || ""}`.toLowerCase();

  const categoryRules = [
    { keywords: ["research", "article", "reading"], category: "Reading Material" },
    { keywords: ["doc", "document", "paper"], category: "Document" },
    { keywords: ["budget", "finance", "cost"], category: "Financial" },
    { keywords: ["pitch", "deck", "presentation"], category: "Presentation" },
    { keywords: ["todo", "task", "action"], category: "Task Reference" },
  ];

  for (const rule of categoryRules) {
    if (rule.keywords.some((kw) => text.includes(kw))) {
      return rule.category;
    }
  }

  return "Reference";
}

// ============================================================================
// Batch Processing
// ============================================================================

export interface IngestionResult {
  actionItems: ActionItem[];
  blockers: Blocker[];
  timelineEvents: TimelineEvent[];
  files: FileRecord[];
  duplicatesSkipped: number;
  errors: string[];
}

export function processIngestionBatch(
  rawItems: Array<RawActionItem | RawBlocker | RawTimelineEvent | RawFileRecord | RawNote>,
  existingIds: Set<string>
): IngestionResult {
  const result: IngestionResult = {
    actionItems: [],
    blockers: [],
    timelineEvents: [],
    files: [],
    duplicatesSkipped: 0,
    errors: [],
  };

  for (const raw of rawItems) {
    try {
      // Check for duplicate
      const internalId = generateInternalId(
        getPrefix(raw),
        raw.externalId,
        raw.source
      );

      if (existingIds.has(internalId)) {
        result.duplicatesSkipped++;
        continue;
      }

      // Map based on type
      if (isRawActionItem(raw)) {
        result.actionItems.push(mapToActionItem(raw));
      } else if (isRawBlocker(raw)) {
        result.blockers.push(mapToBlocker(raw));
      } else if (isRawTimelineEvent(raw)) {
        result.timelineEvents.push(mapToTimelineEvent(raw));
      } else if (isRawFileRecord(raw)) {
        result.files.push(mapToFileRecord(raw));
      } else if (isRawNote(raw)) {
        // Map notes to action items
        result.actionItems.push(mapNoteToActionItem(raw));
      }
    } catch (error) {
      result.errors.push(
        `Failed to process ${raw.source}:${raw.externalId}: ${error}`
      );
    }
  }

  return result;
}

// Type guards
function isRawActionItem(item: any): item is RawActionItem {
  return "priority" in item && !("severity" in item);
}

function isRawBlocker(item: any): item is RawBlocker {
  return "severity" in item;
}

function isRawTimelineEvent(item: any): item is RawTimelineEvent {
  return "startAt" in item && !("severity" in item) && !("priority" in item);
}

function isRawFileRecord(item: any): item is RawFileRecord {
  return "name" in item && "type" in item && !("content" in item);
}

function isRawNote(item: any): item is RawNote {
  return "content" in item && "title" in item;
}

function getPrefix(item: any): string {
  if (isRawActionItem(item)) return "act";
  if (isRawBlocker(item)) return "blk";
  if (isRawTimelineEvent(item)) return "evt";
  if (isRawFileRecord(item)) return "file";
  if (isRawNote(item)) return "note";
  return "ext";
}