// Personal Ops Dashboard - Integration Mappers
// Maps raw connector entities to unified dashboard entities

import {
  ActionItem,
  Blocker,
  TimelineEvent,
  FileRecord,
} from "@/types/dashboard";
import {
  RawActionItem,
  RawBlocker,
  RawTimelineEvent,
  RawFileRecord,
  ConnectorId,
} from "@/integrations/types";

// ============================================================================
// Action Item Mapper (TickTick → Dashboard)
// ============================================================================

export function mapTickTickToActionItem(raw: RawActionItem): ActionItem | null {
  try {
    // Priority mapping: high→1, medium→2, low→3; default 2
    const priorityMap: Record<string, 1 | 2 | 3> = {
      high: 1,
      medium: 2,
      low: 3,
    };
    const priority = priorityMap[raw.priority || "medium"] ?? 2;

    // Status mapping
    const statusMap: Record<string, "todo" | "doing" | "done"> = {
      todo: "todo",
      doing: "doing",
      done: "done",
    };
    const status = statusMap[raw.status] ?? "todo";

    return {
      id: `ticktick-${raw.externalId}`,
      title: raw.title,
      source: "task",
      priority,
      dueAt: raw.dueAt,
      linkedProjectId: raw.projectName
        ? `project-${raw.projectName.toLowerCase().replace(/\s+/g, "-")}`
        : undefined,
      status,
      note: raw.description,
    };
  } catch {
    console.warn("[Mapper] Failed to map TickTick action item:", raw);
    return null;
  }
}

// ============================================================================
// Blocker Mapper (OpenClaw → Dashboard)
// ============================================================================

export function mapOpenClawBlockerToBlocker(raw: RawBlocker): Blocker | null {
  try {
    const severityMap: Record<string, "low" | "medium" | "high"> = {
      low: "low",
      medium: "medium",
      high: "high",
    };
    const severity = severityMap[raw.severity] ?? "medium";

    return {
      id: `openclaw-blocker-${raw.externalId}`,
      title: raw.title,
      projectId: raw.projectName
        ? `project-${raw.projectName.toLowerCase().replace(/\s+/g, "-")}`
        : "unknown",
      severity,
      dueAt: raw.dueAt,
      suggestedNextAction: raw.suggestedNextAction,
      resolved: false,
    };
  } catch {
    console.warn("[Mapper] Failed to map OpenClaw blocker:", raw);
    return null;
  }
}

// ============================================================================
// Timeline Event Mapper (Google Calendar → Dashboard)
// ============================================================================

export function mapGoogleCalendarToTimelineEvent(raw: RawTimelineEvent): TimelineEvent | null {
  try {
    const typeMap: Record<string, TimelineEvent["type"]> = {
      meeting: "meeting",
      deadline: "deadline",
      payment: "payment",
      trip: "trip",
      submission: "submission",
      reminder: "reminder",
    };
    const type = typeMap[raw.type] ?? "reminder";

    return {
      id: `gcal-${raw.externalId}`,
      title: raw.title,
      type,
      startAt: raw.startAt,
      endAt: raw.endAt,
      linkedProjectId: raw.projectName
        ? `project-${raw.projectName.toLowerCase().replace(/\s+/g, "-")}`
        : undefined,
      critical: raw.critical,
    };
  } catch {
    console.warn("[Mapper] Failed to map Google Calendar event:", raw);
    return null;
  }
}

// ============================================================================
// File Record Mapper (Cubox → Dashboard)
// ============================================================================

