// Personal Ops Dashboard - Integration Layer Types
// Unified connector interface and entity mappings

import {
  ActionItem,
  Blocker,
  TimelineEvent,
  FileRecord,
  Project,
} from "@/types/dashboard";

// ============================================================================
// Connector Core Types
// ============================================================================

export type ConnectorId =
  | "ticktick"
  | "google-calendar"
  | "google-tasks"
  | "gmail"
  | "google-drive"
  | "google-people"
  | "feishu-bot"
  | "feishu-calendar"
  | "feishu-drive"
  | "cubox"
  | "openclaw"
  | "hermes"
  | "obsidian"
  | "apple-calendar"
  | "apple-reminders"
  | "apple-contacts";

export type EntityType =
  | "action-item"
  | "blocker"
  | "timeline-event"
  | "file-record"
  | "project"
  | "note"
  | "briefing"
  | "contact";

export type AuthMode =
  | "none"       // No auth required (mock)
  | "api-key"    // API key based
  | "oauth2"     // OAuth 2.0 flow
  | "webhook"    // Webhook verification
  | "session";   // Session/cookie based

export type SyncMode =
  | "manual"     // User triggered
  | "polling"    // Periodic polling
  | "webhook"    // Real-time webhook
  | "hybrid";    // Polling + webhook

export type ConnectorStatus =
  | "planned"    // Not implemented yet
  | "skeleton"   // Interface only
  | "mock"       // Mock data available
  | "real-configured"  // Real credentials configured
  | "real-connected"   // Real connection active
  | "connected"  // Generic connected (backward compat)
  | "error"      // Connection error
  | "disabled";  // Temporarily disabled

export type ConnectorMode =
  | "mock"
  | "skeleton"
  | "real-configured"
  | "real-connected"
  | "error";

// ============================================================================
// Connector Configuration
// ============================================================================

export interface ConnectorConfig {
  id: ConnectorId;
  name: string;
  description: string;
  icon?: string;
  entityTypesSupported: EntityType[];
  authMode: AuthMode;
  syncMode: SyncMode;
  pollInterval?: number; // milliseconds
  webhooks?: string[];
  mockEnabled: boolean;
}

export interface ConnectorCredentials {
  apiKey?: string;
  accessToken?: string;
  refreshToken?: string;
  expiresAt?: string;
  webhookSecret?: string;
  [key: string]: string | undefined;
}

export interface ConnectorState {
  status: ConnectorStatus;
  mode: ConnectorMode;
  lastSyncAt?: string;
  lastError?: string;
  itemsSynced: number;
  healthScore: number; // 0-100
}

// ============================================================================
// Sync Audit Log
// ============================================================================

export interface SyncAuditLog {
  id: string;
  connectorId: ConnectorId;
  mode: ConnectorMode;
  startedAt: string;
  endedAt?: string;
  itemsFetched: number;
  itemsCreated: number;
  itemsUpdated: number;
  itemsSkipped: number;
  errorMessage?: string;
  healthScore: number;
}

// ============================================================================
// Raw External Entities (before normalization)
// ============================================================================

export interface RawActionItem {
  externalId: string;
  source: ConnectorId;
  title: string;
  description?: string;
  status: "todo" | "doing" | "done";
  priority?: 1 | 2 | 3 | "low" | "medium" | "high";
  dueAt?: string;
  tags?: string[];
  projectName?: string;
  url?: string;
  createdAt: string;
  updatedAt: string;
}

export interface RawBlocker {
  externalId: string;
  source: ConnectorId;
  title: string;
  description?: string;
  severity: "low" | "medium" | "high";
  projectName?: string;
  dueAt?: string;
  suggestedNextAction?: string;
  url?: string;
  createdAt: string;
}

export interface RawTimelineEvent {
  externalId: string;
  source: ConnectorId;
  title: string;
  description?: string;
  type: "meeting" | "deadline" | "payment" | "trip" | "submission" | "reminder";
  startAt: string;
  endAt?: string;
  location?: string;
  attendees?: string[];
  projectName?: string;
  critical: boolean;
  url?: string;
}

export interface RawFileRecord {
  externalId: string;
  source: ConnectorId;
  name: string;
  type: "pdf" | "image" | "doc" | "sheet" | "slide" | "other";
  url?: string;
  folder?: string;
  tags?: string[];
  projectName?: string;
  summary?: string;
  uploadedAt: string;
}

export interface RawNote {
  externalId: string;
  source: ConnectorId;
  title: string;
  content: string;
  tags?: string[];
  projectName?: string;
  url?: string;
  createdAt: string;
}

export interface RawBriefingEntry {
  externalId: string;
  source: ConnectorId;
  type: "email" | "slack" | "meeting-notes" | "system" | "obsidian" | "other";
  title: string;
  content?: string;
  summary?: string;
  receivedAt: string;
  priority?: 1 | 2 | 3;
  tags?: string[];
  url?: string;
  projectHint?: string;
  suggestedActions?: string[];
}

// Union type for any raw item
export type RawItem =
  | RawActionItem
  | RawBlocker
  | RawTimelineEvent
  | RawFileRecord
  | RawNote
  | RawBriefingEntry;

// ============================================================================
// Connector Interface
// ============================================================================

export interface Connector {
  // Identity
  id: ConnectorId;
  config: ConnectorConfig;
  state: ConnectorState;

  // Auth
  isAuthenticated(): boolean;
  authenticate(credentials: ConnectorCredentials): Promise<boolean>;
  refreshAuth?(): Promise<boolean>;
  logout(): Promise<void>;

  // Fetch
  fetchActionItems?(options?: FetchOptions): Promise<RawActionItem[]>;
  fetchBlockers?(options?: FetchOptions): Promise<RawBlocker[]>;
  fetchTimelineEvents?(options?: FetchOptions): Promise<RawTimelineEvent[]>;
  fetchFiles?(options?: FetchOptions): Promise<RawFileRecord[]>;
  fetchNotes?(options?: FetchOptions): Promise<RawNote[]>;

  // Sync
  sync(): Promise<SyncResult>;

  // Webhook handling (if supported)
  handleWebhook?(payload: unknown): Promise<RawItem[]>;
}

export interface FetchOptions {
  since?: string;      // ISO date
  limit?: number;
  offset?: number;
  projectFilter?: string;
  typeFilter?: string;
}

export interface SyncResult {
  success: boolean;
  itemsFetched: number;
  itemsCreated: number;
  itemsUpdated: number;
  itemsSkipped: number;
  errors: string[];
  duration: number; // ms
}

// ============================================================================
// Mapping Configuration
// ============================================================================

export interface MappingRule {
  sourceField: string;
  targetField: string;
  transform?: "uppercase" | "lowercase" | "date" | "priority" | "custom";
  customTransform?: (value: unknown) => unknown;
  defaultValue?: unknown;
  required?: boolean;
}

export interface ConnectorMapping {
  connectorId: ConnectorId;
  entityType: EntityType;
  rules: MappingRule[];
  projectLinkingRules?: ProjectLinkingRule[];
}

export interface ProjectLinkingRule {
  source: "title" | "tags" | "folder" | "project-name" | "content";
  pattern: string | RegExp;
  targetProjectId: string;
  confidence: number; // 0-1
}

// ============================================================================
// Integration Events
// ============================================================================

export interface IntegrationEvent {
  type: "sync-start" | "sync-complete" | "sync-error" | "webhook-received" | "auth-refresh";
  connectorId: ConnectorId;
  timestamp: string;
  data?: Record<string, unknown>;
}

export type IntegrationEventListener = (event: IntegrationEvent) => void;
