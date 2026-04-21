// Personal Ops Dashboard - Connector Registry
// Central registry for all integrations

import {
  Connector,
  ConnectorId,
  ConnectorConfig,
  ConnectorState,
  ConnectorStatus,
  ConnectorMode,
  SyncAuditLog,
  IntegrationEvent,
  IntegrationEventListener,
} from "./types";

// Connector instances (lazy loaded)
const connectorInstances = new Map<ConnectorId, Connector>();

// Event listeners
const eventListeners: IntegrationEventListener[] = [];

// Default connector configurations
// P0 Fix: mockEnabled is now false by default — real data only
export const defaultConnectorConfigs: Record<ConnectorId, ConnectorConfig> = {
  ticktick: {
    id: "ticktick",
    name: "TickTick",
    description: "Sync tasks from TickTick (滴答清单)",
    icon: "CheckCircle2",
    entityTypesSupported: ["action-item"],
    authMode: "api-key",
    syncMode: "polling",
    pollInterval: 5 * 60 * 1000,
    mockEnabled: false,
  },
  "google-calendar": {
    id: "google-calendar",
    name: "Google Calendar",
    description: "Sync events from Google Calendar",
    icon: "Calendar",
    entityTypesSupported: ["timeline-event"],
    authMode: "oauth2",
    syncMode: "hybrid",
    pollInterval: 10 * 60 * 1000,
    mockEnabled: false,
  },
  "google-tasks": {
    id: "google-tasks",
    name: "Google Tasks",
    description: "Sync tasks from Google Tasks",
    icon: "ListTodo",
    entityTypesSupported: ["action-item"],
    authMode: "oauth2",
    syncMode: "polling",
    pollInterval: 5 * 60 * 1000,
    mockEnabled: false,
  },
  gmail: {
    id: "gmail",
    name: "Gmail",
    description: "Process emails for blockers and events",
    icon: "Mail",
    entityTypesSupported: ["blocker", "timeline-event", "note"],
    authMode: "oauth2",
    syncMode: "polling",
    pollInterval: 10 * 60 * 1000,
    mockEnabled: false,
  },
  "google-drive": {
    id: "google-drive",
    name: "Google Drive",
    description: "Sync files from Google Drive",
    icon: "HardDrive",
    entityTypesSupported: ["file-record"],
    authMode: "oauth2",
    syncMode: "polling",
    pollInterval: 30 * 60 * 1000,
    mockEnabled: false,
  },
  "google-people": {
    id: "google-people",
    name: "Google Contacts",
    description: "Sync contacts for linking hints",
    icon: "Users",
    entityTypesSupported: ["note"],
    authMode: "oauth2",
    syncMode: "polling",
    pollInterval: 60 * 60 * 1000,
    mockEnabled: false,
  },
  "feishu-bot": {
    id: "feishu-bot",
    name: "Feishu Bot",
    description: "Receive alerts and messages from Feishu",
    icon: "MessageSquare",
    entityTypesSupported: ["blocker", "action-item"],
    authMode: "webhook",
    syncMode: "webhook",
    mockEnabled: false,
  },
  "feishu-calendar": {
    id: "feishu-calendar",
    name: "Feishu Calendar",
    description: "Sync events from Feishu Calendar",
    icon: "CalendarDays",
    entityTypesSupported: ["timeline-event"],
    authMode: "oauth2",
    syncMode: "hybrid",
    pollInterval: 10 * 60 * 1000,
    mockEnabled: false,
  },
  "feishu-drive": {
    id: "feishu-drive",
    name: "Feishu Drive",
    description: "Sync documents from Feishu Drive",
    icon: "FolderOpen",
    entityTypesSupported: ["file-record"],
    authMode: "oauth2",
    syncMode: "polling",
    pollInterval: 30 * 60 * 1000,
    mockEnabled: false,
  },
  cubox: {
    id: "cubox",
    name: "Cubox",
    description: "Save items to Cubox (write-only via Save API)",
    icon: "BookOpen",
    entityTypesSupported: ["file-record", "note"],
    authMode: "api-key",
    syncMode: "manual",
    mockEnabled: false,
  },
  openclaw: {
    id: "openclaw",
    name: "OpenClaw",
    description: "Agent alerts and risk detection",
    icon: "AlertTriangle",
    entityTypesSupported: ["blocker", "action-item"],
    authMode: "webhook",
    syncMode: "webhook",
    mockEnabled: false,
  },
  hermes: {
    id: "hermes",
    name: "Hermes",
    description: "Briefings and next best actions",
    icon: "Zap",
    entityTypesSupported: ["action-item", "blocker"],
    authMode: "webhook",
    syncMode: "webhook",
    mockEnabled: false,
  },
  obsidian: {
    id: "obsidian",
    name: "Obsidian Vault",
    description: "Local knowledge base and task management",
    icon: "FileText",
    entityTypesSupported: ["file-record", "action-item", "note"],
    authMode: "none",
    syncMode: "polling",
    pollInterval: 5 * 60 * 1000,
    mockEnabled: false,
  },
  "apple-calendar": {
    id: "apple-calendar",
    name: "Apple Calendar",
    description: "Sync events from Apple Calendar (macOS bridge required)",
    icon: "Calendar",
    entityTypesSupported: ["timeline-event"],
    authMode: "none",
    syncMode: "manual",
    mockEnabled: false,
  },
  "apple-reminders": {
    id: "apple-reminders",
    name: "Apple Reminders",
    description: "Sync reminders from Apple Reminders (macOS bridge required)",
    icon: "CheckCircle",
    entityTypesSupported: ["action-item"],
    authMode: "none",
    syncMode: "manual",
    mockEnabled: false,
  },
  "apple-contacts": {
    id: "apple-contacts",
    name: "Apple Contacts",
    description: "Sync contacts from Apple Contacts (macOS bridge required)",
    icon: "User",
    entityTypesSupported: ["note"],
    authMode: "none",
    syncMode: "manual",
    mockEnabled: false,
  },
};

