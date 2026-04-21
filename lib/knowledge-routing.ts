// Personal Ops Dashboard - Knowledge-to-Action Bridge
// Rules for converting Cubox bookmarks/highlights into actionable items

import type { EnrichedCuboxFile } from "@/integrations/cubox/types";
import type { ActionItem } from "@/types/dashboard";

// Briefing item type (for daily briefings)
export interface BriefingItem {
  id?: string;
  title: string;
  content: string;
  priority: "high" | "medium" | "low";
  projectId?: string;
  metadata?: Record<string, unknown>;
}

// ============================================================================
// Routing Decision Types
// ============================================================================

export type KnowledgeActionType =
  | "create-action"      // Create action item
  | "add-to-briefing"    // Include in daily briefing
  | "link-to-project"    // Attach to project without action
  | "archive"            // Store only, no action
  | "needs-review";      // Flag for manual review

export interface RoutingDecision {
  action: KnowledgeActionType;
  priority?: 1 | 2 | 3;  // For action items
  reason: string;
  confidence: number;      // 0-1
  autoApply: boolean;      // Can be auto-applied without review
}

export interface RoutedKnowledgeItem {
  cuboxItem: EnrichedCuboxFile;
  decision: RoutingDecision;
  suggestedActionItem?: Partial<ActionItem>;
  suggestedBriefingItem?: Partial<BriefingItem>;
}

// ============================================================================
// Routing Rules Engine
// ============================================================================

/**
 * Evaluate routing rules for a Cubox item
 * Pure rule-based (no LLM) version
 */
export function evaluateRoutingRules(item: EnrichedCuboxFile): RoutingDecision {
  // Priority 1: Urgent highlights → Immediate action
  if (item.hasUrgentHighlights) {
    return {
      action: "create-action",
      priority: 1,
      reason: `Urgent highlights detected in "${item.title}"`,
      confidence: 0.95,
      autoApply: true,
    };
  }

  // Priority 2: High-confidence project link with highlights → Action
  const confidence = item.projectConfidence || 0;
  if (confidence >= 0.8 && item.highlightCount >= 3) {
    return {
      action: "create-action",
      priority: 2,
      reason: `Strong project link (${Math.round(confidence * 100)}% confidence) with ${item.highlightCount} highlights`,
      confidence: confidence,
      autoApply: true,
    };
  }

  // Priority 3: Action-related tags/folders
  const actionPattern = /\b(action|todo|task|urgent|asap|deadline)\b/i;
  const hasActionTag = item.tags.some((t) => actionPattern.test(t));
  if (hasActionTag) {
    return {
      action: "create-action",
      priority: 2,
      reason: `Action-related tags detected: ${item.tags.join(", ")}`,
      confidence: 0.85,
      autoApply: false, // Needs review
    };
  }

  // Priority 4: Completed reading with insights → Briefing
  if (item.readingStatus === "completed" && item.highlightCount >= 3) {
    return {
      action: "add-to-briefing",
      reason: `Completed reading with ${item.highlightCount} highlights ready for review`,
      confidence: 0.8,
      autoApply: true,
    };
  }

  // Priority 5: Strong project link → Briefing
  const projConfidence = item.projectConfidence || 0;
  if (projConfidence >= 0.7) {
    return {
      action: "add-to-briefing",
      reason: `Relevant to current project (${Math.round(projConfidence * 100)}% match)`,
      confidence: projConfidence,
      autoApply: true,
    };
  }

  // Priority 6: Uncategorized but highlighted → Needs review
  if (!item.projectId && item.highlightCount > 0) {
    return {
      action: "needs-review",
      reason: `Has ${item.highlightCount} highlights but no project link`,
      confidence: 0.6,
      autoApply: false,
    };
  }

  // Default: Link to project if available, otherwise archive
  if (item.projectId) {
    return {
      action: "link-to-project",
      reason: `Project-related material (${Math.round((item.projectConfidence || 0) * 100)}% match)`,
      confidence: item.projectConfidence || 0.5,
      autoApply: true,
    };
  }

  return {
    action: "archive",
    reason: "Reference material - no immediate action needed",
    confidence: 0.9,
    autoApply: true,
  };
}

// ============================================================================
// Action Item Generation
// ============================================================================

/**
 * Generate action item from Cubox item based on routing decision
 */
export function generateActionItem(
  item: EnrichedCuboxFile,
  decision: RoutingDecision
): Partial<ActionItem> {
  const baseTitle = item.suggestedAction || `Review: ${item.title}`;

  // Priority-based due date
  const dueAt = calculateDueDate(decision.priority);

  return {
    title: baseTitle,
    source: "cubox" as const,
    priority: decision.priority || 2,
    status: "todo",
    dueAt,
    linkedProjectId: item.projectId,
    note: buildActionNote(item),
  };
}

function calculateDueDate(priority?: number): string | undefined {
  if (!priority) return undefined;

  const now = Date.now();
  const days = priority === 1 ? 1 : priority === 2 ? 3 : 7;
  return new Date(now + days * 24 * 60 * 60 * 1000).toISOString();
}

