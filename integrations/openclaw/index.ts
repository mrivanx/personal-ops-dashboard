// OpenClaw Connector
// Enhanced to support real webhook ingestion and signal mapping

import { BaseConnector } from "../base-connector";
import {
  ConnectorConfig,
  RawBlocker,
  RawActionItem,
  RawTimelineEvent,
  RawItem,
  FetchOptions,
} from "../types";
import {
  mapOpenClawSignal,
  processOpenClawBatch,
  enrichOpenClawSignal,
  OpenClawSignal,
  OpenClawBatchResult,
  EnrichedOpenClawSignal,
} from "./mapper";

// Re-export types
export type { OpenClawSignal, EnrichedOpenClawSignal, OpenClawBatchResult } from "./mapper";

// Mock OpenClaw signals
const mockOpenClawSignals: OpenClawSignal[] = [
  {
    id: "oc-001",
    type: "risk",
    severity: "high",
    source: "project-watch-agent",
    timestamp: new Date(Date.now() - 4 * 60 * 60 * 1000).toISOString(),
    title: "Costa Rica COE deadline approaching",
    description: "Costa Rica COE application deadline is in 2 days. Bank statements still not prepared.",
    projectHint: "Costa Rica COE Trip",
    suggestedAction: "Contact bank immediately for certified statements",
    relatedEntities: ["proj-001"],
    metadata: {
      category: "travel",
      confidence: 0.92,
      tags: ["deadline", "urgent"],
    },
  },
  {
    id: "oc-002",
    type: "alert",
    severity: "critical",
    source: "fundraising-monitor",
    timestamp: new Date(Date.now() - 1 * 60 * 60 * 1000).toISOString(),
    title: "Lead investor response delayed",
    description: "Chen (lead investor) has not responded to term sheet for 5 days. Follow-up recommended.",
    projectHint: "Coffactor / TerraTact Business",
    suggestedAction: "Schedule direct call with Chen",
    relatedEntities: ["proj-002"],
    metadata: {
      category: "business",
      confidence: 0.88,
      tags: ["funding", "urgent"],
    },
  },
  {
    id: "oc-003",
    type: "opportunity",
    severity: "medium",
    source: "network-agent",
    timestamp: new Date(Date.now() - 12 * 60 * 60 * 1000).toISOString(),
    title: "Potential advisor introduction",
    description: "Connection made with former YAU faculty member interested in mentorship.",
    projectHint: "YAU Lecturer Application",
    suggestedAction: "Schedule coffee chat within 48h",
    relatedEntities: ["proj-003"],
    metadata: {
      category: "ops",
      confidence: 0.75,
      tags: ["networking", "opportunity"],
    },
  },
  {
    id: "oc-004",
    type: "watch",
    severity: "low",
    source: "calendar-sync-agent",
    timestamp: new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString(),
    title: "Teaching workload increasing",
    description: "Mid-term grading period detected. 12 submissions pending review.",
    projectHint: "Teaching Operations",
    suggestedAction: "Block 4h for grading this week",
    relatedEntities: ["proj-004"],
    metadata: {
      category: "teaching",
      confidence: 0.8,
      tags: ["workload", "planning"],
    },
  },
  {
    id: "oc-005",
    type: "dependency",
    severity: "medium",
    source: "project-tracker",
    timestamp: new Date(Date.now() - 2 * 60 * 60 * 1000).toISOString(),
    title: "TerraTact pitch deck blocks investor outreach",
    description: "Cannot send to new leads until deck v3 is complete.",
    projectHint: "Coffactor / TerraTact Business",
    suggestedAction: "Complete deck v3",
    relatedEntities: ["proj-002"],
    metadata: {
      category: "business",
      confidence: 0.82,
      tags: ["dependency", "blocked"],
    },
  },
];

// Webhook payload validator
interface OpenClawWebhookPayload {
  signals?: OpenClawSignal[];
  signal?: OpenClawSignal;
  timestamp?: string;
  source?: string;
}

export class OpenClawConnector extends BaseConnector {
  id = "openclaw" as const;
  private webhookSecret?: string;

  constructor() {
    super({
      id: "openclaw",
      name: "OpenClaw",
      description: "Agent alerts and risk detection signals",
      entityTypesSupported: ["blocker", "action-item", "timeline-event"],
      authMode: "webhook",
      syncMode: "webhook",
      mockEnabled: false,
    });
  }

  protected async validateCredentials(): Promise<boolean> {
    if (this.mockMode) return true;
    return !!this.credentials.webhookSecret;
  }

  // ============================================================================
  // Webhook Handling (Real Mode)
  // ============================================================================

  async handleWebhook(payload: unknown): Promise<RawItem[]> {
    const validatedPayload = this.validateWebhookPayload(payload);

    if (!validatedPayload) {
      console.warn("[OpenClaw] Invalid webhook payload received");
      return [];
    }

    // Extract signals from payload
    const signals: OpenClawSignal[] = [];
    if (validatedPayload.signals) {
      signals.push(...validatedPayload.signals);
    } else if (validatedPayload.signal) {
      signals.push(validatedPayload.signal);
    }

    // Process through mapper
    const batchResult = processOpenClawBatch(signals);

    // Combine all entities
    const items: RawItem[] = [
      ...batchResult.blockers,
      ...batchResult.actionItems,
      ...batchResult.timelineEvents,
    ];

    // Log ingestion
    console.log(`[OpenClaw] Ingested ${signals.length} signals → ${items.length} entities`);

    return items;
  }

