// Personal Ops Dashboard - Connector Configuration Validation
// Validates environment variables and credentials for each connector

import {
  ConnectorId,
  ConnectorConfig,
  ConnectorCredentials,
  ConnectorMode,
} from "./types";
import { registry } from "./registry";

// ============================================================================
// Configuration Validation Result
// ============================================================================

export interface ConfigValidationResult {
  valid: boolean;
  mode: ConnectorMode;
  missingVars: string[];
  presentVars: string[];
  errors: string[];
  warnings: string[];
  canConnect: boolean;
}

// ============================================================================
// Environment Variable Definitions
// ============================================================================

export interface EnvVarDefinition {
  name: string;
  required: boolean;
  description: string;
  sensitive: boolean;
  format?: string;
}

const envVarDefinitions: Partial<Record<ConnectorId, EnvVarDefinition[]>> = {
  ticktick: [
    {
      name: "TICKTICK_API_KEY",
      required: true,
      description: "TickTick Open API key",
      sensitive: true,
      format: "Bearer token",
    },
    {
      name: "TICKTICK_PROJECT_FILTER",
      required: false,
      description: "Comma-separated list of project IDs to sync (empty = all)",
      sensitive: false,
    },
  ],
  "google-calendar": [
    {
      name: "GOOGLE_CALENDAR_ACCESS_TOKEN",
      required: true,
      description: "OAuth2 access token",
      sensitive: true,
    },
    {
      name: "GOOGLE_CALENDAR_REFRESH_TOKEN",
      required: false,
      description: "OAuth2 refresh token for automatic renewal",
      sensitive: true,
    },
    {
      name: "GOOGLE_CLIENT_ID",
      required: false,
      description: "OAuth2 client ID (for token refresh)",
      sensitive: true,
    },
    {
      name: "GOOGLE_CLIENT_SECRET",
      required: false,
      description: "OAuth2 client secret (for token refresh)",
      sensitive: true,
    },
    {
      name: "GOOGLE_CALENDAR_ID",
      required: false,
      description: "Calendar ID to sync (default: primary)",
      sensitive: false,
      format: "email or 'primary'",
    },
    {
      name: "GOOGLE_CALENDAR_DAYS_BACK",
      required: false,
      description: "Days in past to sync",
      sensitive: false,
      format: "number (default: 14)",
    },
    {
      name: "GOOGLE_CALENDAR_DAYS_FORWARD",
      required: false,
      description: "Days in future to sync",
      sensitive: false,
      format: "number (default: 30)",
    },
  ],
  "google-tasks": [
    {
      name: "GOOGLE_TASKS_ACCESS_TOKEN",
      required: true,
      description: "OAuth2 access token for Google Tasks",
      sensitive: true,
    },
    {
      name: "GOOGLE_TASKS_LIST_ID",
      required: false,
      description: "Specific task list ID to sync (default: all lists)",
      sensitive: false,
    },
  ],
  gmail: [
    {
      name: "GOOGLE_GMAIL_ACCESS_TOKEN",
      required: true,
      description: "OAuth2 access token for Gmail",
      sensitive: true,
    },
    {
      name: "GMAIL_QUERY_FILTER",
      required: false,
      description: "Gmail query filter for fetching emails (default: is:unread OR is:important)",
      sensitive: false,
    },
    {
      name: "GMAIL_MAX_RESULTS",
      required: false,
      description: "Maximum number of emails to fetch per sync",
      sensitive: false,
      format: "number (default: 50)",
    },
  ],
  "google-drive": [
    {
      name: "GOOGLE_DRIVE_ACCESS_TOKEN",
      required: true,
      description: "OAuth2 access token for Google Drive",
      sensitive: true,
    },
    {
      name: "GOOGLE_DRIVE_FOLDER_ID",
      required: false,
      description: "Specific folder ID to sync (default: entire Drive)",
      sensitive: false,
    },
    {
      name: "GOOGLE_DRIVE_INCLUDE_SHARED",
      required: false,
      description: "Include shared files (default: false)",
      sensitive: false,
    },
  ],
  "google-people": [
    {
      name: "GOOGLE_PEOPLE_ACCESS_TOKEN",
      required: true,
      description: "OAuth2 access token for Google People/Contacts",
      sensitive: true,
    },
    {
      name: "GOOGLE_PEOPLE_GROUP_FILTER",
      required: false,
      description: "Contact group ID to filter by",
      sensitive: false,
    },
  ],
  "apple-calendar": [
    {
      name: "APPLE_CALENDAR_AGENT_ENDPOINT",
      required: false,
      description: "macOS local agent endpoint (e.g., http://localhost:3456)",
      sensitive: false,
    },
    {
      name: "APPLE_CALENDAR_CALENDAR_NAMES",
      required: false,
      description: "Comma-separated list of calendar names to sync (empty = all)",
      sensitive: false,
    },
  ],
  "apple-reminders": [
    {
      name: "APPLE_REMINDERS_AGENT_ENDPOINT",
      required: false,
      description: "macOS local agent endpoint (can reuse APPLE_CALENDAR_AGENT_ENDPOINT)",
      sensitive: false,
    },
    {
      name: "APPLE_REMINDERS_LIST_NAMES",
      required: false,
      description: "Comma-separated list of reminder lists to sync (empty = all)",
      sensitive: false,
    },
  ],
  "apple-contacts": [
    {
      name: "APPLE_CONTACTS_AGENT_ENDPOINT",
      required: false,
      description: "macOS local agent endpoint",
      sensitive: false,
    },
    {
      name: "APPLE_CONTACTS_CARDDAV_SERVER",
      required: false,
      description: "CardDAV server URL for iCloud/Apple Contacts sync",
      sensitive: false,
    },
    {
      name: "APPLE_CONTACTS_CARDDAV_USER",
      required: false,
      description: "CardDAV username",
      sensitive: false,
    },
    {
      name: "APPLE_CONTACTS_CARDDAV_PASSWORD",
      required: false,
      description: "CardDAV app-specific password",
      sensitive: true,
    },
  ],
  "feishu-bot": [
    {
      name: "FEISHU_BOT_ACCESS_TOKEN",
      required: true,
      description: "Feishu app access token",
      sensitive: true,
    },
    {
      name: "FEISHU_BOT_WEBHOOK_SECRET",
      required: false,
      description: "Webhook signature verification secret",
      sensitive: true,
    },
    {
      name: "FEISHU_BOT_APP_ID",
      required: false,
      description: "Feishu app ID",
      sensitive: false,
    },
    {
      name: "FEISHU_BOT_ENCRYPT_KEY",
      required: false,
      description: "Message encryption key (if enabled)",
      sensitive: true,
    },
  ],
  "feishu-calendar": [
    {
      name: "FEISHU_CALENDAR_ACCESS_TOKEN",
      required: true,
      description: "Feishu app access token",
      sensitive: true,
    },
    {
      name: "FEISHU_CALENDAR_DAYS_BACK",
      required: false,
      description: "Days in past to sync",
      sensitive: false,
      format: "number (default: 14)",
    },
    {
      name: "FEISHU_CALENDAR_DAYS_FORWARD",
      required: false,
      description: "Days in future to sync",
      sensitive: false,
      format: "number (default: 30)",
    },
  ],
  "feishu-drive": [
    {
      name: "FEISHU_DRIVE_ACCESS_TOKEN",
      required: true,
      description: "Feishu app access token",
      sensitive: true,
    },
  ],
  cubox: [
    {
      name: "CUBOX_SAVE_URL",
      required: true,
      description: "Cubox Save API URL (https://cubox.pro/c/api/save/<token>)",
      sensitive: true,
    },
  ],
  openclaw: [
    {
      name: "OPENCLAW_WEBHOOK_SECRET",
      required: true,
      description: "Webhook signature secret",
      sensitive: true,
    },
  ],
  hermes: [
    {
      name: "HERMES_WEBHOOK_SECRET",
      required: true,
      description: "Webhook signature secret",
      sensitive: true,
    },
  ],
  obsidian: [
    {
      name: "OBSIDIAN_VAULT_PATH",
      required: false,
      description: "Path to local Obsidian vault directory",
      sensitive: false,
      format: "/path/to/vault",
    },
    {
      name: "OBSIDIAN_VAULT_NAME",
      required: false,
      description: "Name of the Obsidian vault",
      sensitive: false,
      format: "My Vault",
    },
  ],
};