function buildActionNote(item: EnrichedCuboxFile): string {
  const parts: string[] = [];

  if (item.highlightCount > 0) {
    parts.push(`${item.highlightCount} highlights`);
  }

  if (item.inferredCategory) {
    parts.push(`Category: ${item.inferredCategory}`);
  }

  if (item.highlightPreview) {
    parts.push(`Key points: ${item.highlightPreview}`);
  }

  parts.push(`URL: ${item.url}`);

  return parts.join("\n");
}

// ============================================================================
// Briefing Item Generation
// ============================================================================

/**
 * Generate briefing item from Cubox item
 */
export function generateBriefingItem(
  item: EnrichedCuboxFile
): Partial<BriefingItem> {
  return {
    title: `Reading: ${item.title}`,
    content: buildBriefingContent(item),
    priority: item.highlightCount >= 5 ? "high" : "medium",
    projectId: item.projectId,
    metadata: {
      source: "cubox" as const,
      url: item.url,
      highlightCount: item.highlightCount,
      category: item.inferredCategory,
    },
  };
}

function buildBriefingContent(item: EnrichedCuboxFile): string {
  const parts: string[] = [];

  if (item.inferredCategory) {
    parts.push(`📚 ${item.inferredCategory}`);
  }

  if (item.highlightCount > 0) {
    parts.push(`📝 ${item.highlightCount} highlights captured`);
  }

  if (item.suggestedAction) {
    parts.push(`💡 ${item.suggestedAction}`);
  }

  if (item.projectId) {
    parts.push(`🔗 Linked to project`);
  }

  return parts.join(" | ");
}

// ============================================================================
// Batch Processing
// ============================================================================

export interface RoutingBatchResult {
  items: RoutedKnowledgeItem[];
  summary: {
    total: number;
    createAction: number;
    addToBriefing: number;
    linkToProject: number;
    archive: number;
    needsReview: number;
    autoApplicable: number;
    needsManualReview: number;
  };
  actionItems: Partial<ActionItem>[];
  briefingItems: Partial<BriefingItem>[];
}

/**
 * Process batch of Cubox items through routing rules
 */
export function routeCuboxBatch(items: EnrichedCuboxFile[]): RoutingBatchResult {
  const routed: RoutedKnowledgeItem[] = [];
  const actionItems: Partial<ActionItem>[] = [];
  const briefingItems: Partial<BriefingItem>[] = [];

  const summary = {
    total: items.length,
    createAction: 0,
    addToBriefing: 0,
    linkToProject: 0,
    archive: 0,
    needsReview: 0,
    autoApplicable: 0,
    needsManualReview: 0,
  };

  for (const item of items) {
    const decision = evaluateRoutingRules(item);

    const routedItem: RoutedKnowledgeItem = {
      cuboxItem: item,
      decision,
    };

    // Generate suggested items based on decision
    if (decision.action === "create-action") {
      routedItem.suggestedActionItem = generateActionItem(item, decision);
      actionItems.push(routedItem.suggestedActionItem);
      summary.createAction++;
    } else if (decision.action === "add-to-briefing") {
      routedItem.suggestedBriefingItem = generateBriefingItem(item);
      briefingItems.push(routedItem.suggestedBriefingItem);
      summary.addToBriefing++;
    } else if (decision.action === "link-to-project") {
      summary.linkToProject++;
    } else if (decision.action === "archive") {
      summary.archive++;
    } else if (decision.action === "needs-review") {
      summary.needsReview++;
    }

    // Track auto-applicability
    if (decision.autoApply) {
      summary.autoApplicable++;
    } else {
      summary.needsManualReview++;
    }

    routed.push(routedItem);
  }

  return {
    items: routed,
    summary,
    actionItems,
    briefingItems,
  };
}

// ============================================================================
// Filter Utilities
// ============================================================================

export function filterCuboxItems(
  items: EnrichedCuboxFile[],
  filter: {
    uncategorized?: boolean;
    categorized?: boolean;
    withHighlights?: boolean;
    projectRelated?: boolean;
    readingStatus?: ("unread" | "reading" | "completed")[];
  }
): EnrichedCuboxFile[] {
  return items.filter((item) => {
    if (filter.uncategorized && item.projectId) return false;
    if (filter.categorized && !item.projectId) return false;
    if (filter.withHighlights && item.highlightCount === 0) return false;
    if (filter.projectRelated && !item.projectId) return false;
    if (filter.readingStatus?.length && !filter.readingStatus.includes(item.readingStatus)) {
      return false;
    }
    return true;
  });
}

// ============================================================================
// Export Summary
// ============================================================================

export function getKnowledgeRoutingSummary(): {
  ruleCount: number;
  actionTypes: string[];
  autoRate: string;
} {
  return {
    ruleCount: 6, // Number of priority levels in evaluateRoutingRules
    actionTypes: [
      "create-action",
      "add-to-briefing",
      "link-to-project",
      "archive",
      "needs-review",
    ],
    autoRate: "~60%", // Estimated based on rule confidence thresholds
  };
}