// Helper to check env var presence
function hasEnv(key: string): boolean {
  return !!process.env[key] && process.env[key]!.trim() !== "";
}

// Initial states — P0 Fix: Start with skeleton (not mock) by default
const defaultStates: Record<ConnectorId, ConnectorState> = {
  ticktick: { status: "skeleton", mode: "skeleton", itemsSynced: 0, healthScore: 0 },
  "google-calendar": {
    status: hasEnv("GOOGLE_CALENDAR_ACCESS_TOKEN") ? "real-configured" : "skeleton",
    mode: hasEnv("GOOGLE_CALENDAR_ACCESS_TOKEN") ? "real-configured" : "skeleton",
    itemsSynced: 0,
    healthScore: hasEnv("GOOGLE_CALENDAR_ACCESS_TOKEN") ? 100 : 0,
  },
  "google-tasks": {
    status: hasEnv("GOOGLE_TASKS_ACCESS_TOKEN") ? "real-configured" : "skeleton",
    mode: hasEnv("GOOGLE_TASKS_ACCESS_TOKEN") ? "real-configured" : "skeleton",
    itemsSynced: 0,
    healthScore: hasEnv("GOOGLE_TASKS_ACCESS_TOKEN") ? 100 : 0,
  },
  gmail: {
    status: hasEnv("GOOGLE_GMAIL_ACCESS_TOKEN") ? "real-configured" : "skeleton",
    mode: hasEnv("GOOGLE_GMAIL_ACCESS_TOKEN") ? "real-configured" : "skeleton",
    itemsSynced: 0,
    healthScore: hasEnv("GOOGLE_GMAIL_ACCESS_TOKEN") ? 100 : 0,
  },
  "google-drive": {
    status: hasEnv("GOOGLE_DRIVE_ACCESS_TOKEN") ? "real-configured" : "skeleton",
    mode: hasEnv("GOOGLE_DRIVE_ACCESS_TOKEN") ? "real-configured" : "skeleton",
    itemsSynced: 0,
    healthScore: hasEnv("GOOGLE_DRIVE_ACCESS_TOKEN") ? 100 : 0,
  },
  "google-people": {
    status: hasEnv("GOOGLE_PEOPLE_ACCESS_TOKEN") ? "real-configured" : "skeleton",
    mode: hasEnv("GOOGLE_PEOPLE_ACCESS_TOKEN") ? "real-configured" : "skeleton",
    itemsSynced: 0,
    healthScore: hasEnv("GOOGLE_PEOPLE_ACCESS_TOKEN") ? 100 : 0,
  },
  "feishu-bot": { status: "skeleton", mode: "skeleton", itemsSynced: 0, healthScore: 0 },
  "feishu-calendar": { status: "skeleton", mode: "skeleton", itemsSynced: 0, healthScore: 0 },
  "feishu-drive": { status: "skeleton", mode: "skeleton", itemsSynced: 0, healthScore: 0 },
  cubox: {
    status: (process.env.CUBOX_SAVE_URL || process.env.NEXT_PUBLIC_CUBOX_SAVE_URL) ? "real-configured" : "skeleton",
    mode: (process.env.CUBOX_SAVE_URL || process.env.NEXT_PUBLIC_CUBOX_SAVE_URL) ? "real-configured" : "skeleton",
    itemsSynced: 0,
    healthScore: (process.env.CUBOX_SAVE_URL || process.env.NEXT_PUBLIC_CUBOX_SAVE_URL) ? 100 : 0,
  },
  openclaw: { status: "skeleton", mode: "skeleton", itemsSynced: 0, healthScore: 0 },
  hermes: { status: "skeleton", mode: "skeleton", itemsSynced: 0, healthScore: 0 },
  obsidian: {
    status: process.env.OBSIDIAN_VAULT_PATH ? "real-configured" : "skeleton",
    mode: process.env.OBSIDIAN_VAULT_PATH ? "real-configured" : "skeleton",
    itemsSynced: 0,
    healthScore: process.env.OBSIDIAN_VAULT_PATH ? 100 : 0,
  },
  "apple-calendar": {
    status: hasEnv("APPLE_CALENDAR_AGENT_ENDPOINT") ? "real-configured" : "skeleton",
    mode: hasEnv("APPLE_CALENDAR_AGENT_ENDPOINT") ? "real-configured" : "skeleton",
    itemsSynced: 0,
    healthScore: hasEnv("APPLE_CALENDAR_AGENT_ENDPOINT") ? 100 : 0,
  },
  "apple-reminders": {
    status: hasEnv("APPLE_REMINDERS_AGENT_ENDPOINT") ? "real-configured" : "skeleton",
    mode: hasEnv("APPLE_REMINDERS_AGENT_ENDPOINT") ? "real-configured" : "skeleton",
    itemsSynced: 0,
    healthScore: hasEnv("APPLE_REMINDERS_AGENT_ENDPOINT") ? 100 : 0,
  },
  "apple-contacts": {
    status: hasEnv("APPLE_CONTACTS_AGENT_ENDPOINT") || hasEnv("APPLE_CONTACTS_CARDDAV_SERVER") ? "real-configured" : "skeleton",
    mode: hasEnv("APPLE_CONTACTS_AGENT_ENDPOINT") || hasEnv("APPLE_CONTACTS_CARDDAV_SERVER") ? "real-configured" : "skeleton",
    itemsSynced: 0,
    healthScore: hasEnv("APPLE_CONTACTS_AGENT_ENDPOINT") || hasEnv("APPLE_CONTACTS_CARDDAV_SERVER") ? 100 : 0,
  },
};