// ============================================================================
// Configuration Checker
// ============================================================================

export class ConfigChecker {
  // Get environment variable definitions for a connector
  static getEnvVarDefinitions(id: ConnectorId): EnvVarDefinition[] {
    return envVarDefinitions[id] || [];
  }

  // Check if all required env vars are present
  static checkEnvVars(id: ConnectorId): {
    missing: string[];
    present: string[];
    allRequiredPresent: boolean;
  } {
    const defs = this.getEnvVarDefinitions(id);
    const missing: string[] = [];
    const present: string[] = [];

    for (const def of defs) {
      const value = process.env[def.name];
      if (!value || value.trim() === "") {
        if (def.required) {
          missing.push(def.name);
        }
      } else {
        present.push(def.name);
      }
    }

    return {
      missing,
      present,
      allRequiredPresent: missing.length === 0,
    };
  }

  // Validate configuration for a connector
  static validate(id: ConnectorId): ConfigValidationResult {
    const envCheck = this.checkEnvVars(id);
    const errors: string[] = [];
    const warnings: string[] = [];

    // Get connector from registry
    const connector = registry.get(id);
    const config = registry.getConfig(id);

    // Check for required env vars
    if (envCheck.missing.length > 0) {
      errors.push(`Missing required environment variables: ${envCheck.missing.join(", ")}`);
    }

    // Mode detection — P0 Fix: Never default to mock, use skeleton instead
    let mode: ConnectorMode = "skeleton";
    if (config.mockEnabled) {
      mode = "mock";
    } else if (envCheck.allRequiredPresent) {
      mode = "real-configured";
    } else {
      mode = "skeleton"; // Was "mock" — P0 Fix: skeleton is the default
    }

    // If in registry with credentials, check if authenticated
    let canConnect = false;
    if (connector && envCheck.allRequiredPresent) {
      try {
        canConnect = connector.isAuthenticated();
      } catch {
        canConnect = false;
      }
    }

    // Additional validation based on auth mode
    if (config.authMode === "oauth2") {
      const hasToken = envCheck.present.some((v) => v.includes("ACCESS_TOKEN"));
      const hasRefresh = envCheck.present.some((v) => v.includes("REFRESH_TOKEN"));

      if (hasToken && !hasRefresh) {
        warnings.push("Access token present but no refresh token. Token may expire.");
      }
    }

    // Check for optional but recommended vars
    const defs = this.getEnvVarDefinitions(id);
    const optionalMissing = defs
      .filter((d) => !d.required && !process.env[d.name])
      .map((d) => d.name);

    if (optionalMissing.length > 0) {
      warnings.push(`Optional variables not set: ${optionalMissing.join(", ")}`);
    }

    return {
      valid: errors.length === 0,
      mode,
      missingVars: envCheck.missing,
      presentVars: envCheck.present,
      errors,
      warnings,
      canConnect: envCheck.allRequiredPresent && canConnect,
    };
  }