export function mapCuboxToFileRecord(raw: RawFileRecord): FileRecord | null {
  try {
    const typeMap: Record<string, FileRecord["type"]> = {
      pdf: "pdf",
      image: "image",
      doc: "doc",
      sheet: "sheet",
      slide: "slide",
    };
    const type = typeMap[raw.type] ?? "other";

    return {
      id: `cubox-${raw.externalId}`,
      name: raw.name || "Untitled",
      uploadedAt: raw.uploadedAt || new Date().toISOString(),
      type,
      linkedProjectId: raw.projectName
        ? `project-${raw.projectName.toLowerCase().replace(/\s+/g, "-")}`
        : undefined,
      inferredCategory: raw.tags?.[0],
      suggestedAction: raw.summary,
    };
  } catch {
    console.warn("[Mapper] Failed to map Cubox file record:", raw);
    return null;
  }
}

// ============================================================================
// Obsidian File Mapper
// ============================================================================

export function mapObsidianToFileRecord(raw: RawFileRecord): FileRecord | null {
  try {
    return {
      id: `obsidian-${raw.externalId}`,
      name: raw.name || "Untitled",
      uploadedAt: raw.uploadedAt || new Date().toISOString(),
      type: "doc",
      linkedProjectId: raw.projectName
        ? `project-${raw.projectName.toLowerCase().replace(/\s+/g, "-")}`
        : undefined,
      inferredCategory: raw.folder,
      suggestedAction: raw.summary,
    };
  } catch {
    console.warn("[Mapper] Failed to map Obsidian file record:", raw);
    return null;
  }
}

// ============================================================================
// Generic Raw → Dashboard Entity Mappers
// Auto-detect source and apply correct mapper
// ============================================================================

export function mapRawActionItem(raw: RawActionItem): ActionItem | null {
  switch (raw.source) {
    case "ticktick":
      return mapTickTickToActionItem(raw);
    default:
      // Generic fallback
      return {
        id: `${raw.source}-${raw.externalId}`,
        title: raw.title,
        source: raw.source,
        priority: 2,
        status: (raw.status === "done" ? "done" : "todo") as "todo" | "doing" | "done",
        note: raw.description,
      };
  }
}

export function mapRawTimelineEvent(raw: RawTimelineEvent): TimelineEvent | null {
  switch (raw.source) {
    case "google-calendar":
      return mapGoogleCalendarToTimelineEvent(raw);
    case "feishu-calendar":
      return mapGoogleCalendarToTimelineEvent(raw); // Same shape
    default:
      return {
        id: `${raw.source}-${raw.externalId}`,
        title: raw.title,
        type: raw.type || "reminder",
        startAt: raw.startAt,
        endAt: raw.endAt,
        linkedProjectId: raw.projectName
          ? `project-${raw.projectName.toLowerCase().replace(/\s+/g, "-")}`
          : undefined,
        critical: raw.critical,
      };
  }
}

export function mapRawFileRecord(raw: RawFileRecord): FileRecord | null {
  switch (raw.source) {
    case "cubox":
      return mapCuboxToFileRecord(raw);
    case "obsidian":
      return mapObsidianToFileRecord(raw);
    case "feishu-drive":
      return mapCuboxToFileRecord(raw); // Similar shape
    default:
      return {
        id: `${raw.source}-${raw.externalId}`,
        name: raw.name || "Untitled",
        uploadedAt: raw.uploadedAt || new Date().toISOString(),
        type: raw.type || "other",
        linkedProjectId: raw.projectName
          ? `project-${raw.projectName.toLowerCase().replace(/\s+/g, "-")}`
          : undefined,
        inferredCategory: raw.tags?.[0],
        suggestedAction: raw.summary,
      };
  }
}

export function mapRawBlocker(raw: RawBlocker): Blocker | null {
  switch (raw.source) {
    case "openclaw":
      return mapOpenClawBlockerToBlocker(raw);
    default:
      return {
        id: `${raw.source}-${raw.externalId}`,
        title: raw.title,
        projectId: raw.projectName
          ? `project-${raw.projectName.toLowerCase().replace(/\s+/g, "-")}`
          : "unknown",
        severity: raw.severity || "medium",
        dueAt: raw.dueAt,
        suggestedNextAction: raw.suggestedNextAction,
        resolved: false,
      };
  }
}
