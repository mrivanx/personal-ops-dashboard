// Dashboard Bootstrap Pipeline
// Unified data initialization and real connector sync

import { registry } from "./registry";
import { ConnectorId, ConnectorMode, RawActionItem, RawBlocker, RawTimelineEvent, RawFileRecord } from "./types";
import { configChecker } from "./config-check";

// ============================================================================
// Types
// ============================================================================

export interface BootstrapConfig {
  demoMode: boolean;
  autoSync: boolean;
  syncTimeout: number;
}

export interface DataSourceStatus {
  panel: string;
  currentSource: "real" | "local" | "mock" | "empty" | "mixed";
  targetSource: "real" | "local" | "empty";
  lastSyncAt?: string;
  entityCount: number;
  connectorStatus?: ConnectorMode;
}

export interface BootstrapResult {
  success: boolean;
  syncedConnectors: ConnectorId[];
  failedConnectors: Array<{ id: ConnectorId; error: string }>;
  dataSources: DataSourceStatus[];
  totalEntities: {
    actionItems: number;
    blockers: number;
    timelineEvents: number;
    files: number;
  };
  /** Raw fetched data — used by DashboardContext to initialize state */
  dashboardData: DashboardDataStore;
}

export interface DashboardDataStore {
  actionItems: RawActionItem[];
  blockers: RawBlocker[];
  timelineEvents: RawTimelineEvent[];
  files: RawFileRecord[];
  lastSyncAt: string | null;
}

// ============================================================================
// Default Config
// ============================================================================

const DEFAULT_CONFIG: BootstrapConfig = {
  demoMode: process.env.NEXT_PUBLIC_DEMO_MODE === "true" || false,
  autoSync: true,
  syncTimeout: 30000, // 30 seconds
};

// ============================================================================
// Bootstrap Pipeline
// ============================================================================

export async function bootstrapDashboard(
  config: Partial<BootstrapConfig> = {}
): Promise<BootstrapResult> {
  const finalConfig = { ...DEFAULT_CONFIG, ...config };

  console.log("[Bootstrap] Starting dashboard bootstrap...");
  console.log(`[Bootstrap] Demo mode: ${finalConfig.demoMode}`);

  const dashboardData: DashboardDataStore = {
    actionItems: [],
    blockers: [],
    timelineEvents: [],
    files: [],
    lastSyncAt: null,
  };

  const result: BootstrapResult = {
    success: true,
    syncedConnectors: [],
    failedConnectors: [],
    dataSources: [],
    totalEntities: {
      actionItems: 0,
      blockers: 0,
      timelineEvents: 0,
      files: 0,
    },
    dashboardData,
  };

  // Step 1: Check all connector configurations
  const connectorStatuses = checkConnectorConfigs();

  // Step 2: Identify real-configured connectors
  const realConnectors = Object.entries(connectorStatuses)
    .filter(([_, status]) => status.mode === "real-configured" || status.mode === "real-connected")
    .map(([id]) => id as ConnectorId);

  console.log(`[Bootstrap] Real-configured connectors: ${realConnectors.join(", ") || "none"}`);

  // Step 3: Sync real connectors — fetch actual data (if autoSync enabled and not demo mode)
  if (finalConfig.autoSync && !finalConfig.demoMode && realConnectors.length > 0) {
    for (const connectorId of realConnectors) {
      try {
        await syncConnector(connectorId, dashboardData, finalConfig.syncTimeout);
        result.syncedConnectors.push(connectorId);
      } catch (error) {
        result.failedConnectors.push({
          id: connectorId,
          error: error instanceof Error ? error.message : "Unknown error",
        });
      }
    }
  }

  // Step 4: Build data source status
  result.dataSources = buildDataSourceStatus(connectorStatuses, finalConfig.demoMode, dashboardData);

  // Step 5: Calculate totals
  result.totalEntities = calculateEntityTotals(result.dataSources);
  result.dashboardData.lastSyncAt = new Date().toISOString();

  result.success = result.failedConnectors.length === 0;

  console.log("[Bootstrap] Bootstrap complete:", {
    success: result.success,
    syncedConnectors: result.syncedConnectors,
    totalEntities: result.totalEntities,
    dashboardData: {
      actionItems: dashboardData.actionItems.length,
      blockers: dashboardData.blockers.length,
      timelineEvents: dashboardData.timelineEvents.length,
      files: dashboardData.files.length,
    },
  });

  return result;
}

// ============================================================================
// Connector Config Check
// ============================================================================

function checkConnectorConfigs(): Record<ConnectorId, { mode: ConnectorMode; canConnect: boolean }> {
  const statuses: Record<ConnectorId, { mode: ConnectorMode; canConnect: boolean }> = {} as any;

  const connectorIds: ConnectorId[] = [
    "ticktick",
    "google-calendar",
    "google-tasks",
    "gmail",
    "google-drive",
    "google-people",
    "apple-calendar",
    "apple-reminders",
    "apple-contacts",
    "feishu-bot",
    "feishu-calendar",
    "feishu-drive",
    "cubox",
    "openclaw",
    "hermes",
    "obsidian",
  ];

  for (const id of connectorIds) {
    const validation = configChecker.validate(id);
    statuses[id] = {
      mode: validation.mode,
      canConnect: validation.canConnect,
    };
  }

  return statuses;
}

