// Personal Ops Dashboard - Sync Engine
// Unified synchronization strategy layer

import {
  ConnectorId,
  Connector,
  RawActionItem,
  RawBlocker,
  RawTimelineEvent,
  RawFileRecord,
  RawNote,
  RawItem,
  SyncAuditLog,
} from "./types";
import { registry } from "./registry";
import {
  ActionItem,
  Blocker,
  TimelineEvent,
  FileRecord,
} from "@/types/dashboard";
import {
  mapToActionItem,
  mapToBlocker,
  mapToTimelineEvent,
  mapToFileRecord,
} from "@/lib/integration-mappers";
import { linkToProject } from "@/lib/project-linking";

// ============================================================================
// Sync Strategy Types
// ============================================================================

export type SyncStrategy = "full" | "incremental" | "dry-run" | "preview";

export interface SyncOptions {
  strategy: SyncStrategy;
  since?: string; // ISO date for incremental sync
  limit?: number; // Max items to process
  projectFilter?: string; // Only sync items for specific project
  entityTypes?: ("action-item" | "blocker" | "timeline-event" | "file-record" | "note")[];
}

export interface SyncSummary {
  connectorId: ConnectorId;
  strategy: SyncStrategy;
  startedAt: string;
  endedAt?: string;
  duration?: number; // ms

  // Source stats
  fetched: number;
  byType: {
    "action-item": number;
    blocker: number;
    "timeline-event": number;
    "file-record": number;
    note: number;
  };

  // Target operations
  willCreate: number;
  willUpdate: number;
  willSkip: number;
  conflicts: number;

  // Results (only for actual sync, not preview)
  created: number;
  updated: number;
  skipped: number;
  errors: string[];

  // Details for preview
  previewItems?: PreviewItem[];
}

export interface PreviewItem {
  action: "create" | "update" | "skip" | "conflict";
  sourceId: string;
  sourceType: string;
  dashboardId?: string;
  title: string;
  reason: string;
  changes?: FieldChange[];
}

export interface FieldChange {
  field: string;
  oldValue: unknown;
  newValue: unknown;
}

// ============================================================================
// ID Mapping Store
// ============================================================================

interface IdMapping {
  sourceId: string;
  dashboardId: string;
  connectorId: ConnectorId;
  entityType: string;
  lastSyncedAt: string;
  syncVersion: number;
}

// In-memory ID mapping store (would be persisted in production)
const idMappingStore = new Map<string, IdMapping>();

function generateMappingKey(connectorId: ConnectorId, sourceId: string): string {
  return `${connectorId}:${sourceId}`;
}

export function getDashboardId(connectorId: ConnectorId, sourceId: string): string | undefined {
  const key = generateMappingKey(connectorId, sourceId);
  return idMappingStore.get(key)?.dashboardId;
}

export function setIdMapping(
  connectorId: ConnectorId,
  sourceId: string,
  dashboardId: string,
  entityType: string
): void {
  const key = generateMappingKey(connectorId, sourceId);
  const existing = idMappingStore.get(key);
  idMappingStore.set(key, {
    sourceId,
    dashboardId,
    connectorId,
    entityType,
    lastSyncedAt: new Date().toISOString(),
    syncVersion: existing ? existing.syncVersion + 1 : 1,
  });
}

export function getIdMappingStats(): {
  totalMappings: number;
  byConnector: Record<ConnectorId, number>;
} {
  const byConnector: Record<string, number> = {};
  for (const mapping of idMappingStore.values()) {
    byConnector[mapping.connectorId] = (byConnector[mapping.connectorId] || 0) + 1;
  }
  return {
    totalMappings: idMappingStore.size,
    byConnector,
  };
}

// ============================================================================
// Sync Engine
// ============================================================================

export class SyncEngine {
  private connector: Connector;
  private connectorId: ConnectorId;

  constructor(connectorId: ConnectorId) {
    const connector = registry.get(connectorId);
    if (!connector) {
      throw new Error(`Connector not found: ${connectorId}`);
    }
    this.connector = connector;
    this.connectorId = connectorId;
  }

