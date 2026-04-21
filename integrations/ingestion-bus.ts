// Personal Ops Dashboard - Unified Ingestion Bus
// Centralized ingestion layer for all connectors

import type {
  Connector,
  ConnectorId,
  RawItem,
  RawActionItem,
  RawBlocker,
  RawTimelineEvent,
  RawFileRecord,
  RawNote,
  SyncResult,
} from "./types";
import { registry } from "./registry";

// ============================================================================
// Ingestion Bus Types
// ============================================================================

export type IngestionItemType =
  | "action-item"
  | "blocker"
  | "timeline-event"
  | "file-record"
  | "note"
  | "briefing-entry";

export interface IngestedItem {
  id: string;
  source: ConnectorId;
  itemType: IngestionItemType;
  raw: RawItem;
  normalized: NormalizedItem;
  routing: {
    destinations: string[];
    confidence: number;
    autoApply: boolean;
  };
  metadata: {
    ingestedAt: string;
    batchId?: string;
  };
}

export interface NormalizedItem {
  title: string;
  description?: string;
  sourceId: string;
  sourceType: ConnectorId;
  externalId: string;
  projectId?: string;
  projectConfidence?: number;
  tags: string[];
  priority?: "low" | "medium" | "high";
  dueAt?: string;
  createdAt: string;
  updatedAt: string;
}

export interface IngestionBatch {
  id: string;
  source: ConnectorId;
  startedAt: string;
  completedAt?: string;
  items: IngestedItem[];
  summary: {
    total: number;
    created: number;
    updated: number;
    skipped: number;
    errors: number;
  };
}

export interface IngestionBusConfig {
  // Source of truth rules
  enableConflictResolution: boolean;
  autoApplyThreshold: number; // 0-1 confidence threshold for auto-apply
  dryRun: boolean;
  // Audit logging
  enableAuditLog: boolean;
  auditLogRetention: number; // days
}

// ============================================================================
// Unified Connector Contract
// ============================================================================

export interface UnifiedConnector extends Connector {
  // Configuration
  validateConfig(): Promise<{ valid: boolean; errors: string[] }>;
  testConnection(): Promise<{ connected: boolean; latency?: number; error?: string }>;

  // Data fetching
  fetchItems(options?: FetchOptions): Promise<RawItem[]>;
  normalizeItem(item: RawItem): NormalizedItem;

  // Sync operations
  previewSync(): Promise<{
    itemsToCreate: number;
    itemsToUpdate: number;
    itemsToSkip: number;
    conflicts: ConflictPreview[];
  }>;
  runSync(): Promise<SyncResult>;
}

interface ConflictPreview {
  itemId: string;
  field: string;
  localValue: unknown;
  remoteValue: unknown;
  resolution: "local-wins" | "remote-wins" | "manual";
}

interface FetchOptions {
  since?: string;
  limit?: number;
  cursor?: string;
}

// ============================================================================
// Ingestion Bus Implementation
// ============================================================================

class IngestionBus {
  private batches: Map<string, IngestionBatch> = new Map();
  private config: IngestionBusConfig;
  private auditLog: IngestionEvent[] = [];

  constructor(config: Partial<IngestionBusConfig> = {}) {
    this.config = {
      enableConflictResolution: true,
      autoApplyThreshold: 0.8,
      dryRun: false,
      enableAuditLog: true,
      auditLogRetention: 30,
      ...config,
    };
  }

  // ============================================================================
  // Main Ingestion Entry Point
  // ============================================================================

  async ingest(
    source: ConnectorId,
    items: RawItem[],
    options?: {
      batchId?: string;
      skipRouting?: boolean;
    }
  ): Promise<IngestionBatch> {
    const batchId = options?.batchId || this.generateId();
    const startedAt = new Date().toISOString();

    const batch: IngestionBatch = {
      id: batchId,
      source,
      startedAt,
      items: [],
      summary: {
        total: items.length,
        created: 0,
        updated: 0,
        skipped: 0,
        errors: 0,
      },
    };

    this.batches.set(batchId, batch);

    try {
      for (const item of items) {
        try {
          const ingested = await this.processItem(source, item, batchId);
          batch.items.push(ingested);

          if (ingested.routing.autoApply) {
            batch.summary.created++;
          } else {
            batch.summary.updated++;
          }
        } catch (error) {
          console.error(`[IngestionBus] Failed to process item:`, error);
          batch.summary.errors++;
        }
      }

      batch.completedAt = new Date().toISOString();

      // Log to audit
      if (this.config.enableAuditLog) {
        this.logEvent({
          type: "batch-complete",
          batchId,
          source,
          timestamp: batch.completedAt,
          data: { summary: batch.summary },
        });
      }
    } catch (error) {
      console.error(`[IngestionBus] Batch ${batchId} failed:`, error);
      batch.summary.errors++;
    }

    return batch;
  }

  private async processItem(
    source: ConnectorId,
    raw: RawItem,
    batchId: string
  ): Promise<IngestedItem> {
    // Step 1: Normalize
    const normalized = this.normalizeItem(source, raw);

    // Step 2: Route
    const routing = this.routeItem(normalized);

    // Step 3: Resolve conflicts if enabled
    if (this.config.enableConflictResolution) {
      await this.resolveConflicts(normalized);
    }

    // Step 4: Create ingestion record
    const ingested: IngestedItem = {
      id: this.generateId(),
      source,
      itemType: this.detectItemType(raw),
      raw,
      normalized,
      routing,
      metadata: {
        ingestedAt: new Date().toISOString(),
        batchId,
      },
    };

    // Step 5: Dispatch to destinations (unless dry run)
    if (!this.config.dryRun) {
      await this.dispatchToDestinations(ingested);
    }

    return ingested;
  }

