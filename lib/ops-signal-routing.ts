// Personal Ops Dashboard - Ops Signal-to-Action Bridge
// Routes OpenClaw / Hermes signals to appropriate dashboard components

import type { OpenClawSignal } from "@/integrations/openclaw/mapper";
import type { HermesSignalItem } from "@/integrations/hermes/mapper";
import type {
  Blocker,
  ActionItem,
  TimelineEvent,
} from "@/types/dashboard";

// ============================================================================
// Signal Types
// ============================================================================

export type OpsSignalSource = "openclaw" | "hermes";

export type OpsSignalType =
  | "alert"        // Immediate attention required
  | "risk"         // Potential issue detected
  | "opportunity"  // Positive action opportunity
  | "suggestion"   // Recommended next step
  | "watch"        // Monitoring update
  | "briefing"     // Daily/weekly summary
  | "dependency"   // Cross-project dependency
  | "deadline";    // Timeline event

export type SignalSeverity = "low" | "medium" | "high" | "critical";

export type SignalDestination =
  | "risk-radar"           // High severity → Risk Radar
  | "next-best-actions"      // Recommendations → Next Best Actions
  | "briefing-panel"         // Summaries → Briefing Panel
  | "project-drawer"         // Blockers → Project Details Drawer
  | "timeline"               // Deadlines → Timeline
  | "action-queue"           // Normal priority → Action Queue
  | "ops-signals-panel"      // Everything → Ops Signals Panel (display only)
  | "needs-review";          // Low confidence → Manual Review

// ============================================================================
// Unified Ops Signal Interface
// ============================================================================

export interface UnifiedOpsSignal {
  id: string;
  source: OpsSignalSource;
  signalType: OpsSignalType;
  severity: SignalSeverity;
  title: string;
  description?: string;
  projectId?: string;
  projectConfidence?: number;
  timestamp: string;
  suggestedAction?: string;
  estimatedTime?: string;
  deadline?: string;
  generatedBy?: string;
  confidence: number; // Routing confidence
  metadata?: {
    originalPayload?: unknown;
    tags?: string[];
    category?: "travel" | "business" | "teaching" | "ops" | "personal";
    [key: string]: unknown;
  };
}

// ============================================================================
// Routing Decision
// ============================================================================

export interface SignalRoutingDecision {
  signal: UnifiedOpsSignal;
  destinations: SignalDestination[];
  primaryDestination: SignalDestination;
  autoApply: boolean;
  priority: 1 | 2 | 3; // 1 = highest
  reason: string;
  suggestedBlocker?: Partial<Blocker>;
  suggestedActionItem?: Partial<ActionItem>;
  suggestedTimelineEvent?: Partial<TimelineEvent>;
}

// ============================================================================
// Routing Rules Engine
// ============================================================================

/**
 * Evaluate routing rules for an ops signal
 * Pure rule-based (no LLM)
 */
