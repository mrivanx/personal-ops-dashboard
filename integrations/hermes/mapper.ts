// Personal Ops Dashboard - Hermes Signal Mapping Layer
// Maps Hermes briefings and recommendations to dashboard entities

import type {
  RawActionItem,
  RawBlocker,
  RawTimelineEvent,
} from "../types";
import { linkToProject, shouldAutoLink } from "@/lib/project-linking";

// ============================================================================
// Hermes Message Types (matching webhook payload)
// ============================================================================

export interface HermesMessage {
  id: string;
  type: "briefing" | "next-best-action" | "digest" | "watch-update" | "recommendation" | "alert";
  timestamp: string;
  recipient: string;
  content: {
    title: string;
    summary?: string;
    items: Array<{
      type: "action" | "info" | "risk" | "opportunity" | "deadline" | "dependency";
      title: string;
      description?: string;
      priority?: "critical" | "high" | "medium" | "low";
      estimatedTime?: string;
      deadline?: string; // ISO date for timeline events
      projectHint?: string;
      context?: string;
      suggestedAction?: string;
      confidence?: number; // 0-1
    }>;
  };
  metadata?: {
    generatedBy?: string;
    confidence?: number;
    sources?: string[];
    category?: "travel" | "business" | "teaching" | "ops" | "personal";
    tags?: string[];
  };
}

// Individual item extracted from message
export interface HermesSignalItem {
  messageId: string;
  messageType: HermesMessage["type"];
  timestamp: string;
  generatedBy?: string;
  itemIndex: number;
  item: HermesMessage["content"]["items"][0];
  metadata?: HermesMessage["metadata"];
}

// Enriched signal item
export interface EnrichedHermesSignal extends HermesSignalItem {
  projectLink: {
    projectId?: string;
    confidence: number;
    matchedBy?: "name" | "tags" | "content" | "folder" | "none";
  };
  inferredCategory?: string;
  shouldCreateBlocker: boolean;
  shouldCreateAction: boolean;
  shouldCreateTimelineEvent: boolean;
  priority: "low" | "medium" | "high";
}

// ============================================================================
// Ingestion Result
// ============================================================================

export interface HermesIngestResult {
  signal: HermesSignalItem;
  blocker?: RawBlocker;
  actionItem?: RawActionItem;
  timelineEvent?: RawTimelineEvent;
  projectId?: string;
  confidence: number;
  autoApplied: boolean;
}

// ============================================================================
// Category Inference
// ============================================================================

const categoryKeywords: Record<string, string[]> = {
  travel: ["costa rica", "trip", "flight", "visa", "travel", "booking", "accommodation"],
  business: ["coffactor", "terratact", "investor", "fundraising", "startup", "business", "pitch", "advisor"],
  teaching: ["teaching", "course", "student", "grading", "lecture", "syllabus", "academic", "university"],
  ops: ["deadline", "document", "filing", "admin", "renewal", "tax"],
  personal: ["health", "insurance", "passport", "personal"],
};

function inferCategory(signal: HermesSignalItem): string | undefined {
  // Check message-level metadata
  if (signal.generatedBy?.includes("travel")) return "travel";
  if (signal.generatedBy?.includes("business")) return "business";

  const text = `${signal.item.title} ${signal.item.description || ""} ${signal.item.projectHint || ""}`.toLowerCase();

  for (const [category, keywords] of Object.entries(categoryKeywords)) {
    if (keywords.some(kw => text.includes(kw))) {
      return category;
    }
  }

  return undefined;
}

// ============================================================================
// Priority Mapping
// ============================================================================