// ============================================================================
// Sync Individual Connector — FETCHES REAL DATA
// ============================================================================

async function syncConnector(
  connectorId: ConnectorId,
  store: DashboardDataStore,
  timeout: number
): Promise<void> {
  console.log(`[Bootstrap] Syncing ${connectorId}...`);

  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), timeout);

  try {
    const connector = registry.get(connectorId);
    if (!connector) {
      throw new Error("Connector not registered");
    }

    const now = new Date().toISOString();
    const fetchOptions = { since: new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString() };

    // Fetch data based on entity types supported by this connector
    const config = connector.config;
    const fetchedItems: { type: string; items: any[] }[] = [];

    // Fetch action items (TickTick, OpenClaw, Obsidian)
    if (config.entityTypesSupported.includes("action-item") && "fetchActionItems" in connector) {
      try {
        const items = await withTimeout(
          (connector as any).fetchActionItems(fetchOptions),
          timeout
        );
        if (Array.isArray(items)) {
          fetchedItems.push({ type: "actionItem", items });
          console.log(`[Bootstrap] ${connectorId}: fetched ${items.length} action items`);
        }
      } catch (err) {
        console.warn(`[Bootstrap] ${connectorId} fetchActionItems failed:`, err);
      }
    }

    // Fetch timeline events (Google Calendar, Feishu Calendar)
    if (config.entityTypesSupported.includes("timeline-event") && "fetchTimelineEvents" in connector) {
      try {
        const items = await withTimeout(
          (connector as any).fetchTimelineEvents(fetchOptions),
          timeout
        );
        if (Array.isArray(items)) {
          fetchedItems.push({ type: "timelineEvent", items });
          console.log(`[Bootstrap] ${connectorId}: fetched ${items.length} timeline events`);
        }
      } catch (err) {
        console.warn(`[Bootstrap] ${connectorId} fetchTimelineEvents failed:`, err);
      }
    }

    // Fetch files (Feishu Drive, Cubox, Obsidian)
    if (config.entityTypesSupported.includes("file-record") && "fetchFiles" in connector) {
      try {
        const items = await withTimeout(
          (connector as any).fetchFiles(fetchOptions),
          timeout
        );
        if (Array.isArray(items)) {
          fetchedItems.push({ type: "file", items });
          console.log(`[Bootstrap] ${connectorId}: fetched ${items.length} files`);
        }
      } catch (err) {
        console.warn(`[Bootstrap] ${connectorId} fetchFiles failed:`, err);
      }
    }

    // Fetch notes (Obsidian, Cubox) — stored separately, not in dashboard panels
    if (config.entityTypesSupported.includes("note") && "fetchNotes" in connector) {
      try {
        const items = await withTimeout(
          (connector as any).fetchNotes(fetchOptions),
          timeout
        );
        if (Array.isArray(items)) {
          fetchedItems.push({ type: "note", items });
          console.log(`[Bootstrap] ${connectorId}: fetched ${items.length} notes`);
        }
      } catch (err) {
        console.warn(`[Bootstrap] ${connectorId} fetchNotes failed:`, err);
      }
    }

    // Accumulate data into the shared store
    for (const { type, items } of fetchedItems) {
      switch (type) {
        case "actionItem":
          store.actionItems.push(...(items as RawActionItem[]));
          break;
        case "blocker":
          store.blockers.push(...(items as RawBlocker[]));
          break;
        case "timelineEvent":
          store.timelineEvents.push(...(items as RawTimelineEvent[]));
          break;
        case "file":
          store.files.push(...(items as RawFileRecord[]));
          break;
        // notes are not added to dashboard panels directly
      }
    }

    console.log(`[Bootstrap] ${connectorId} synced successfully`);

  } catch (error) {
    console.error(`[Bootstrap] ${connectorId} sync failed:`, error);
    throw error;
  } finally {
    clearTimeout(timeoutId);
  }
}

// ============================================================================
// WithTimeout Helper
// ============================================================================

async function withTimeout<T>(promise: Promise<T>, ms: number): Promise<T> {
  return Promise.race([
    promise,
    new Promise<never>((_, reject) =>
      setTimeout(() => reject(new Error(`Operation timed out after ${ms}ms`)), ms)
    ),
  ]);
}

// ============================================================================
// Data Source Status Builder
// ============================================================================

