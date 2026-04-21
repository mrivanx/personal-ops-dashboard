// Personal Ops Dashboard - Obsidian Routing Layer
// Unified routing rules for Obsidian notes/tasks to dashboard entities

import type {
  ObsidianNote,
  ObsidianTask,
  ParsedObsidianNote,
  EnrichedObsidianNote,
} from "@/integrations/obsidian";
import type { ActionItem, Blocker, FileRecord } from "@/types/dashboard";

// ============================================================================
// Routing Decision Types
// ============================================================================

export type ObsidianDestination =
  | "briefing-panel" // Daily notes, clippings → daily briefing
  | "next-best-actions" // Tasks with project link
  | "project-drawer" // Project notes
  | "recent-notes" // All notes default
  | "inbox" // Inbox items needing review
  | "archive"; // Uncategorized notes

export interface ObsidianRoutingDecision {
  note: ObsidianNote;
  destinations: ObsidianDestination[];
  primaryDestination: ObsidianDestination;
  confidence: number;
  autoApply: boolean;
  reason: string;
  suggestedActionItem?: Partial<ActionItem>;
  suggestedBlocker?: Partial<Blocker>;
  suggestedFileRecord?: Partial<FileRecord>;
}

// ============================================================================
// Routing Rules Engine
// ============================================================================

/**
 * Evaluate routing rules for an Obsidian note
 * Pure rule-based (no LLM)
 */
export function evaluateObsidianRouting(
  parsed: ParsedObsidianNote,
  projectId?: string
): ObsidianRoutingDecision {
  const destinations: ObsidianDestination[] = [];
  let primaryDestination: ObsidianDestination = "recent-notes";
  let confidence = 0.5;
  let autoApply = false;
  let reason = "";

  // Rule 1: Daily notes → Briefing Panel
  if (parsed.isDailyNote) {
    destinations.push("briefing-panel", "recent-notes");
    primaryDestination = "briefing-panel";
    confidence = 0.95;
    autoApply = true;
    reason = `Daily note from ${parsed.note.name}`;

    return {
      note: parsed.note,
      destinations,
      primaryDestination,
      confidence,
      autoApply,
      reason,
    };
  }

  // Rule 2: Project notes with tasks → Next Best Actions
  const incompleteTasks = parsed.tasks.filter((t) => !t.completed);
  if (parsed.isProjectNote && incompleteTasks.length > 0 && projectId) {
    destinations.push("next-best-actions", "project-drawer", "recent-notes");
    primaryDestination = "next-best-actions";
    confidence = 0.9;
    autoApply = true;
    reason = `${incompleteTasks.length} tasks in project note: ${parsed.note.name}`;

    return {
      note: parsed.note,
      destinations,
      primaryDestination,
      confidence,
      autoApply,
      reason,
      suggestedActionItem: {
        title: `Review ${incompleteTasks.length} tasks in ${parsed.note.name}`,
        priority: incompleteTasks.some((t) => t.priority === "high") ? 1 : 2,
        status: "todo",
        linkedProjectId: projectId,
      },
    };
  }

  // Rule 3: Clippings with source → Briefing Panel
  if (parsed.isClipping) {
    destinations.push("briefing-panel", "recent-notes");
    primaryDestination = "briefing-panel";
    confidence = 0.85;
    autoApply = true;
    reason = `Clipping from ${parsed.frontmatter.source || "unknown source"}`;

    return {
      note: parsed.note,
      destinations,
      primaryDestination,
      confidence,
      autoApply,
      reason,
    };
  }

  // Rule 4: Project notes without tasks → Project Drawer
  if (parsed.isProjectNote && projectId) {
    destinations.push("project-drawer", "recent-notes");
    primaryDestination = "project-drawer";
    confidence = 0.8;
    autoApply = true;
    reason = `Project reference: ${parsed.note.name}`;

    return {
      note: parsed.note,
      destinations,
      primaryDestination,
      confidence,
      autoApply,
      reason,
    };
  }

  // Rule 5: Inbox items → Inbox + Needs Review
  if (parsed.category === "inbox") {
    destinations.push("inbox", "recent-notes");
    primaryDestination = "inbox";
    confidence = 0.6;
    autoApply = false;
    reason = `Inbox item needing processing: ${parsed.note.name}`;

    return {
      note: parsed.note,
      destinations,
      primaryDestination,
      confidence,
      autoApply,
      reason,
    };
  }

  // Default: Archive
  destinations.push("archive", "recent-notes");
  primaryDestination = "archive";
  confidence = 0.5;
  autoApply = true;
  reason = `Reference note: ${parsed.note.name}`;

  return {
    note: parsed.note,
    destinations,
    primaryDestination,
    confidence,
    autoApply,
    reason,
  };
}

