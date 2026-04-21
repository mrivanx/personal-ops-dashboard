// Personal Ops Dashboard - OpenClaw Signal Mapping Layer
// Maps OpenClaw agent alerts to dashboard entities

import type {
  RawBlocker,
  RawActionItem,
  RawTimelineEvent,
} from "../types";
import { linkToProject, shouldAutoLink } from "@/lib/project-linking";

// ============================================================================
// OpenClaw Message Types (matching webhook payload)
// ============================================================================

export interface OpenClawSignal {
  id: string;
  type: "alert" | "risk" | "opportunity" | "suggestion" | "watch" | "dependency" | "briefing";
  severity: "low" | "medium" | "high" | "critical";
  source: string; // Which agent/flow generated this
  timestamp: string;
  title: string;
  description?: string;
  projectHint?: string;
  suggestedAction?: string;
  deadline?: string; // ISO date for timeline events
  estimatedTime?: string; // e.g., "30 min", "2 hours"
  relatedEntities?: string[]; // IDs of related items
  metadata?: {
    confidence?: number;
    tags?: string[];
    category?: "travel" | "business" | "teaching" | "ops" | "personal";
    [key: string]: unknown;
  };
}

// Enriched signal with derived fields
export interface EnrichedOpenClawSignal extends OpenClawSignal {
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
// Signal Ingestion Result
// ============================================================================

export interface OpenClawIngestResult {
  signal: OpenClawSignal;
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
  business: ["coffactor", "terratact", "investor", "fundraising", "startup", "business", "pitch"],
  teaching: ["teaching", "course", "student", "grading", "lecture", "syllabus", "academic"],
  ops: ["deadline", "document", "filing", "admin", "renewal", "tax"],
  personal: ["health", "insurance", "passport", "personal"],
};

function inferCategory(signal: OpenClawSignal): string | undefined {
  // Check explicit metadata category
  if (signal.metadata?.category) {
    return signal.metadata.category;
  }

  const text = `${signal.title} ${signal.description || ""} ${signal.projectHint || ""}`.toLowerCase();

  for (const [category, keywords] of Object.entries(categoryKeywords)) {
    if (keywords.some(kw => text.includes(kw))) {
      return category;
    }
  }

  return undefined;
}

// ============================================================================
// Severity/Priority Mapping
// ============================================================================

function mapSeverityToPriority(severity: OpenClawSignal["severity"], type: OpenClawSignal["type"]): "low" | "medium" | "high" {
  if (severity === "critical") return "high";
  if (severity === "high") return "high";
  if (severity === "medium" || type === "risk" || type === "alert") return "medium";
  return "low";
}

// ============================================================================
// Decision Functions
// ============================================================================

function shouldCreateBlocker(signal: OpenClawSignal): boolean {
  // Critical/High severity alerts become blockers
  if (signal.severity === "critical") return true;
  if (signal.severity === "high" && ["alert", "risk", "dependency"].includes(signal.type)) return true;
  return false;
}

function shouldCreateAction(signal: OpenClawSignal): boolean {
  // Has suggested action
  if (signal.suggestedAction) return true;
  // Medium+ severity with risk/opportunity/suggestion type
  if (signal.severity === "medium" || signal.severity === "high" || signal.severity === "critical") {
    if (["opportunity", "suggestion", "watch"].includes(signal.type)) return true;
  }
  return false;
}

function shouldCreateTimelineEvent(signal: OpenClawSignal): boolean {
  // Has explicit deadline
  if (signal.deadline) return true;
  // Alert/Risk types with dates mentioned in description
  if ((signal.type === "alert" || signal.type === "risk") && signal.description) {
    const datePatterns = /\b(tomorrow|next week|by|deadline|due|before|on \w+ \d+)\b/i;
    if (datePatterns.test(signal.description)) return true;
  }
  return false;
}

// ============================================================================
// Entity Builders
// ============================================================================

function buildBlocker(signal: OpenClawSignal, projectId?: string): RawBlocker {
  const severityMap: Record<OpenClawSignal["severity"], "low" | "medium" | "high"> = {
    low: "low",
    medium: "medium",
    high: "high",
    critical: "high",
  };

  return {
    externalId: signal.id,
    source: "openclaw",
    title: signal.title,
    description: signal.description,
    severity: severityMap[signal.severity],
    projectName: projectId ? undefined : signal.projectHint, // Only keep hint if no project linked
    dueAt: signal.deadline,
    suggestedNextAction: signal.suggestedAction,
    url: signal.relatedEntities?.[0] ? `/projects/${signal.relatedEntities[0]}` : undefined,
    createdAt: signal.timestamp,
  };
}

function buildActionItem(signal: OpenClawSignal, projectId?: string): RawActionItem {
  const priority = mapSeverityToPriority(signal.severity, signal.type);

  return {
    externalId: `${signal.id}-action`,
    source: "openclaw",
    title: signal.suggestedAction || `Review: ${signal.title}`,
    description: `${signal.title}${signal.description ? `: ${signal.description}` : ""}`,
    status: "todo",
    priority,
    dueAt: signal.deadline,
    projectName: projectId ? undefined : signal.projectHint,
    tags: [signal.type, signal.source, ...(signal.metadata?.tags || [])],
    createdAt: signal.timestamp,
    updatedAt: signal.timestamp,
  };
}

function buildTimelineEvent(signal: OpenClawSignal, projectId?: string): RawTimelineEvent {
  // Determine event type
  let eventType: RawTimelineEvent["type"] = "reminder";
  if (signal.type === "alert" && signal.description?.toLowerCase().includes("deadline")) {
    eventType = "deadline";
  } else if (signal.type === "dependency" || signal.type === "risk") {
    eventType = "deadline";
  } else if (signal.metadata?.category === "travel") {
    eventType = "trip";
  }

  return {
    externalId: `${signal.id}-event`,
    source: "openclaw",
    title: signal.title,
    description: signal.description,
    type: eventType,
    startAt: signal.deadline || new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString(),
    endAt: signal.deadline,
    projectName: projectId ? undefined : signal.projectHint,
    critical: signal.severity === "critical" || signal.severity === "high",
    url: signal.relatedEntities?.[0] ? `/projects/${signal.relatedEntities[0]}` : undefined,
  };
}

// ============================================================================
// Main Mapping Function
// ============================================================================

export function mapOpenClawSignal(signal: OpenClawSignal): OpenClawIngestResult {
  // Step 1: Link to project
  const projectLink = linkToProject({
    name: signal.projectHint || signal.title,
    tags: signal.metadata?.tags || [],
    content: `${signal.title} ${signal.description || ""}`,
  });

  const projectId = shouldAutoLink(projectLink) ? projectLink.projectId : undefined;

  // Step 2: Determine what entities to create
  const createBlocker = shouldCreateBlocker(signal);
  const createAction = shouldCreateAction(signal);
  const createTimeline = shouldCreateTimelineEvent(signal);

  // Step 3: Build entities
  const result: OpenClawIngestResult = {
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
// Batch Processing
// ============================================================================

export interface OpenClawBatchResult {
  signals: OpenClawSignal[];
  ingested: OpenClawIngestResult[];
  blockers: RawBlocker[];
  actionItems: RawActionItem[];
  timelineEvents: RawTimelineEvent[];
  summary: {
    total: number;
    blockersCreated: number;
    actionsCreated: number;
    eventsCreated: number;
    withProjectLink: number;
    autoApplied: number;
    needsReview: number;
  };
}

export function processOpenClawBatch(signals: OpenClawSignal[]): OpenClawBatchResult {
  const ingested: OpenClawIngestResult[] = [];
  const blockers: RawBlocker[] = [];
  const actionItems: RawActionItem[] = [];
  const timelineEvents: RawTimelineEvent[] = [];

  let withProjectLink = 0;
  let autoApplied = 0;

  for (const signal of signals) {
    const result = mapOpenClawSignal(signal);
    ingested.push(result);

    if (result.blocker) blockers.push(result.blocker);
    if (result.actionItem) actionItems.push(result.actionItem);
    if (result.timelineEvent) timelineEvents.push(result.timelineEvent);

    if (result.projectId) withProjectLink++;
    if (result.autoApplied) autoApplied++;
  }

  return {
    signals,
    ingested,
    blockers,
    actionItems,
    timelineEvents,
    summary: {
      total: signals.length,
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
// Enrichment Function (for enhanced display)
// ============================================================================

export function enrichOpenClawSignal(signal: OpenClawSignal): EnrichedOpenClawSignal {
  const projectLink = linkToProject({
    name: signal.projectHint || signal.title,
    tags: signal.metadata?.tags || [],
    content: `${signal.title} ${signal.description || ""}`,
  });

  return {
    ...signal,
    projectLink,
    inferredCategory: inferCategory(signal),
    shouldCreateBlocker: shouldCreateBlocker(signal),
    shouldCreateAction: shouldCreateAction(signal),
    shouldCreateTimelineEvent: shouldCreateTimelineEvent(signal),
    priority: mapSeverityToPriority(signal.severity, signal.type),
  };
}

// ============================================================================
// Export Types
// ============================================================================

export type { RawBlocker, RawActionItem, RawTimelineEvent } from "../types";