function mapPriorityToStandard(priority?: string): "low" | "medium" | "high" {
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

// ============================================================================
// Decision Functions
// ============================================================================

function shouldCreateBlocker(item: HermesMessage["content"]["items"][0]): boolean {
  // Risk or dependency items become blockers
  if (item.type === "risk" || item.type === "dependency") return true;
  // Critical priority items
  if (item.priority === "critical") return true;
  return false;
}

function shouldCreateAction(item: HermesMessage["content"]["items"][0]): boolean {
  // Action type items
  if (item.type === "action" || item.type === "opportunity") return true;
  // Has suggested action
  if (item.suggestedAction) return true;
  // High+ priority items
  if (item.priority === "critical" || item.priority === "high") return true;
  return false;
}

function shouldCreateTimelineEvent(item: HermesMessage["content"]["items"][0]): boolean {
  // Deadline type or has deadline
  if (item.type === "deadline") return true;
  if (item.deadline) return true;
  return false;
}

// ============================================================================
// Entity Builders
// ============================================================================

function buildBlocker(signal: HermesSignalItem, projectId?: string): RawBlocker {
  const { item } = signal;

  return {
    externalId: `${signal.messageId}-blocker-${signal.itemIndex}`,
    source: "hermes",
    title: item.title,
    description: item.description || item.context,
    severity: mapPriorityToStandard(item.priority),
    projectName: projectId ? undefined : item.projectHint,
    dueAt: item.deadline,
    suggestedNextAction: item.suggestedAction,
    createdAt: signal.timestamp,
  };
}

function buildActionItem(signal: HermesSignalItem, projectId?: string): RawActionItem {
  const { item } = signal;

  return {
    externalId: `${signal.messageId}-action-${signal.itemIndex}`,
    source: "hermes",
    title: item.suggestedAction || item.title,
    description: item.description || item.context,
    status: "todo",
    priority: mapPriorityToStandard(item.priority),
    dueAt: item.deadline,
    projectName: projectId ? undefined : item.projectHint,
    tags: [signal.messageType, item.type, ...(signal.generatedBy ? [signal.generatedBy] : [])],
    createdAt: signal.timestamp,
    updatedAt: signal.timestamp,
  };
}

function buildTimelineEvent(signal: HermesSignalItem, projectId?: string): RawTimelineEvent {
  const { item } = signal;

  // Determine event type based on content
  let eventType: RawTimelineEvent["type"] = "reminder";
  const text = `${item.title} ${item.description || ""}`.toLowerCase();

  if (item.type === "deadline" || text.includes("deadline")) {
    eventType = "deadline";
  } else if (text.includes("trip") || text.includes("flight") || text.includes("travel")) {
    eventType = "trip";
  } else if (text.includes("meeting") || text.includes("call")) {
    eventType = "meeting";
  } else if (text.includes("submit") || text.includes("application")) {
    eventType = "submission";
  }

  const startAt = item.deadline || signal.timestamp;

  return {
    externalId: `${signal.messageId}-event-${signal.itemIndex}`,
    source: "hermes",
    title: item.title,
    description: item.description,
    type: eventType,
    startAt,
    endAt: item.deadline,
    projectName: projectId ? undefined : item.projectHint,
    critical: item.priority === "critical" || item.priority === "high",
  };
}

// ============================================================================
// Main Mapping Function
// ============================================================================

export function mapHermesSignalItem(signal: HermesSignalItem): HermesIngestResult {
  // Step 1: Link to project
  const projectLink = linkToProject({
    name: signal.item.projectHint || signal.item.title,
    tags: signal.metadata?.tags || [],
    content: `${signal.item.title} ${signal.item.description || ""}`,
  });

  const projectId = shouldAutoLink(projectLink) ? projectLink.projectId : undefined;

  // Step 2: Determine what entities to create
  const createBlocker = shouldCreateBlocker(signal.item);
  const createAction = shouldCreateAction(signal.item);
  const createTimeline = shouldCreateTimelineEvent(signal.item);

  // Step 3: Build entities
  const result: HermesIngestResult = {
    signal,
    projectId,
    confidence: projectLink.confidence,
    autoApplied: shouldAutoLink(projectLink),
  };

  if (createBlocker) {
    result.blocker = buildBlocker(signal, projectId);
  }

  if (createAction) {
    result.actionItem = buildActionItem(signal, projectId);
  }

  if (createTimeline) {
    result.timelineEvent = buildTimelineEvent(signal, projectId);
  }

  return result;
}

// ============================================================================
// Message Processing
// ============================================================================

export function extractSignalItems(message: HermesMessage): HermesSignalItem[] {
  return message.content.items.map((item, index) => ({
    messageId: message.id,
    messageType: message.type,
    timestamp: message.timestamp,
    generatedBy: message.metadata?.generatedBy,
    itemIndex: index,
    item,
    metadata: message.metadata,
  }));
}

// ============================================================================
// Batch Processing
// ============================================================================

export interface HermesBatchResult {
  messages: HermesMessage[];
  signals: HermesSignalItem[];
  ingested: HermesIngestResult[];
  blockers: RawBlocker[];
  actionItems: RawActionItem[];
  timelineEvents: RawTimelineEvent[];
  summary: {
    totalMessages: number;
    totalItems: number;
    blockersCreated: number;
    actionsCreated: number;
    eventsCreated: number;
    withProjectLink: number;
    autoApplied: number;
    needsReview: number;
  };
}

export function processHermesBatch(messages: HermesMessage[]): HermesBatchResult {
  const signals: HermesSignalItem[] = [];
  const ingested: HermesIngestResult[] = [];
  const blockers: RawBlocker[] = [];
  const actionItems: RawActionItem[] = [];
  const timelineEvents: RawTimelineEvent[] = [];

  let withProjectLink = 0;
  let autoApplied = 0;

  for (const message of messages) {
    const messageSignals = extractSignalItems(message);
    signals.push(...messageSignals);

    for (const signal of messageSignals) {
      const result = mapHermesSignalItem(signal);
      ingested.push(result);

      if (result.blocker) blockers.push(result.blocker);
      if (result.actionItem) actionItems.push(result.actionItem);
      if (result.timelineEvent) timelineEvents.push(result.timelineEvent);

      if (result.projectId) withProjectLink++;
      if (result.autoApplied) autoApplied++;
    }
  }

  return {
    messages,
    signals,
    ingested,
    blockers,
    actionItems,
    timelineEvents,
    summary: {
      totalMessages: messages.length,
      totalItems: signals.length,
      blockersCreated: blockers.length,
      actionsCreated: actionItems.length,
      eventsCreated: timelineEvents.length,
      withProjectLink,
      autoApplied,
      needsReview: signals.length - autoApplied,
    },
  };
}

// ============================================================================
// Enrichment Function
// ============================================================================

export function enrichHermesSignal(signal: HermesSignalItem): EnrichedHermesSignal {
  const projectLink = linkToProject({
    name: signal.item.projectHint || signal.item.title,
    tags: signal.metadata?.tags || [],
    content: `${signal.item.title} ${signal.item.description || ""}`,
  });

  return {
    ...signal,
    projectLink,
    inferredCategory: inferCategory(signal),
    shouldCreateBlocker: shouldCreateBlocker(signal.item),
    shouldCreateAction: shouldCreateAction(signal.item),
    shouldCreateTimelineEvent: shouldCreateTimelineEvent(signal.item),
    priority: mapPriorityToStandard(signal.item.priority),
  };
}

// ============================================================================
// Export Types
// ============================================================================

export type { RawActionItem, RawBlocker, RawTimelineEvent } from "../types";