// ============================================================================
// Task Routing
// ============================================================================

export function routeObsidianTask(
  task: ObsidianTask,
  note: ObsidianNote,
  projectId?: string
): {
  shouldCreateAction: boolean;
  actionPriority: 1 | 2 | 3;
  dueAt?: string;
  reason: string;
} {
  // Skip completed tasks
  if (task.completed) {
    return {
      shouldCreateAction: false,
      actionPriority: 3,
      reason: "Task completed",
    };
  }

  // High priority tasks → P1
  if (task.priority === "high" || task.dueDate) {
    const daysUntil = task.dueDate
      ? (new Date(task.dueDate).getTime() - Date.now()) / (1000 * 60 * 60 * 24)
      : 7;

    return {
      shouldCreateAction: true,
      actionPriority: daysUntil < 3 ? 1 : 2,
      dueAt: task.dueDate,
      reason: `High priority task${task.dueDate ? ` due ${task.dueDate}` : ""}`,
    };
  }

  // Default → P3
  return {
    shouldCreateAction: true,
    actionPriority: 3,
    reason: "Pending task",
  };
}

// ============================================================================
// Batch Processing
// ============================================================================

export interface ObsidianRoutingBatchResult {
  notes: ObsidianNote[];
  decisions: ObsidianRoutingDecision[];
  byDestination: Record<ObsidianDestination, ObsidianRoutingDecision[]>;
  summary: {
    total: number;
    toBriefing: number;
    toNextBestActions: number;
    toProjectDrawer: number;
    toInbox: number;
    toArchive: number;
    autoApplied: number;
    needsReview: number;
  };
}

export function routeObsidianBatch(
  parsedNotes: ParsedObsidianNote[],
  projectLinks: Map<string, string>
): ObsidianRoutingBatchResult {
  const decisions: ObsidianRoutingDecision[] = [];
  const byDestination: Record<ObsidianDestination, ObsidianRoutingDecision[]> = {
    "briefing-panel": [],
    "next-best-actions": [],
    "project-drawer": [],
    "recent-notes": [],
    "inbox": [],
    "archive": [],
  };

  let autoApplied = 0;

  for (const parsed of parsedNotes) {
    const projectId = projectLinks.get(parsed.note.path);
    const decision = evaluateObsidianRouting(parsed, projectId);
    decisions.push(decision);

    // Add to each destination
    for (const dest of decision.destinations) {
      byDestination[dest].push(decision);
    }

    if (decision.autoApply) {
      autoApplied++;
    }
  }

  return {
    notes: parsedNotes.map((p) => p.note),
    decisions,
    byDestination,
    summary: {
      total: parsedNotes.length,
      toBriefing: byDestination["briefing-panel"].length,
      toNextBestActions: byDestination["next-best-actions"].length,
      toProjectDrawer: byDestination["project-drawer"].length,
      toInbox: byDestination["inbox"].length,
      toArchive: byDestination["archive"].length,
      autoApplied,
      needsReview: parsedNotes.length - autoApplied,
    },
  };
}

// ============================================================================
// Export Summary
// ============================================================================

export function getObsidianRoutingSummary(): {
  ruleCount: number;
  destinations: ObsidianDestination[];
  autoRate: string;
} {
  return {
    ruleCount: 5,
    destinations: [
      "briefing-panel",
      "next-best-actions",
      "project-drawer",
      "recent-notes",
      "inbox",
      "archive",
    ],
    autoRate: "~70%",
  };
}