  // Test connection by attempting a lightweight API call
  static async testConnection(id: ConnectorId): Promise<{
    success: boolean;
    message: string;
    latency?: number;
    details?: Record<string, unknown>;
  }> {
    const validation = this.validate(id);

    if (!validation.valid) {
      return {
        success: false,
        message: `Configuration invalid: ${validation.errors.join("; ")}`,
      };
    }

    const connector = registry.get(id);
    if (!connector) {
      return {
        success: false,
        message: "Connector not registered",
      };
    }

    const startTime = Date.now();

    try {
      // Attempt a lightweight sync (dry run or fetch with limit 1)
      // This varies by connector type
      let testResult: { success: boolean; itemCount?: number; message?: string };

      switch (id) {
        case "ticktick":
          testResult = await this.testTickTick(connector);
          break;
        case "google-calendar":
          testResult = await this.testGoogleCalendar(connector);
          break;
        case "feishu-bot":
          testResult = await this.testFeishuBot(connector);
          break;
        case "feishu-calendar":
          testResult = await this.testFeishuCalendar(connector);
          break;
        default:
          testResult = { success: true, message: "No specific test implemented" };
      }

      const latency = Date.now() - startTime;

      return {
        success: testResult.success,
        message: testResult.message || (testResult.success ? "Connection successful" : "Connection failed"),
        latency,
        details: { itemCount: testResult.itemCount },
      };
    } catch (error) {
      const latency = Date.now() - startTime;
      return {
        success: false,
        message: error instanceof Error ? error.message : "Unknown error during connection test",
        latency,
      };
    }
  }