// Sync audit log storage (in-memory, last 100 entries)
const syncAuditLogs: SyncAuditLog[] = [];

class ConnectorRegistry {
  private connectors: Map<ConnectorId, Connector> = new Map();
  private states: Map<ConnectorId, ConnectorState> = new Map();
  private auditLogs: SyncAuditLog[] = syncAuditLogs;

  constructor() {
    // Initialize states
    Object.entries(defaultStates).forEach(([id, state]) => {
      this.states.set(id as ConnectorId, { ...state });
    });
  }

  // Register a connector instance
  register(connector: Connector): void {
    this.connectors.set(connector.id, connector);

    // Preserve existing state or use default
    if (!this.states.has(connector.id)) {
      this.states.set(connector.id, { ...defaultStates[connector.id] });
    }

    this.emitEvent({
      type: "sync-start",
      connectorId: connector.id,
      timestamp: new Date().toISOString(),
    });
  }

  // Get a connector by ID
  get(id: ConnectorId): Connector | undefined {
    return this.connectors.get(id);
  }

  // Check if connector exists
  has(id: ConnectorId): boolean {
    return this.connectors.has(id);
  }

  // Get all registered connectors
  getAll(): Connector[] {
    return Array.from(this.connectors.values());
  }

  // Get connector config
  getConfig(id: ConnectorId): ConnectorConfig {
    return defaultConnectorConfigs[id];
  }

