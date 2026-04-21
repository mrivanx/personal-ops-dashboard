// Personal Ops Dashboard - Integration Layer
// Barrel export for all integration modules

// Core types and base classes
export * from "./types";
export {
  type Connector,
  type ConnectorId,
  type ConnectorConfig,
  type ConnectorState,
  type ConnectorStatus,
  type ConnectorMode,
  type EntityType,
  type SyncAuditLog,
  type SyncResult,
  type RawActionItem,
  type RawBlocker,
  type RawTimelineEvent,
  type RawFileRecord,
  type RawNote,
  type RawItem,
} from "./types";

export { BaseConnector } from "./base-connector";

// Connector instances
export { registry } from "./registry";
export { ticktickConnector } from "./ticktick";
export { googleCalendarConnector } from "./google-calendar";
export { googleTasksConnector } from "./google-tasks";
export { gmailConnector } from "./gmail";
export { googleDriveConnector } from "./google-drive";
export { googlePeopleConnector } from "./google-people";
export { feishuBotConnector } from "./feishu/bot";
export { feishuCalendarConnector } from "./feishu/calendar";
export { feishuDriveConnector } from "./feishu/drive";
export { cuboxConnector } from "./cubox";
export { openclawConnector } from "./openclaw";
export { hermesConnector } from "./hermes";
export { obsidianConnector } from "./obsidian";
export { appleCalendarConnector } from "./apple-calendar";
export { appleRemindersConnector } from "./apple-reminders";
export { appleContactsConnector } from "./apple-contacts";

// Register all connectors with the registry
// This ensures they are available for SyncAll and other operations
import { registry } from "./registry";
import { ticktickConnector } from "./ticktick";
import { googleCalendarConnector } from "./google-calendar";
import { googleTasksConnector } from "./google-tasks";
import { gmailConnector } from "./gmail";
import { googleDriveConnector } from "./google-drive";
import { googlePeopleConnector } from "./google-people";
import { feishuBotConnector } from "./feishu/bot";
import { feishuCalendarConnector } from "./feishu/calendar";
import { feishuDriveConnector } from "./feishu/drive";
import { cuboxConnector } from "./cubox";
import { openclawConnector } from "./openclaw";
import { hermesConnector } from "./hermes";
import { obsidianConnector } from "./obsidian";
import { appleCalendarConnector } from "./apple-calendar";
import { appleRemindersConnector } from "./apple-reminders";
import { appleContactsConnector } from "./apple-contacts";

// Only register on client side
if (typeof window !== "undefined") {
  // Register all connectors
  registry.register(ticktickConnector);
  registry.register(googleCalendarConnector);
  registry.register(googleTasksConnector);
  registry.register(gmailConnector);
  registry.register(googleDriveConnector);
  registry.register(googlePeopleConnector);
  registry.register(feishuBotConnector);
  registry.register(feishuCalendarConnector);
  registry.register(feishuDriveConnector);
  registry.register(cuboxConnector);
  registry.register(openclawConnector);
  registry.register(hermesConnector);
  registry.register(obsidianConnector);
  registry.register(appleCalendarConnector);
  registry.register(appleRemindersConnector);
  registry.register(appleContactsConnector);

  console.log("[Integrations] Registered", registry.getAll().length, "connectors");
}

// Cubox exports
export type {
  CuboxItem,
  CuboxAPIItem,
  CuboxAPIHighlight,
  EnrichedCuboxFile,
  CuboxSyncResult,
} from "./cubox/types";

// OpenClaw exports
export type {
  OpenClawSignal,
  EnrichedOpenClawSignal,
  OpenClawBatchResult,
  OpenClawIngestResult,
} from "./openclaw/mapper";

// Hermes exports
export type {
  HermesMessage,
  HermesSignalItem,
  EnrichedHermesSignal,
  HermesBatchResult,
  HermesIngestResult,
} from "./hermes/mapper";

// Feishu Drive exports
export type {
  FeishuFile,
  FeishuDriveEvent,
  EnrichedFeishuFile,
  FeishuFileIngestResult,
  FeishuBatchResult,
} from "./feishu/drive/mapper";

// Obsidian exports
export type {
  ObsidianNote,
  ObsidianTask,
  ObsidianFrontmatter,
  ObsidianLink,
  ParsedObsidianNote,
  EnrichedObsidianNote,
  ObsidianIngestResult,
} from "./obsidian";

// Ingestion Bus
export {
  ingestionBus,
  registerConnector,
  type IngestedItem,
  type NormalizedItem,
  type IngestionBatch,
  type UnifiedConnector,
} from "./ingestion-bus";

// Config check
export {
  ConfigChecker,
  configChecker,
  type ConfigValidationResult,
  type EnvVarDefinition,
} from "./config-check";

// Sync engine
export {
  SyncEngine,
  createSyncEngine,
  quickSync,
  getDashboardId,
  setIdMapping,
  getIdMappingStats,
  type SyncStrategy,
  type SyncOptions,
  type SyncSummary,
  type PreviewItem,
  type FieldChange,
} from "./sync-engine";

// Source of truth
export {
  getSourceRules,
  getFieldRule,
  resolveFieldValue,
  isFieldReadOnly,
  getReadOnlyFields,
  getEditableFields,
  detectConflicts,
  resolveStatus,
  getSourceOfTruthSummary,
  type FieldOwnership,
  type FieldRule,
  type EntitySourceRules,
  type Conflict,
} from "./source-of-truth";

// Integration mappers (from lib)
export {
  mapToActionItem,
  mapToBlocker,
  mapToTimelineEvent,
  mapToFileRecord,
  mapNoteToActionItem,
  processIngestionBatch,
  type IngestionResult,
} from "@/lib/integration-mappers";

// Project linking (from lib)
export {
  projectLinkingRules,
  linkToProject,
  shouldAutoLink,
  shouldSuggest,
  LINKING_THRESHOLDS,
  type ProjectLinkingRule,
  type LinkingResult,
} from "@/lib/project-linking";