  // Test TickTick connection
  private static async testTickTick(connector: any): Promise<{ success: boolean; itemCount?: number; message?: string }> {
    try {
      // Try to fetch projects as a lightweight test
      if (connector.fetchProjects) {
        const projects = await connector.fetchProjects();
        return {
          success: true,
          itemCount: projects.length,
          message: `Connected. Found ${projects.length} projects.`,
        };
      }
      // Fallback to fetching a single task
      const items = await connector.fetchActionItems({ limit: 1 });
      return {
        success: true,
        itemCount: items.length,
        message: `Connected. Found ${items.length} tasks.`,
      };
    } catch (error) {
      return {
        success: false,
        message: error instanceof Error ? error.message : "Failed to connect to TickTick",
      };
    }
  }

  // Test Google Calendar connection
  private static async testGoogleCalendar(connector: any): Promise<{ success: boolean; itemCount?: number; message?: string }> {
    try {
      const events = await connector.fetchTimelineEvents({ limit: 1 });
      return {
        success: true,
        itemCount: events.length,
        message: `Connected. Calendar accessible.`,
      };
    } catch (error) {
      return {
        success: false,
        message: error instanceof Error ? error.message : "Failed to connect to Google Calendar",
      };
    }
  }

  // Test Feishu Bot connection
  private static async testFeishuBot(connector: any): Promise<{ success: boolean; itemCount?: number; message?: string }> {
    try {
      // For bot, we just verify the token is valid
      const isAuth = connector.isAuthenticated();
      if (isAuth) {
        return {
          success: true,
          message: "Credentials valid. Ready to receive webhooks.",
        };
      }
      return {
        success: false,
        message: "Authentication check failed",
      };
    } catch (error) {
      return {
        success: false,
        message: error instanceof Error ? error.message : "Failed to validate Feishu Bot",
      };
    }
  }

  // Test Feishu Calendar connection
  private static async testFeishuCalendar(connector: any): Promise<{ success: boolean; itemCount?: number; message?: string }> {
    try {
      // Try to get primary calendar
      const calendarId = await connector.getPrimaryCalendarId?.();
      const events = await connector.fetchTimelineEvents({ limit: 1 });
      return {
        success: true,
        itemCount: events.length,
        message: calendarId ? `Connected. Calendar ID: ${calendarId.slice(0, 8)}...` : "Connected.",
      };
    } catch (error) {
      return {
        success: false,
        message: error instanceof Error ? error.message : "Failed to connect to Feishu Calendar",
      };
    }
  }

  // Get all connectors config status
  static getAllConfigStatus(): Record<ConnectorId, ConfigValidationResult> {
    const statuses = {} as Record<ConnectorId, ConfigValidationResult>;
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
      statuses[id] = this.validate(id);
    }

    return statuses;
  }
}

// Export singleton methods
export const configChecker = ConfigChecker;