  // Get connector state
  getState(id: ConnectorId): ConnectorState {
    return this.states.get(id) || { status: "planned", mode: "skeleton", itemsSynced: 0, healthScore: 0 };
  }

  // Update connector state
  updateState(id: ConnectorId, updates: Partial<ConnectorState>): void {
    const current = this.getState(id);
    const updated = { ...current, ...updates };
    this.states.set(id, updated);
  }

  // Detect mode from environment
  detectMode(id: ConnectorId): ConnectorMode {
    const envVars = this.getRequiredEnvVars(id);
    const hasAllVars = envVars.every((v) => !!process.env[v]);
    const state = this.getState(id);

    if (state.status === "error") return "error";
    if (state.status === "skeleton") return "skeleton";
    if (!hasAllVars) return "mock";
    if (state.status === "connected" || state.status === "real-connected") return "real-connected";
    return "real-configured";
  }

  // Get required environment variables for each connector
  getRequiredEnvVars(id: ConnectorId): string[] {
    const config = defaultConnectorConfigs[id];
    switch (config.authMode) {
      case "api-key":
        return [`${id.toUpperCase().replace(/-/g, "_")}_API_KEY`];
      case "oauth2":
        return [`${id.toUpperCase().replace(/-/g, "_")}_ACCESS_TOKEN`];
      case "webhook":
        return [`${id.toUpperCase().replace(/-/g, "_")}_WEBHOOK_SECRET`];
      default:
        return [];
    }
  }

  // Update mode from environment
  updateModeFromEnv(id: ConnectorId): void {
    const mode = this.detectMode(id);
    const state = this.getState(id);
    let status: ConnectorStatus = state.status;

    // Map mode to status
    if (mode === "mock") status = "mock";
    else if (mode === "skeleton") status = "skeleton";
    else if (mode === "real-configured") status = "real-configured";
    else if (mode === "real-connected") status = "real-connected";
    else if (mode === "error") status = "error";

    this.updateState(id, { mode, status });
  }

  // Set connector status
  setStatus(id: ConnectorId, status: ConnectorStatus): void {
    this.updateState(id, { status });

    if (status === "error") {
      this.emitEvent({
        type: "sync-error",
        connectorId: id,
        timestamp: new Date().toISOString(),
      });
    }
  }

  // Get connectors by entity type
  getByEntityType(type: string): Connector[] {
    return this.getAll().filter((c) =>
      c.config.entityTypesSupported.includes(type as any)
    );
  }

  // Get connectors by status
  getByStatus(status: ConnectorStatus): Connector[] {
    return this.getAll().filter((c) => this.getState(c.id).status === status);
  }

  // Sync all connectors
  async syncAll(): Promise<Map<ConnectorId, { success: boolean; error?: string }>> {
    const results = new Map<ConnectorId, { success: boolean; error?: string }>();

    for (const [id, connector] of this.connectors) {
      try {
        if (connector.sync) {
          await connector.sync();
          results.set(id, { success: true });
        }
      } catch (error) {
        const message = error instanceof Error ? error.message : "Unknown error";
        results.set(id, { success: false, error: message });
        this.updateState(id, { lastError: message });
      }
    }

    return results;
  }

  // Start sync audit log
  private startSyncAudit(id: ConnectorId): SyncAuditLog {
    const log: SyncAuditLog = {
      id: `sync-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`,
      connectorId: id,
      mode: this.getState(id).mode,
      startedAt: new Date().toISOString(),
      itemsFetched: 0,
      itemsCreated: 0,
      itemsUpdated: 0,
      itemsSkipped: 0,
      healthScore: this.getState(id).healthScore,
    };
    this.auditLogs.unshift(log);
    // Keep only last 100 logs
    if (this.auditLogs.length > 100) {
      this.auditLogs.pop();
    }
    return log;
  }

