// Personal Ops Dashboard - Base Connector Class
// Abstract base for all connectors

import {
  Connector,
  ConnectorId,
  ConnectorConfig,
  ConnectorState,
  ConnectorCredentials,
  ConnectorStatus,
  SyncResult,
  RawItem,
  FetchOptions,
} from "./types";
import { registry } from "./registry";

export abstract class BaseConnector implements Connector {
  abstract id: ConnectorId;
  config: ConnectorConfig;
  state: ConnectorState;

  protected credentials: ConnectorCredentials = {};
  protected mockMode: boolean = false;

  constructor(config: ConnectorConfig) {
    this.config = config;
    this.state = registry.getState(config.id as any);
    this.mockMode = config.mockEnabled;
  }

  // ============================================================================
  // Authentication
  // ============================================================================

  isAuthenticated(): boolean {
    if (this.mockMode) return true;

    switch (this.config.authMode) {
      case "none":
        return true;
      case "api-key":
        return !!this.credentials.apiKey;
      case "oauth2":
        return !!this.credentials.accessToken;
      case "webhook":
        return !!this.credentials.webhookSecret;
      case "session":
        return !!this.credentials.accessToken;
      default:
        return false;
    }
  }

  async authenticate(credentials: ConnectorCredentials): Promise<boolean> {
    this.credentials = { ...credentials };

    if (this.mockMode) {
      registry.updateState(this.id as any, { status: "mock" });
      return true;
    }

    try {
      const valid = await this.validateCredentials();
      if (valid) {
        registry.updateState(this.id as any, { status: "connected" });
      }
      return valid;
    } catch (error) {
      registry.updateState(this.id as any, {
        status: "error",
        lastError: error instanceof Error ? error.message : "Auth failed",
      });
      return false;
    }
  }

  protected abstract validateCredentials(): Promise<boolean>;

  async logout(): Promise<void> {
    this.credentials = {};
    registry.updateState(this.id as any, { status: "planned" });
  }

  // ============================================================================
  // Sync
  // ============================================================================

  async sync(): Promise<SyncResult> {
    const startTime = Date.now();
    const result: SyncResult = {
      success: false,
      itemsFetched: 0,
      itemsCreated: 0,
      itemsUpdated: 0,
      itemsSkipped: 0,
      errors: [],
      duration: 0,
    };

    try {
      if (!this.isAuthenticated()) {
        result.errors.push("Not authenticated");
        return result;
      }

      registry.updateState(this.id as any, { status: "connected" });

      // Fetch items based on supported entity types
      const items: RawItem[] = [];

      if (this.config.entityTypesSupported.includes("action-item" as any) && this.fetchActionItems) {
        const actionItems = await this.fetchActionItems();
        items.push(...actionItems);
      }

      if (this.config.entityTypesSupported.includes("blocker" as any) && this.fetchBlockers) {
        const blockers = await this.fetchBlockers();
        items.push(...blockers);
      }

      if (this.config.entityTypesSupported.includes("timeline-event" as any) && this.fetchTimelineEvents) {
        const events = await this.fetchTimelineEvents();
        items.push(...events);
      }

      if (this.config.entityTypesSupported.includes("file-record" as any) && this.fetchFiles) {
        const files = await this.fetchFiles();
        items.push(...files);
      }

      result.itemsFetched = items.length;
      result.success = true;

      // Items will be processed by the ingestion layer
      await this.processItems(items);

    } catch (error) {
      result.errors.push(error instanceof Error ? error.message : "Sync failed");
      registry.updateState(this.id as any, {
        status: "error",
        lastError: result.errors[0],
      });
    }

    result.duration = Date.now() - startTime;
    return result;
  }

  protected async processItems(items: RawItem[]): Promise<void> {
    // Override in subclass to process items
    // This is where the ingestion layer would be called
  }

  // ============================================================================
  // Optional Fetch Methods (implement in subclass based on supported entities)
  // ============================================================================

  async fetchActionItems?(options?: FetchOptions): Promise<any[]> {
    return [];
  }
  async fetchBlockers?(options?: FetchOptions): Promise<any[]> {
    return [];
  }
  async fetchTimelineEvents?(options?: FetchOptions): Promise<any[]> {
    return [];
  }
  async fetchFiles?(options?: FetchOptions): Promise<any[]> {
    return [];
  }
  async fetchNotes?(options?: FetchOptions): Promise<any[]> {
    return [];
  }

  // ============================================================================
  // Webhook Handling
  // ============================================================================

  async handleWebhook?(payload: unknown): Promise<RawItem[]> {
    // Override in subclass if webhooks supported
    console.warn(`Webhook handling not implemented for ${this.id}`);
    return [];
  }

  // ============================================================================
  // Mock Helpers
  // ============================================================================

  protected shouldUseMock(): boolean {
    return this.mockMode || !this.isAuthenticated();
  }

  protected generateMockId(prefix: string): string {
    return `${prefix}-mock-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
  }
}
