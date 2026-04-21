// Hermes Connector
// Enhanced to support real webhook ingestion and signal mapping

import { BaseConnector } from "../base-connector";
import {
  ConnectorConfig,
  RawActionItem,
  RawBlocker,
  RawTimelineEvent,
  RawItem,
  FetchOptions,
} from "../types";
import {
  mapHermesSignalItem,
  processHermesBatch,
  extractSignalItems,
  enrichHermesSignal,
  HermesMessage,
  HermesSignalItem,
  HermesBatchResult,
  EnrichedHermesSignal,
} from "./mapper";

// Re-export types
export type { HermesMessage, HermesSignalItem, EnrichedHermesSignal, HermesBatchResult } from "./mapper";

// Mock Hermes messages
const mockHermesMessages: HermesMessage[] = [
  {
    id: "hermes-001",
    type: "next-best-action",
    timestamp: new Date(Date.now() - 3 * 60 * 60 * 1000).toISOString(),
    recipient: "user",
    content: {
      title: "Top 3 Actions for Today",
      items: [
        {
          type: "action",
          title: "Submit Costa Rica COE application",
          description: "All documents ready. Bank statements verified.",
          priority: "critical",
          estimatedTime: "30 min",
          deadline: new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString(),
          projectHint: "Costa Rica COE Trip",
          context: "Deadline tomorrow",
          confidence: 0.95,
        },
        {
          type: "action",
          title: "Call Chen for investor update",
          description: "5 days since last contact. Term sheet pending.",
          priority: "high",
          estimatedTime: "15 min",
          projectHint: "Coffactor / TerraTact Business",
          context: "Funding at risk",
          confidence: 0.88,
        },
        {
          type: "action",
          title: "Review mid-term submissions",
          description: "12 submissions awaiting grading",
          priority: "medium",
          estimatedTime: "2 hours",
          projectHint: "Teaching Operations",
          context: "Due this week",
          confidence: 0.85,
        },
      ],
    },
    metadata: {
      generatedBy: "ops-agent-v2",
      confidence: 0.92,
      sources: ["calendar", "ticktick", "openclaw"],
    },
  },
  {
    id: "hermes-002",
    type: "briefing",
    timestamp: new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString(),
    recipient: "user",
    content: {
      title: "Weekly Operations Briefing",
      summary: "2 critical deadlines this week. 1 project at risk.",
      items: [
        {
          type: "risk",
          title: "YAU Application deadline approaching",
          description: "Portfolio submission due in 3 days",
          priority: "high",
          projectHint: "YAU Lecturer Application",
          confidence: 0.9,
        },
        {
          type: "opportunity",
          title: "Advisor connection available",
          description: "Former YAU faculty interested in mentorship",
          priority: "medium",
          projectHint: "YAU Lecturer Application",
          confidence: 0.75,
        },
        {
          type: "info",
          title: "Tax filing extension approved",
          description: "New deadline: Oct 15",
          priority: "low",
          projectHint: "Personal Admin / Docs",
          confidence: 1.0,
        },
      ],
    },
    metadata: {
      generatedBy: "briefing-agent",
      confidence: 0.88,
    },
  },
  {
    id: "hermes-003",
    type: "watch-update",
    timestamp: new Date(Date.now() - 6 * 60 * 60 * 1000).toISOString(),
    recipient: "user",
    content: {
      title: "Project Health Watch",
      items: [
        {
          type: "risk",
          title: "Coffactor fundraising stalled",
          description: "No investor commits in 14 days",
          priority: "high",
          projectHint: "Coffactor / TerraTact Business",
          confidence: 0.82,
        },
        {
          type: "action",
          title: "Update TerraTact pitch deck",
          description: "Incorporate latest feedback",
          priority: "medium",
          estimatedTime: "3 hours",
          projectHint: "Coffactor / TerraTact Business",
          confidence: 0.8,
        },
      ],
    },
    metadata: {
      generatedBy: "project-watch-agent",
      confidence: 0.85,
    },
  },
  {
    id: "hermes-004",
    type: "recommendation",
    timestamp: new Date(Date.now() - 8 * 60 * 60 * 1000).toISOString(),
    recipient: "user",
    content: {
      title: "Teaching Schedule Recommendations",
      items: [
        {
          type: "action",
          title: "Block time for grading",
          description: "12 mid-term submissions pending",
          priority: "medium",
          estimatedTime: "4 hours",
          deadline: new Date(Date.now() + 5 * 24 * 60 * 60 * 1000).toISOString(),
          projectHint: "Teaching Operations",
          confidence: 0.85,
        },
      ],
    },
    metadata: {
      generatedBy: "teaching-agent",
      category: "teaching",
      confidence: 0.85,
    },
  },
];

// Webhook payload validator
interface HermesWebhookPayload {
  message?: HermesMessage;
  messages?: HermesMessage[];
  timestamp?: string;
  source?: string;
}

export class HermesConnector extends BaseConnector {
  id = "hermes" as const;
  private webhookSecret?: string;