  // Complete sync audit log
  private completeSyncAudit(
    logId: string,
    result: { success: boolean; error?: string; result?: { itemsFetched: number; itemsCreated: number; itemsUpdated: number; itemsSkipped: number } }
  ): void {
    const log = this.auditLogs.find((l) => l.id === logId);
    if (log) {
      log.endedAt = new Date().toISOString();
      if (result.error) {
        log.errorMessage = result.error;
      }
      if (result.result) {
        log.itemsFetched = result.result.itemsFetched;
        log.itemsCreated = result.result.itemsCreated;
        log.itemsUpdated = result.result.itemsUpdated;
        log.itemsSkipped = result.result.itemsSkipped;
      }
    }
  }

  // Get audit logs
  getAuditLogs(connectorId?: ConnectorId, limit: number = 20): SyncAuditLog[] {
    let logs = this.auditLogs;
    if (connectorId) {
      logs = logs.filter((l) => l.connectorId === connectorId);
    }
    return logs.slice(0, limit);
  }

  // Sync specific connector
  async syncOne(id: ConnectorId): Promise<{ success: boolean; error?: string }> {
    const connector = this.get(id);
    if (!connector) {
      return { success: false, error: "Connector not registered" };
    }

    if (!connector.sync) {
      return { success: false, error: "Sync not implemented" };
    }

    // Start audit log
    const auditLog = this.startSyncAudit(id);

    // Update to connected status
    const state = this.getState(id);
    this.updateState(id, {
      status: state.mode === "mock" ? "mock" : "real-connected",
    });

    try {
      const result = await connector.sync();
      this.updateState(id, {
        lastSyncAt: new Date().toISOString(),
        itemsSynced: this.getState(id).itemsSynced + result.itemsCreated,
      });

      // Complete audit log
      this.completeSyncAudit(auditLog.id, {
        success: true,
        result: {
          itemsFetched: result.itemsFetched,
          itemsCreated: result.itemsCreated,
          itemsUpdated: result.itemsUpdated,
          itemsSkipped: result.itemsSkipped,
        },
      });

      this.emitEvent({
        type: "sync-complete",
        connectorId: id,
        timestamp: new Date().toISOString(),
        data: result as unknown as Record<string, unknown>,
      });

      return { success: true };
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unknown error";
      this.updateState(id, { status: "error", lastError: message });

      // Complete audit log with error
      this.completeSyncAudit(auditLog.id, { success: false, error: message });

      this.emitEvent({
        type: "sync-error",
        connectorId: id,
        timestamp: new Date().toISOString(),
        data: { error: message },
      });

      return { success: false, error: message };
    }
  }

  // Event subscription
  onEvent(listener: IntegrationEventListener): () => void {
    eventListeners.push(listener);
    return () => {
      const index = eventListeners.indexOf(listener);
      if (index > -1) {
        eventListeners.splice(index, 1);
      }
    };
  }

  // Emit event
  private emitEvent(event: IntegrationEvent): void {
    eventListeners.forEach((listener) => {
      try {
        listener(event);
      } catch (e) {
        console.error("Event listener error:", e);
      }
    });
  }

  // Get registry stats
  getStats(): {
    total: number;
    byStatus: Record<ConnectorStatus, number>;
    byEntityType: Record<string, number>;
  } {
    const all = this.getAll();

    const byStatus: Record<ConnectorStatus, number> = {
      planned: 0,
      skeleton: 0,
      mock: 0,
      "real-configured": 0,
      "real-connected": 0,
      connected: 0,
      error: 0,
      disabled: 0,
    };

    const byEntityType: Record<string, number> = {};

    all.forEach((c) => {
      const state = this.getState(c.id);
      byStatus[state.status]++;

      c.config.entityTypesSupported.forEach((type) => {
        byEntityType[type] = (byEntityType[type] || 0) + 1;
      });
    });

    return {
      total: all.length,
      byStatus,
      byEntityType,
    };
  }
}

// Export singleton instance
export const registry = new ConnectorRegistry();

// React hook for connector status
export function useConnectorStatus(id: ConnectorId): ConnectorState {
  // This will be implemented with React state in the component
  return registry.getState(id);
}