export function evaluateSignalRouting(signal: UnifiedOpsSignal): SignalRoutingDecision {
  const destinations: SignalDestination[] = ["ops-signals-panel"];
  let primaryDestination: SignalDestination = "ops-signals-panel";
  let autoApply = false;
  let priority: 1 | 2 | 3 = 2;
  let reason = "";

  // Rule 1: Critical severity → Risk Radar + Project Drawer
  if (signal.severity === "critical") {
    destinations.push("risk-radar", "project-drawer");
    primaryDestination = "risk-radar";
    priority = 1;
    autoApply = signal.projectConfidence ? signal.projectConfidence >= 0.8 : false;
    reason = `Critical severity ${signal.signalType} requires immediate attention`;

    // Also suggest a blocker
    const suggestedBlocker: Partial<Blocker> = {
      title: signal.title,
      severity: "high",
      projectId: signal.projectId,
      suggestedNextAction: signal.suggestedAction,
      resolved: false,
    };

    return {
      signal,
      destinations,
      primaryDestination,
      autoApply,
      priority,
      reason,
      suggestedBlocker,
    };
  }

  // Rule 2: High severity risk/alert → Risk Radar
  if (signal.severity === "high" && (signal.signalType === "risk" || signal.signalType === "alert")) {
    destinations.push("risk-radar", "project-drawer");
    primaryDestination = "risk-radar";
    priority = 1;
    autoApply = signal.projectConfidence ? signal.projectConfidence >= 0.85 : false;
    reason = `High severity ${signal.signalType} flagged for risk monitoring`;

    return {
      signal,
      destinations,
      primaryDestination,
      autoApply,
      priority,
      reason,
      suggestedBlocker: {
        title: signal.title,
        severity: "high",
        projectId: signal.projectId,
        suggestedNextAction: signal.suggestedAction,
        resolved: false,
      },
    };
  }

  // Rule 3: Opportunity/Suggestion with high confidence → Next Best Actions
  if ((signal.signalType === "opportunity" || signal.signalType === "suggestion") &&
      (signal.projectConfidence ? signal.projectConfidence >= 0.7 : false)) {
    destinations.push("next-best-actions");
    primaryDestination = "next-best-actions";
    priority = 2;
    autoApply = signal.severity !== "low";
    reason = `High-confidence ${signal.signalType} recommendation from ${signal.source}`;

    return {
      signal,
      destinations,
      primaryDestination,
      autoApply,
      priority,
      reason,
      suggestedActionItem: {
        title: signal.suggestedAction || signal.title,
        priority,
        status: "todo",
        linkedProjectId: signal.projectId,
        note: signal.description,
      },
    };
  }

  // Rule 4: Briefing → Briefing Panel
  if (signal.signalType === "briefing") {
    destinations.push("briefing-panel");
    primaryDestination = "briefing-panel";
    priority = 2;
    autoApply = true; // Briefings are display-only
    reason = `Briefing content aggregated to briefing panel`;

    return {
      signal,
      destinations,
      primaryDestination,
      autoApply,
      priority,
      reason,
    };
  }

  // Rule 5: Deadline → Timeline
  if (signal.signalType === "deadline" || signal.deadline) {
    destinations.push("timeline");
    primaryDestination = "timeline";
    priority = signal.severity === "high" ? 1 : 2;
    autoApply = true;
    reason = `Timeline event created from ${signal.signalType} signal`;

    return {
      signal,
      destinations,
      primaryDestination,
      autoApply,
      priority,
      reason,
      suggestedTimelineEvent: {
        title: signal.title,
        type: signal.metadata?.category === "travel" ? "trip" : "deadline",
        startAt: signal.deadline || signal.timestamp,
        linkedProjectId: signal.projectId,
        critical: signal.severity === "high",
      },
    };
  }

  // Rule 6: Dependency → Project Drawer
  if (signal.signalType === "dependency") {
    destinations.push("project-drawer");
    primaryDestination = "project-drawer";
    priority = 2;
    autoApply = false; // Dependencies need review
    reason = `Cross-project dependency requires manual verification`;

    return {
      signal,
      destinations,
      primaryDestination,
      autoApply,
      priority,
      reason,
      suggestedBlocker: {
        title: `Dependency: ${signal.title}`,
        severity: "medium",
        projectId: signal.projectId,
        suggestedNextAction: signal.suggestedAction,
        resolved: false,
      },
    };
  }

  // Rule 7: Watch updates with project link
  if (signal.signalType === "watch" && signal.projectId) {
    destinations.push("project-drawer");
    primaryDestination = "project-drawer";
    priority = 3;
    autoApply = true; // Watch updates are informational
    reason = `Project health watch update`;

    return {
      signal,
      destinations,
      primaryDestination,
      autoApply,
      priority,
      reason,
    };
  }

  // Rule 8: Low confidence or low severity → Needs Review
  if ((signal.projectConfidence ? signal.projectConfidence < 0.5 : true) || signal.severity === "low") {
    destinations.push("needs-review");
    primaryDestination = "needs-review";
    priority = 3;
    autoApply = false;
    reason = `Low confidence (${Math.round((signal.projectConfidence || 0) * 100)}%) or low severity - requires review`;

    return {
      signal,
      destinations,
      primaryDestination,
      autoApply,
      priority,
      reason,
    };
  }

  // Default: Action Queue
  destinations.push("action-queue");
  primaryDestination = "action-queue";
  priority = 2;
  autoApply = signal.projectConfidence ? signal.projectConfidence >= 0.7 : false;
  reason = `Standard action item from ${signal.source}`;

  return {
    signal,
    destinations,
    primaryDestination,
    autoApply,
    priority,
    reason,
    suggestedActionItem: {
      title: signal.suggestedAction || signal.title,
      priority,
      status: "todo",
      linkedProjectId: signal.projectId,
      note: signal.description,
    },
  };
}

// ============================================================================
// Signal Converters (from source-specific to unified)
// ============================================================================

export function convertOpenClawSignal(signal: OpenClawSignal): UnifiedOpsSignal {
  return {
    id: signal.id,
    source: "openclaw",
    signalType: signal.type,
    severity: signal.severity,
    title: signal.title,
    description: signal.description,
    projectId: signal.projectHint, // Will be resolved by mapper
    timestamp: signal.timestamp,
    suggestedAction: signal.suggestedAction,
    generatedBy: signal.source, // The agent/flow name
    confidence: signal.metadata?.confidence || 0.7,
    metadata: {
      originalPayload: signal,
      tags: signal.metadata ? Object.keys(signal.metadata) : [],
      category: signal.metadata?.category,
    },
  };
}