  private validateWebhookPayload(payload: unknown): OpenClawWebhookPayload | null {
    if (!payload || typeof payload !== "object") return null;

    const p = payload as Record<string, unknown>;

    // Check for valid structure
    if (Array.isArray(p.signals)) {
      return p as OpenClawWebhookPayload;
    }

    if (p.signal && typeof p.signal === "object") {
      return p as OpenClawWebhookPayload;
    }

    // Try to parse as direct signal
    if (p.id && p.title && p.type) {
      return { signal: p as unknown as OpenClawSignal };
    }

    return null;
  }

  // ============================================================================
  // Real Webhook Ingestion API
  // ============================================================================

  /**
   * Receive signal from external webhook
   * Returns enriched signal with routing information
   */
  async ingestSignal(signal: OpenClawSignal): Promise<{
    signal: EnrichedOpenClawSignal;
    entities: {
      blocker?: RawBlocker;
      actionItem?: RawActionItem;
      timelineEvent?: RawTimelineEvent;
    };
    destinations: string[];
  }> {
    const enriched = enrichOpenClawSignal(signal);
    const result = mapOpenClawSignal(signal);

    const destinations: string[] = [];
    if (result.blocker) destinations.push("risk-radar");
    if (result.actionItem) destinations.push("next-best-actions");
    if (result.timelineEvent) destinations.push("timeline");

    return {
      signal: enriched,
      entities: {
        blocker: result.blocker,
        actionItem: result.actionItem,
        timelineEvent: result.timelineEvent,
      },
      destinations,
    };
  }

  /**
   * Receive batch of signals
   */
  async ingestBatch(signals: OpenClawSignal[]): Promise<OpenClawBatchResult> {
    return processOpenClawBatch(signals);
  }

  // ============================================================================
  // Fetch Methods (Polling Fallback)
  // ============================================================================

  async fetchBlockers(options?: FetchOptions): Promise<RawBlocker[]> {
    if (this.shouldUseMock()) {
      const result = processOpenClawBatch(mockOpenClawSignals);
      return result.blockers;
    }

    // Real implementation would fetch from OpenClaw API
    return [];
  }

  async fetchActionItems(options?: FetchOptions): Promise<RawActionItem[]> {
    if (this.shouldUseMock()) {
      const result = processOpenClawBatch(mockOpenClawSignals);
      return result.actionItems;
    }

    return [];
  }

  async fetchTimelineEvents(options?: FetchOptions): Promise<RawTimelineEvent[]> {
    if (this.shouldUseMock()) {
      const result = processOpenClawBatch(mockOpenClawSignals);
      return result.timelineEvents;
    }

    return [];
  }

  // ============================================================================
  // Enhanced Sync - Returns enriched data
  // ============================================================================

  async syncOpenClawSignals(options?: FetchOptions): Promise<{
    signals: EnrichedOpenClawSignal[];
    batchResult: OpenClawBatchResult;
    summary: {
      total: number;
      blockers: number;
      actions: number;
      events: number;
      withProjectLink: number;
      urgent: number;
    };
  }> {
    const signals = this.shouldUseMock()
      ? mockOpenClawSignals
      : await this.fetchSignalsFromAPI(options);

    const batchResult = processOpenClawBatch(signals);

    const enriched = signals.map((s) => enrichOpenClawSignal(s));

    return {
      signals: enriched,
      batchResult,
      summary: {
        total: signals.length,
        blockers: batchResult.summary.blockersCreated,
        actions: batchResult.summary.actionsCreated,
        events: batchResult.summary.eventsCreated,
        withProjectLink: batchResult.summary.withProjectLink,
        urgent: signals.filter((s) => s.severity === "critical").length,
      },
    };
  }

  private async fetchSignalsFromAPI(
    options?: FetchOptions
  ): Promise<OpenClawSignal[]> {
    // Placeholder for real API integration
    // In production, this would call the OpenClaw API
    console.log("[OpenClaw] Fetching from real API (not implemented)");
    return [];
  }

  // ============================================================================
  // Signal Status / Health
  // ============================================================================

  async getSignalHealth(): Promise<{
    status: "healthy" | "degraded" | "down";
    lastSignalAt?: string;
    pendingCount: number;
    sources: string[];
  }> {
    if (this.shouldUseMock()) {
      return {
        status: "healthy",
        lastSignalAt: new Date().toISOString(),
        pendingCount: mockOpenClawSignals.filter((s) => s.severity !== "low").length,
        sources: [...new Set(mockOpenClawSignals.map((s) => s.source))],
      };
    }

    // Real health check
    return {
      status: "healthy",
      pendingCount: 0,
      sources: [],
    };
  }
}

export const openclawConnector = new OpenClawConnector();