  // Main sync entry point
  async sync(options: SyncOptions): Promise<SyncSummary> {
    const summary: SyncSummary = {
      connectorId: this.connectorId,
      strategy: options.strategy,
      startedAt: new Date().toISOString(),
      fetched: 0,
      byType: {
        "action-item": 0,
        blocker: 0,
        "timeline-event": 0,
        "file-record": 0,
        note: 0,
      },
      willCreate: 0,
      willUpdate: 0,
      willSkip: 0,
      conflicts: 0,
      created: 0,
      updated: 0,
      skipped: 0,
      errors: [],
    };

    try {
      // Step 1: Fetch raw items from source
      const rawItems = await this.fetchRawItems(options);
      summary.fetched = rawItems.length;

      // Step 2: Categorize by type
      for (const item of rawItems) {
        if (isRawActionItem(item)) summary.byType["action-item"]++;
        else if (isRawBlocker(item)) summary.byType.blocker++;
        else if (isRawTimelineEvent(item)) summary.byType["timeline-event"]++;
        else if (isRawFileRecord(item)) summary.byType["file-record"]++;
        else if (isRawNote(item)) summary.byType.note++;
      }

      // Step 3: Process items (dedupe, map, preview/execute)
      const processedItems = await this.processItems(rawItems, options, summary);

      // Step 4: Update summary
      summary.endedAt = new Date().toISOString();
      summary.duration = new Date(summary.endedAt).getTime() - new Date(summary.startedAt).getTime();

      // Step 5: Log to audit (if not preview)
      if (options.strategy !== "preview") {
        this.logToAudit(summary);
      }

      return summary;
    } catch (error) {
      summary.endedAt = new Date().toISOString();
      summary.duration = new Date(summary.endedAt).getTime() - new Date(summary.startedAt).getTime();
      summary.errors.push(error instanceof Error ? error.message : "Unknown error");
      return summary;
    }
  }

  // Fetch raw items from connector
  private async fetchRawItems(options: SyncOptions): Promise<RawItem[]> {
    const items: RawItem[] = [];
    const fetchOptions = {
      since: options.strategy === "incremental" ? options.since : undefined,
      limit: options.limit,
    };

    const entityTypes = options.entityTypes || this.connector.config.entityTypesSupported;

    // Fetch based on supported entity types
    if (entityTypes.includes("action-item") && this.connector.fetchActionItems) {
      const actionItems = await this.connector.fetchActionItems(fetchOptions);
      items.push(...actionItems);
    }

    if (entityTypes.includes("blocker") && this.connector.fetchBlockers) {
      const blockers = await this.connector.fetchBlockers(fetchOptions);
      items.push(...blockers);
    }

    if (entityTypes.includes("timeline-event") && this.connector.fetchTimelineEvents) {
      const events = await this.connector.fetchTimelineEvents(fetchOptions);
      items.push(...events);
    }

    if (entityTypes.includes("file-record") && this.connector.fetchFiles) {
      const files = await this.connector.fetchFiles(fetchOptions);
      items.push(...files);
    }

    if (entityTypes.includes("note") && this.connector.fetchNotes) {
      const notes = await this.connector.fetchNotes(fetchOptions);
      items.push(...notes);
    }

    return items;
  }

  // Process items: dedupe, transform, preview or execute
  private async processItems(
    rawItems: RawItem[],
    options: SyncOptions,
    summary: SyncSummary
  ): Promise<void> {
    const previewItems: PreviewItem[] = [];

    for (const rawItem of rawItems) {
      try {
        // Get existing mapping
        const existingId = getDashboardId(this.connectorId, rawItem.externalId);

        // Determine action
        let action: "create" | "update" | "skip" | "conflict";
        if (existingId) {
          action = "update";
        } else {
          action = "create";
        }

        // Apply project filter if specified — use type guard to safely access projectName
        const itemProjectName = "projectName" in rawItem ? (rawItem as any).projectName : undefined;
        if (options.projectFilter && itemProjectName !== options.projectFilter) {
          action = "skip";
        }

        // Transform to dashboard entity
        const dashboardItem = this.transformToDashboardEntity(rawItem);

        // Build preview item
        const previewItem: PreviewItem = {
          action,
          sourceId: rawItem.externalId,
          sourceType: this.getItemType(rawItem),
          dashboardId: existingId,
          title: this.getItemTitle(rawItem),
          reason: this.getActionReason(action, rawItem),
        };

        // Count for summary
        if (action === "create") summary.willCreate++;
        else if (action === "update") summary.willUpdate++;
        else if (action === "skip") summary.willSkip++;
        else if (action === "conflict") summary.conflicts++;

        previewItems.push(previewItem);

        // Execute if not preview/dry-run
        if (options.strategy !== "preview" && options.strategy !== "dry-run") {
          if (action === "create") {
            const newId = await this.createDashboardEntity(dashboardItem);
            if (newId) {
              setIdMapping(this.connectorId, rawItem.externalId, newId, previewItem.sourceType);
              summary.created++;
            }
          } else if (action === "update") {
            await this.updateDashboardEntity(existingId!, dashboardItem);
            summary.updated++;
          } else {
            summary.skipped++;
          }
        }
      } catch (error) {
        summary.errors.push(`Failed to process ${rawItem.externalId}: ${error instanceof Error ? error.message : "Unknown"}`);
      }
    }

    // Store preview items
    summary.previewItems = previewItems;
  }