export function convertHermesSignal(signal: HermesSignalItem): UnifiedOpsSignal {
  const { item } = signal;

  // Map Hermes item type to unified signal type
  let signalType: OpsSignalType = "suggestion";
  switch (item.type) {
    case "action":
      signalType = "suggestion";
      break;
    case "risk":
      signalType = "risk";
      break;
    case "opportunity":
      signalType = "opportunity";
      break;
    case "deadline":
      signalType = "deadline";
      break;
    case "dependency":
      signalType = "dependency";
      break;
    case "info":
    default:
      signalType = signal.messageType === "briefing" ? "briefing" : "watch";
  }

  // Map Hermes message type to severity
  let severity: SignalSeverity = "medium";
  switch (item.priority) {
    case "critical":
      severity = "critical";
      break;
    case "high":
      severity = "high";
      break;
    case "medium":
      severity = "medium";
      break;
    case "low":
      severity = "low";
      break;
  }

  // Hermes briefings are always low severity display items
  if (signal.messageType === "briefing") {
    severity = "low";
  }

  return {
    id: `${signal.messageId}-${signal.itemIndex}`,
    source: "hermes",
    signalType,
    severity,
    title: item.title,
    description: item.description,
    projectId: item.projectHint, // Will be resolved by mapper
    projectConfidence: item.confidence,
    timestamp: signal.timestamp,
    suggestedAction: item.suggestedAction || item.title,
    estimatedTime: item.estimatedTime,
    deadline: item.deadline,
    generatedBy: signal.generatedBy,
    confidence: item.confidence || signal.metadata?.confidence || 0.7,
    metadata: {
      originalPayload: signal,
      tags: signal.metadata?.tags,
      category: signal.metadata?.category,
    },
  };
}

// ============================================================================
// Batch Processing
// ============================================================================

export interface SignalRoutingBatchResult {
  signals: UnifiedOpsSignal[];
  decisions: SignalRoutingDecision[];
  byDestination: Record<SignalDestination, SignalRoutingDecision[]>;
  summary: {
    total: number;
    toRiskRadar: number;
    toNextBestActions: number;
    toBriefingPanel: number;
    toProjectDrawer: number;
    toTimeline: number;
    toActionQueue: number;
    toNeedsReview: number;
    autoApplied: number;
  };
}

export function routeSignalBatch(signals: UnifiedOpsSignal[]): SignalRoutingBatchResult {
  const decisions: SignalRoutingDecision[] = [];
  const byDestination: Record<SignalDestination, SignalRoutingDecision[]> = {
    "risk-radar": [],
    "next-best-actions": [],
    "briefing-panel": [],
    "project-drawer": [],
    "timeline": [],
    "action-queue": [],
    "ops-signals-panel": [],
    "needs-review": [],
  };

  let autoApplied = 0;

  for (const signal of signals) {
    const decision = evaluateSignalRouting(signal);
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
    signals,
    decisions,
    byDestination,
    summary: {
      total: signals.length,
      toRiskRadar: byDestination["risk-radar"].length,
      toNextBestActions: byDestination["next-best-actions"].length,
      toBriefingPanel: byDestination["briefing-panel"].length,
      toProjectDrawer: byDestination["project-drawer"].length,
      toTimeline: byDestination["timeline"].length,
      toActionQueue: byDestination["action-queue"].length,
      toNeedsReview: byDestination["needs-review"].length,
      autoApplied,
    },
  };
}

// ============================================================================
// Filter Utilities
// ============================================================================

export function filterOpsSignals(
  signals: UnifiedOpsSignal[],
  filter: {
    sources?: OpsSignalSource[];
    types?: OpsSignalType[];
    severities?: SignalSeverity[];
    categories?: ("travel" | "business" | "teaching" | "ops" | "personal")[];
    projectId?: string;
    since?: string;
  }
): UnifiedOpsSignal[] {
  return signals.filter((signal) => {
    if (filter.sources?.length && !filter.sources.includes(signal.source)) return false;
    if (filter.types?.length && !filter.types.includes(signal.signalType)) return false;
    if (filter.severities?.length && !filter.severities.includes(signal.severity)) return false;
    if (filter.categories?.length && !filter.categories.includes(signal.metadata?.category as any)) return false;
    if (filter.projectId && signal.projectId !== filter.projectId) return false;
    if (filter.since && new Date(signal.timestamp) < new Date(filter.since)) return false;
    return true;
  });
}

// ============================================================================
// Export Summary
// ============================================================================

export function getSignalRoutingSummary(): {
  ruleCount: number;
  destinations: SignalDestination[];
  sourceTypes: OpsSignalSource[];
  autoRate: string;
} {
  return {
    ruleCount: 8,
    destinations: [
      "risk-radar",
      "next-best-actions",
      "briefing-panel",
      "project-drawer",
      "timeline",
      "action-queue",
      "ops-signals-panel",
      "needs-review",
    ],
    sourceTypes: ["openclaw", "hermes"],
    autoRate: "~50%", // Based on confidence thresholds
  };
}