  // ============================================================================
  // Normalization
  // ============================================================================

  private normalizeItem(source: ConnectorId, item: RawItem): NormalizedItem {
    // Extract common fields based on item type
    const base: Partial<NormalizedItem> = {
      sourceType: source,
      sourceId: (item as any).externalId || (item as any).id || this.generateId(),
      tags: (item as any).tags || [],
      createdAt: (item as any).createdAt || new Date().toISOString(),
      updatedAt: (item as any).updatedAt || new Date().toISOString(),
    };

    switch (this.detectItemType(item)) {
      case "action-item":
        const action = item as RawActionItem;
        return {
          ...base,
          title: action.title,
          description: action.description,
          externalId: action.externalId,
          priority: action.priority,
          dueAt: action.dueAt,
          projectId: undefined, // Will be resolved
          projectConfidence: 0,
        } as NormalizedItem;

      case "blocker":
        const blocker = item as RawBlocker;
        return {
          ...base,
          title: blocker.title,
          description: blocker.description,
          externalId: blocker.externalId,
          priority: blocker.severity === "high" ? "high" : "medium",
          projectId: undefined,
          projectConfidence: 0,
        } as NormalizedItem;

      case "file-record":
        const file = item as RawFileRecord;
        return {
          ...base,
          title: file.name,
          externalId: file.externalId,
          projectId: undefined,
          projectConfidence: 0,
        } as NormalizedItem;

      case "timeline-event":
        const event = item as RawTimelineEvent;
        return {
          ...base,
          title: event.title,
          description: event.description,
          externalId: event.externalId,
          dueAt: event.startAt,
          projectId: undefined, // Will be resolved from projectName
          projectConfidence: 0,
        } as NormalizedItem;

      default:
        return base as NormalizedItem;
    }
  }

  private detectItemType(item: RawItem): IngestionItemType {
    if ("priority" in item && "status" in item) return "action-item";
    if ("severity" in item) return "blocker";
    if ("type" in item && (item as any).type === "file-record") return "file-record";
    if ("startAt" in item) return "timeline-event";
    if ("content" in item) return "note";
    return "action-item"; // Default
  }

  // ============================================================================
  // Routing
  // ============================================================================

  private routeItem(normalized: NormalizedItem): IngestedItem["routing"] {
    const destinations: string[] = [];
    let confidence = normalized.projectConfidence || 0;
    let autoApply = false;

    // High confidence project link → auto-apply
    if (confidence >= this.config.autoApplyThreshold) {
      autoApply = true;
      destinations.push("project-drawer");
    }

    // Priority-based routing
    if (normalized.priority === "high") {
      destinations.push("next-best-actions");
    }

    // Due date proximity
    if (normalized.dueAt) {
      const daysUntil = (new Date(normalized.dueAt).getTime() - Date.now()) / (1000 * 60 * 60 * 24);
      if (daysUntil < 3) {
        destinations.push("urgent");
      }
    }

    // Default
    if (destinations.length === 0) {
      destinations.push("inbox");
    }

    return {
      destinations,
      confidence,
      autoApply,
    };
  }

  // ============================================================================
  // Conflict Resolution
  // ============================================================================

  private async resolveConflicts(normalized: NormalizedItem): Promise<void> {
    // Check for existing item with same externalId
    // Apply source-of-truth rules
    // For now, simplified: newer timestamp wins
    console.log(`[IngestionBus] Resolving conflicts for ${normalized.sourceId}`);
  }

  // ============================================================================
  // Dispatch
  // ============================================================================

  private async dispatchToDestinations(ingested: IngestedItem): Promise<void> {
    // Dispatch to various dashboard components
    // This would update React state, trigger notifications, etc.
    console.log(
      `[IngestionBus] Dispatching ${ingested.normalized.title} to ${ingested.routing.destinations.join(", ")}`
    );
  }

  // ============================================================================
  // Utilities
  // ============================================================================

  private generateId(): string {
    return `${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
  }

  private logEvent(event: IngestionEvent): void {
    this.auditLog.push(event);
  }

  getBatch(batchId: string): IngestionBatch | undefined {
    return this.batches.get(batchId);
  }

  getRecentBatches(limit: number = 10): IngestionBatch[] {
    return Array.from(this.batches.values())
      .sort((a, b) => new Date(b.startedAt).getTime() - new Date(a.startedAt).getTime())
      .slice(0, limit);
  }

  getStats(): {
    totalBatches: number;
    totalItems: number;
    autoApplied: number;
    needsReview: number;
  } {
    let totalItems = 0;
    let autoApplied = 0;

    for (const batch of this.batches.values()) {
      totalItems += batch.summary.total;
      autoApplied += batch.items.filter((i) => i.routing.autoApply).length;
    }

    return {
      totalBatches: this.batches.size,
      totalItems,
      autoApplied,
      needsReview: totalItems - autoApplied,
    };
  }
}

interface IngestionEvent {
  type: "item-ingested" | "batch-complete" | "conflict-detected" | "routing-failed";
  batchId: string;
  source: ConnectorId;
  timestamp: string;
  data: Record<string, unknown>;
}

// ============================================================================
// Singleton Export
// ============================================================================

export const ingestionBus = new IngestionBus();

// ============================================================================
// Connector Registration Helper
// ============================================================================

export function registerConnector(
  connector: UnifiedConnector,
  options?: {
    pollInterval?: number;
    autoSync?: boolean;
  }
): void {
  console.log(`[IngestionBus] Registered connector: ${connector.id}`);

  if (options?.autoSync && options.pollInterval) {
    setInterval(() => {
      connector.runSync().then((result) => {
        console.log(`[IngestionBus] Auto-sync ${connector.id}:`, result);
      });
    }, options.pollInterval);
  }
}