  // Transform raw item to dashboard entity
  private transformToDashboardEntity(rawItem: RawItem): ActionItem | Blocker | TimelineEvent | FileRecord {
    if (isRawActionItem(rawItem)) {
      return mapToActionItem(rawItem);
    } else if (isRawBlocker(rawItem)) {
      return mapToBlocker(rawItem);
    } else if (isRawTimelineEvent(rawItem)) {
      return mapToTimelineEvent(rawItem);
    } else if (isRawFileRecord(rawItem)) {
      return mapToFileRecord(rawItem);
    }
    throw new Error(`Unsupported item type: ${JSON.stringify(rawItem)}`);
  }

  // Get item type string
  private getItemType(item: RawItem): string {
    if (isRawActionItem(item)) return "action-item";
    if (isRawBlocker(item)) return "blocker";
    if (isRawTimelineEvent(item)) return "timeline-event";
    if (isRawFileRecord(item)) return "file-record";
    if (isRawNote(item)) return "note";
    return "unknown";
  }

  // Get item title
  private getItemTitle(item: RawItem): string {
    if (isRawActionItem(item)) return item.title;
    if (isRawBlocker(item)) return item.title;
    if (isRawTimelineEvent(item)) return item.title;
    if (isRawFileRecord(item)) return item.name;
    if (isRawNote(item)) return item.title;
    return "Untitled";
  }

  // Get action reason
  private getActionReason(action: string, item: RawItem): string {
    switch (action) {
      case "create":
        return "New item from source";
      case "update":
        return "Existing item changed in source";
      case "skip":
        return "Filtered or unchanged";
      case "conflict":
        return "Conflict detected (requires manual resolution)";
      default:
        return "Unknown";
    }
  }

  // Create dashboard entity (placeholder - would integrate with actual store)
  private async createDashboardEntity(entity: ActionItem | Blocker | TimelineEvent | FileRecord): Promise<string | undefined> {
    // In a real implementation, this would call the dashboard context/store
    // For now, return a generated ID
    return `dash-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
  }

  // Update dashboard entity (placeholder)
  private async updateDashboardEntity(id: string, entity: ActionItem | Blocker | TimelineEvent | FileRecord): Promise<void> {
    // In a real implementation, this would update the dashboard context/store
    console.log(`Updating ${id} with`, entity);
  }

  // Log sync to audit
  private logToAudit(summary: SyncSummary): void {
    // This would integrate with the registry's audit logging
    registry.updateState(this.connectorId, {
      lastSyncAt: summary.endedAt,
      itemsSynced: (registry.getState(this.connectorId).itemsSynced || 0) + summary.created + summary.updated,
    });
  }
}

// ============================================================================
// Type Guards
// ============================================================================

function isRawActionItem(item: RawItem): item is RawActionItem {
  return "priority" in item && !("severity" in item);
}

function isRawBlocker(item: RawItem): item is RawBlocker {
  return "severity" in item;
}

function isRawTimelineEvent(item: RawItem): item is RawTimelineEvent {
  return "startAt" in item && !("severity" in item) && !("priority" in item);
}

function isRawFileRecord(item: RawItem): item is RawFileRecord {
  return "name" in item && !("content" in item);
}

function isRawNote(item: RawItem): item is RawNote {
  return "content" in item && "title" in item;
}

// ============================================================================
// Export Factory
// ============================================================================

export function createSyncEngine(connectorId: ConnectorId): SyncEngine {
  return new SyncEngine(connectorId);
}

// Convenience function for quick sync
export async function quickSync(
  connectorId: ConnectorId,
  strategy: SyncStrategy = "incremental"
): Promise<SyncSummary> {
  const engine = createSyncEngine(connectorId);
  return engine.sync({
    strategy,
    since: strategy === "incremental" ? new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString() : undefined,
  });
}