function buildDataSourceStatus(
  connectorStatuses: Record<ConnectorId, { mode: ConnectorMode; canConnect: boolean }>,
  demoMode: boolean,
  store: DashboardDataStore
): DataSourceStatus[] {
  const now = new Date().toISOString();

  return [
    {
      panel: "Today Focus",
      currentSource: demoMode ? "mock" : store.actionItems.length > 0 ? "real" : "empty",
      targetSource: "real",
      lastSyncAt: now,
      entityCount: store.actionItems.length,
      connectorStatus: connectorStatuses["ticktick"].mode,
    },
    {
      panel: "Blockers",
      currentSource: demoMode ? "mock" : store.blockers.length > 0 ? "real" : "empty",
      targetSource: "real",
      lastSyncAt: now,
      entityCount: store.blockers.length,
      connectorStatus: connectorStatuses["openclaw"].mode,
    },
    {
      panel: "Next 7 Days",
      currentSource: demoMode
        ? "mock"
        : store.timelineEvents.length > 0
        ? "real"
        : "empty",
      targetSource: "real",
      lastSyncAt: now,
      entityCount: store.timelineEvents.length,
      connectorStatus:
        connectorStatuses["google-calendar"].mode === "real-connected"
          ? connectorStatuses["google-calendar"].mode
          : connectorStatuses["feishu-calendar"].mode,
    },
    {
      panel: "Documents",
      currentSource: demoMode ? "mock" : connectorStatuses["feishu-drive"].mode === "real-connected" ? "real" : "local",
      targetSource: "real",
      lastSyncAt: now,
      entityCount: store.files.filter((f) => f.source === "feishu-drive").length,
      connectorStatus: connectorStatuses["feishu-drive"].mode,
    },
    {
      panel: "Reading Intake",
      currentSource: demoMode ? "mock" : connectorStatuses["cubox"].mode === "real-connected" ? "real" : "local",
      targetSource: "real",
      lastSyncAt: now,
      entityCount: store.files.filter((f) => f.source === "cubox").length,
      connectorStatus: connectorStatuses["cubox"].mode,
    },
    {
      panel: "Obsidian",
      currentSource: demoMode ? "mock" : connectorStatuses["obsidian"].mode === "real-connected" ? "real" : "local",
      targetSource: "real",
      lastSyncAt: now,
      entityCount: store.files.filter((f) => f.source === "obsidian").length,
      connectorStatus: connectorStatuses["obsidian"].mode,
    },
  ];
}

// ============================================================================
// Entity Totals Calculator
// ============================================================================

function calculateEntityTotals(sources: DataSourceStatus[]): BootstrapResult["totalEntities"] {
  return {
    actionItems: sources.find((s) => s.panel === "Today Focus")?.entityCount || 0,
    blockers: sources.find((s) => s.panel === "Blockers")?.entityCount || 0,
    timelineEvents: sources.find((s) => s.panel === "Next 7 Days")?.entityCount || 0,
    files: sources.find((s) => s.panel === "Documents" || s.panel === "Reading Intake")?.entityCount || 0,
  };
}

// ============================================================================
// Demo Mode Toggle
// ============================================================================

export function isDemoMode(): boolean {
  if (typeof window === "undefined") return false;

  // Check URL param
  const urlParams = new URLSearchParams(window.location.search);
  if (urlParams.has("demo")) {
    return urlParams.get("demo") === "true";
  }

  // Check localStorage
  const stored = localStorage.getItem("DEMO_MODE");
  if (stored !== null) {
    return stored === "true";
  }

  // Check env (for SSR/build time)
  return process.env.NEXT_PUBLIC_DEMO_MODE === "true" || false;
}

export function setDemoMode(enabled: boolean): void {
  if (typeof window !== "undefined") {
    localStorage.setItem("DEMO_MODE", String(enabled));
    window.location.reload();
  }
}

// ============================================================================
// Debug Info
// ============================================================================

export function getDebugInfo(): {
  demoMode: boolean;
  connectorStatuses: Record<ConnectorId, { mode: ConnectorMode; itemsSynced: number }>;
  lastBootstrapAt: string | null;
} {
  const connectorIds: ConnectorId[] = [
    "ticktick",
    "google-calendar",
    "google-tasks",
    "gmail",
    "google-drive",
    "google-people",
    "apple-calendar",
    "apple-reminders",
    "apple-contacts",
    "feishu-bot",
    "feishu-calendar",
    "feishu-drive",
    "cubox",
    "openclaw",
    "hermes",
    "obsidian",
  ];

  const statuses: Record<ConnectorId, { mode: ConnectorMode; itemsSynced: number }> = {} as any;

  for (const id of connectorIds) {
    const state = registry.getState(id);
    statuses[id] = {
      mode: state.mode,
      itemsSynced: state.itemsSynced,
    };
  }

  return {
    demoMode: isDemoMode(),
    connectorStatuses: statuses,
    lastBootstrapAt:
      typeof window !== "undefined" ? localStorage.getItem("LAST_BOOTSTRAP_AT") : null,
  };
}

// ============================================================================
// Export Summary
// ============================================================================

export function getBootstrapSummary(): {
  ready: boolean;
  realConnectors: number;
  demoMode: boolean;
} {
  const debug = getDebugInfo();
  const realConnectors = Object.values(debug.connectorStatuses).filter(
    (s) => s.mode === "real-connected" || s.mode === "real-configured"
  ).length;

  return {
    ready: realConnectors > 0 || debug.demoMode,
    realConnectors,
    demoMode: debug.demoMode,
  };
}
