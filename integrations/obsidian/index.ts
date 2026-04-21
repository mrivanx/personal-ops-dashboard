// Obsidian Connector
// Integrates local Obsidian vault with the dashboard

import { BaseConnector } from "../base-connector";
import type {
  ConnectorConfig,
  RawFileRecord,
  RawActionItem,
  RawNote,
  FetchOptions,
} from "../types";
import type {
  ObsidianNote,
  ObsidianTask,
  ParsedObsidianNote,
  EnrichedObsidianNote,
  ObsidianIngestResult,
  ObsidianConnectorConfig,
} from "./types";
import {
  createVaultScanner,
  VaultScanner,
  mockNotes,
  requestVaultAccess,
  scanVaultWithHandle,
} from "./scanner";
import {
  parseNote,
  parseNotes,
  parseFrontmatter,
  parseTasks,
  parseLinks,
  parseTags,
} from "./parser";
import {
  mapObsidianNote,
  enrichObsidianNote,
  processObsidianBatch,
  filterObsidianNotes,
  ObsidianBatchResult,
} from "./mapper";
import {
  openNoteInObsidian,
  createNoteInObsidian,
  appendToDailyNote,
  searchInObsidian,
  openVault,
  openObsidianNote,
} from "./uri";

// Re-export types and utilities
export type {
  ObsidianNote,
  ObsidianTask,
  ObsidianFrontmatter,
  ObsidianLink,
  ParsedObsidianNote,
  EnrichedObsidianNote,
  ObsidianIngestResult,
  ObsidianConnectorConfig,
} from "./types";

export {
  parseNote,
  parseFrontmatter,
  parseTasks,
  parseLinks,
  parseTags,
  openNoteInObsidian,
  createNoteInObsidian,
  appendToDailyNote,
  searchInObsidian,
};

// ============================================================================
// Connector Implementation
// ============================================================================

export class ObsidianConnector extends BaseConnector {
  id = "obsidian" as const;
  private vaultPath: string;
  private vaultName: string;
  private scanner: VaultScanner;
  private useMock: boolean;

  constructor(config?: Partial<ObsidianConnectorConfig>) {
    super({
      id: "obsidian",
      name: "Obsidian Vault",
      description: "Local Obsidian vault integration",
      entityTypesSupported: ["file-record", "action-item", "note"],
      authMode: "none", // Local file system access
      syncMode: "polling",
      pollInterval: 5 * 60 * 1000, // 5 minutes
      mockEnabled: false,
    });

    this.vaultPath =
      config?.vaultPath ||
      process.env.OBSIDIAN_VAULT_PATH ||
      "/Users/mrivan/Library/CloudStorage/OneDrive-Personal/Obsidian";
    this.vaultName =
      config?.vaultName || process.env.OBSIDIAN_VAULT_NAME || "Obsidian";
    this.useMock = !this.vaultPath;
    this.scanner = createVaultScanner(this.vaultPath, this.useMock);
  }

  protected async validateCredentials(): Promise<boolean> {
    if (this.useMock || this.mockMode) return true;

    // Real mode: Check if vault path exists and is readable
    // In browser environment, this would be limited
    // In real implementation, would use Node.js fs
    try {
      console.log(`[Obsidian] Validating vault path: ${this.vaultPath}`);
      return true;
    } catch (error) {
      console.error("[Obsidian] Vault validation failed:", error);
      return false;
    }
  }

  // ============================================================================
  // Fetch Methods
  // ============================================================================

  async fetchFiles(options?: FetchOptions): Promise<RawFileRecord[]> {
    const scan = await this.scanner.scan({
      since: options?.since,
    });

    return scan.notes.map((note) => {
      const parsed = parseNote(note);
      const result = mapObsidianNote(note);
      return result.fileRecord!;
    });
  }

  async fetchActionItems(options?: FetchOptions): Promise<RawActionItem[]> {
    const scan = await this.scanner.scan({
      since: options?.since,
    });

    const items: RawActionItem[] = [];

    for (const note of scan.notes) {
      const result = mapObsidianNote(note);
      if (result.actionItems) {
        items.push(...result.actionItems);
      }
    }

    return items;
  }