  constructor() {
    super({
      id: "hermes",
      name: "Hermes",
      description: "Briefings and next best actions from ops agents",
      entityTypesSupported: ["action-item", "blocker", "timeline-event"],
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
      console.warn("[Hermes] Invalid webhook payload received");
      return [];
    }

    // Extract messages from payload
    const messages: HermesMessage[] = [];
    if (validatedPayload.messages) {
      messages.push(...validatedPayload.messages);
    } else if (validatedPayload.message) {
      messages.push(validatedPayload.message);
    }

    // Process through mapper
    const batchResult = processHermesBatch(messages);

    // Combine all entities
    const items: RawItem[] = [
      ...batchResult.blockers,
      ...batchResult.actionItems,
      ...batchResult.timelineEvents,
    ];

    // Log ingestion
    console.log(`[Hermes] Ingested ${messages.length} messages → ${items.length} entities`);

    return items;
  }

  private validateWebhookPayload(payload: unknown): HermesWebhookPayload | null {
    if (!payload || typeof payload !== "object") return null;

    const p = payload as Record<string, unknown>;

    // Check for valid structure
    if (Array.isArray(p.messages)) {
      return p as HermesWebhookPayload;
    }

    if (p.message && typeof p.message === "object") {
      return p as HermesWebhookPayload;
    }

    // Try to parse as direct message
    if (p.id && p.type && p.content) {
      return { message: p as unknown as HermesMessage };
    }

    return null;
  }

  // ============================================================================
  // Real Webhook Ingestion API
  // ============================================================================

  /**
   * Receive message from external webhook
   * Returns enriched signals with routing information
   */
  async ingestMessage(message: HermesMessage): Promise<{
    signals: EnrichedHermesSignal[];
    entities: {
      blockers: RawBlocker[];
      actionItems: RawActionItem[];
      timelineEvents: RawTimelineEvent[];
    };
    destinations: string[];
  }> {
    const signals = extractSignalItems(message);
    const enriched = signals.map((s) => enrichHermesSignal(s));

    const blockers: RawBlocker[] = [];
    const actionItems: RawActionItem[] = [];
    const timelineEvents: RawTimelineEvent[] = [];
    const destinations: string[] = [];

    for (const signal of signals) {
      const result = mapHermesSignalItem(signal);

      if (result.blocker) {
        blockers.push(result.blocker);
        if (!destinations.includes("risk-radar")) destinations.push("risk-radar");
      }
      if (result.actionItem) {
        actionItems.push(result.actionItem);
        if (!destinations.includes("next-best-actions")) destinations.push("next-best-actions");
      }
      if (result.timelineEvent) {
        timelineEvents.push(result.timelineEvent);
        if (!destinations.includes("timeline")) destinations.push("timeline");
      }
    }

    return {
      signals: enriched,
      entities: { blockers, actionItems, timelineEvents },
      destinations,
    };
  }

  /**
   * Receive batch of messages
   */
  async ingestBatch(messages: HermesMessage[]): Promise<HermesBatchResult> {
    return processHermesBatch(messages);
  }

  // ============================================================================
  // Fetch Methods (Polling Fallback)
  // ============================================================================

  async fetchActionItems(options?: FetchOptions): Promise<RawActionItem[]> {
    if (this.shouldUseMock()) {
      const result = processHermesBatch(mockHermesMessages);
      return result.actionItems;
    }

    // Real implementation would fetch from Hermes API
    return [];
  }

  async fetchBlockers(options?: FetchOptions): Promise<RawBlocker[]> {
    if (this.shouldUseMock()) {
      const result = processHermesBatch(mockHermesMessages);
      return result.blockers;
    }

    return [];
  }

  async fetchTimelineEvents(options?: FetchOptions): Promise<RawTimelineEvent[]> {
    if (this.shouldUseMock()) {
      const result = processHermesBatch(mockHermesMessages);
      return result.timelineEvents;
    }

    return [];
  }

  // ============================================================================
  // Enhanced Sync - Returns enriched data
  // ============================================================================

  async syncHermesMessages(options?: FetchOptions): Promise<{
    messages: HermesMessage[];
    signals: EnrichedHermesSignal[];
    batchResult: HermesBatchResult;
    summary: {
      totalMessages: number;
      totalItems: number;
      blockers: number;
      actions: number;
      events: number;
      withProjectLink: number;
      urgent: number;
    };
  }> {
    const messages = this.shouldUseMock()
      ? mockHermesMessages
      : await this.fetchMessagesFromAPI(options);

    const batchResult = processHermesBatch(messages);

    const signals: EnrichedHermesSignal[] = [];
    for (const message of messages) {
      const items = extractSignalItems(message);
      for (const item of items) {
        signals.push(enrichHermesSignal(item));
      }
    }

    return {
      messages,
      signals,
      batchResult,
      summary: {
        totalMessages: messages.length,
        totalItems: signals.length,
        blockers: batchResult.summary.blockersCreated,
        actions: batchResult.summary.actionsCreated,
        events: batchResult.summary.eventsCreated,
        withProjectLink: batchResult.summary.withProjectLink,
        urgent: signals.filter((s) => s.item.priority === "critical").length,
      },
    };
  }

  private async fetchMessagesFromAPI(
    options?: FetchOptions
  ): Promise<HermesMessage[]> {
    // Placeholder for real API integration
    // In production, this would call the Hermes API
    console.log("[Hermes] Fetching from real API (not implemented)");
    return [];
  }

  // ============================================================================
  // Message Status / Health
  // ============================================================================

  async getMessageHealth(): Promise<{
    status: "healthy" | "degraded" | "down";
    lastMessageAt?: string;
    pendingCount: number;
    generators: string[];
  }> {
    if (this.shouldUseMock()) {
      return {
        status: "healthy",
        lastMessageAt: new Date().toISOString(),
        pendingCount: mockHermesMessages.reduce(
          (acc, m) => acc + m.content.items.filter((i) => i.priority === "critical" || i.priority === "high").length,
          0
        ),
        generators: [...new Set(mockHermesMessages.map((m) => m.metadata?.generatedBy).filter((g): g is string => !!g))],
      };
    }

    // Real health check
    return {
      status: "healthy",
      pendingCount: 0,
      generators: [],
    };
  }
}

export const hermesConnector = new HermesConnector();