  async fetchNotes(options?: FetchOptions): Promise<RawNote[]> {
    const scan = await this.scanner.scan({
      since: options?.since,
    });

    return scan.notes.map((note) => ({
      externalId: `obsidian-${note.path}`,
      source: "obsidian",
      title: note.name,
      content: note.content.substring(0, 1000), // Truncated for display
      tags: parseTags(note.content),
      createdAt: new Date(note.stat.ctime).toISOString(),
    }));
  }

  // ============================================================================
  // Enhanced Sync
  // ============================================================================

  async syncVault(options?: FetchOptions): Promise<{
    notes: EnrichedObsidianNote[];
    batchResult: ObsidianBatchResult;
    summary: {
      total: number;
      withTasks: number;
      withProjectLink: number;
      actionItemsCreated: number;
      dailyNotes: number;
      recentUpdates: number;
    };
  }> {
    const scan = await this.scanner.scan({
      since: options?.since,
    });

    const enriched = scan.notes.map((note) => enrichObsidianNote(note));
    const batchResult = processObsidianBatch(scan.notes);

    const recentUpdates = scan.notes.filter((n) => {
      const hours =
        (Date.now() - new Date(n.stat.mtime).getTime()) / (1000 * 60 * 60);
      return hours < 48;
    }).length;

    return {
      notes: enriched,
      batchResult,
      summary: {
        total: scan.stats.totalNotes,
        withTasks: scan.stats.totalTasks,
        withProjectLink: batchResult.summary.withProjectLink,
        actionItemsCreated: batchResult.summary.actionItemsCreated,
        dailyNotes: scan.stats.dailyNotes,
        recentUpdates,
      },
    };
  }

  // ============================================================================
  // Obsidian-Specific Methods
  // ============================================================================

  async getDailyNotes(): Promise<EnrichedObsidianNote[]> {
    const scan = await this.scanner.scan();
    return scan.dailyNotes.map((note) => enrichObsidianNote(note));
  }

  async getPendingTasks(): Promise<ObsidianTask[]> {
    return this.scanner.getPendingTasks();
  }

  async getRecentNotes(hours: number = 48): Promise<EnrichedObsidianNote[]> {
    const notes = await this.scanner.getRecentNotes(hours);
    return notes.map((note) => enrichObsidianNote(note));
  }

  async getNotesByFolder(folder: string): Promise<EnrichedObsidianNote[]> {
    const notes = await this.scanner.getNotesByFolder(folder);
    return notes.map((note) => enrichObsidianNote(note));
  }

  async searchNotes(query: string): Promise<EnrichedObsidianNote[]> {
    const scan = await this.scanner.scan();
    const filtered = scan.notes.filter(
      (n) =>
        n.name.toLowerCase().includes(query.toLowerCase()) ||
        n.content.toLowerCase().includes(query.toLowerCase())
    );
    return filtered.map((note) => enrichObsidianNote(note));
  }

  // ============================================================================
  // URI Actions
  // ============================================================================

  openNote(note: ObsidianNote): void {
    const uri = openObsidianNote(note, this.vaultName);
    if (typeof window !== "undefined") {
      window.location.href = uri;
    }
  }

  createNote(name: string, content?: string): string {
    return createNoteInObsidian(name, content, this.vaultName);
  }

  appendToDaily(content: string): string {
    return appendToDailyNote(content, this.vaultName);
  }

  search(query: string): string {
    return searchInObsidian(query, this.vaultName);
  }

  // ============================================================================
  // Configuration
  // ============================================================================

  getVaultInfo(): {
    path: string;
    name: string;
    mode: "mock" | "real";
    status: "connected" | "disconnected";
  } {
    return {
      path: this.vaultPath,
      name: this.vaultName,
      mode: this.useMock ? "mock" : "real",
      status: this.isAuthenticated() ? "connected" : "disconnected",
    };
  }

  setVaultPath(path: string): void {
    this.vaultPath = path;
    this.scanner = createVaultScanner(path, this.useMock);
  }
}

export const obsidianConnector = new ObsidianConnector();
