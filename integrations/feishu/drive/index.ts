// Feishu Drive Connector
// Enhanced to support real mode + webhook ingestion

import { BaseConnector } from "../../base-connector";
import {
  ConnectorConfig,
  RawFileRecord,
  FetchOptions,
} from "../../types";
import {
  FeishuFile,
  FeishuDriveEvent,
  mapFeishuFile,
  processFeishuBatch,
  processFeishuDriveEvent,
  enrichFeishuFile,
  EnrichedFeishuFile,
  FeishuFileIngestResult,
  FeishuBatchResult,
  filterFeishuFiles,
} from "./mapper";

// Re-export types
export type {
  FeishuFile,
  FeishuDriveEvent,
  EnrichedFeishuFile,
  FeishuFileIngestResult,
  FeishuBatchResult,
} from "./mapper";

// Feishu OpenAPI Configuration
const FEISHU_API_BASE = "https://open.feishu.cn/open-apis";
const DRIVE_API_VERSION = "v1";

// ============================================================================
// Mock Data (for demo/development)
// ============================================================================

const mockFeishuFiles: FeishuFile[] = [
  {
    token: "feishu-doc-001",
    name: "TerraTact Business Plan v3",
    type: "file",
    mime_type: "application/vnd.feishu.doc",
    doc_type: "doc",
    size: 1024000,
    owner_id: "user-001",
    owner_name: "User",
    create_time: new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString(),
    modify_time: new Date(Date.now() - 2 * 60 * 60 * 1000).toISOString(),
    url: "https://www.feishu.cn/docx/feishu-doc-001",
    parent_token: "folder-business",
    parent_path: "Business/TerraTact",
    revision: 8,
  },
  {
    token: "feishu-sheet-001",
    name: "Costa Rica Budget 2025",
    type: "file",
    mime_type: "application/vnd.feishu.sheet",
    doc_type: "sheet",
    size: 204800,
    owner_id: "user-001",
    owner_name: "User",
    create_time: new Date(Date.now() - 14 * 24 * 60 * 60 * 1000).toISOString(),
    modify_time: new Date(Date.now() - 1 * 24 * 60 * 60 * 1000).toISOString(),
    url: "https://www.feishu.cn/sheets/feishu-sheet-001",
    parent_token: "folder-travel",
    parent_path: "Travel/Costa Rica",
    revision: 5,
  },
  {
    token: "feishu-slide-001",
    name: "Teaching Portfolio Presentation",
    type: "file",
    mime_type: "application/vnd.feishu.slide",
    doc_type: "slide",
    size: 5120000,
    owner_id: "user-001",
    owner_name: "User",
    create_time: new Date(Date.now() - 21 * 24 * 60 * 60 * 1000).toISOString(),
    modify_time: new Date(Date.now() - 3 * 24 * 60 * 60 * 1000).toISOString(),
    url: "https://www.feishu.cn/slides/feishu-slide-001",
    parent_token: "folder-academic",
    parent_path: "Academic/YAU",
    revision: 12,
  },
  {
    token: "feishu-doc-002",
    name: "Course Syllabus - Spring 2025",
    type: "file",
    mime_type: "application/vnd.feishu.doc",
    doc_type: "doc",
    size: 512000,
    owner_id: "user-001",
    owner_name: "User",
    create_time: new Date(Date.now() - 45 * 24 * 60 * 60 * 1000).toISOString(),
    modify_time: new Date(Date.now() - 6 * 60 * 60 * 1000).toISOString(),
    url: "https://www.feishu.cn/docx/feishu-doc-002",
    parent_token: "folder-teaching",
    parent_path: "Teaching/Courses",
    revision: 15,
  },
  {
    token: "feishu-doc-003",
    name: "YAU Application Materials",
    type: "file",
    mime_type: "application/vnd.feishu.doc",
    doc_type: "doc",
    size: 1024000,
    owner_id: "user-001",
    owner_name: "User",
    create_time: new Date(Date.now() - 60 * 24 * 60 * 60 * 1000).toISOString(),
    modify_time: new Date(Date.now() - 5 * 60 * 60 * 1000).toISOString(),
    url: "https://www.feishu.cn/docx/feishu-doc-003",
    parent_token: "folder-academic",
    parent_path: "Academic/YAU",
    revision: 3,
  },
];

// Folder to project mapping
const folderProjectMap: Record<string, string> = {
  "folder-business": "Coffactor / TerraTact Business",
  "folder-travel": "Costa Rica COE Trip",
  "folder-academic": "YAU Lecturer Application",
  "folder-teaching": "Teaching Operations",
  "folder-personal": "Personal Admin / Docs",
};

export class FeishuDriveConnector extends BaseConnector {
  id = "feishu-drive" as const;
  private folderTokens: string[] = [];

  constructor() {
    super({
      id: "feishu-drive",
      name: "Feishu Drive",
      description: "Sync documents from Feishu Drive/Docs",
      entityTypesSupported: ["file-record"],
      authMode: "oauth2",
      syncMode: "hybrid", // Polling + Webhook
      pollInterval: 30 * 60 * 1000, // 30 minutes
      mockEnabled: false,
    });
  }

  protected async validateCredentials(): Promise<boolean> {
    if (this.mockMode) return true;

    // Real mode: Validate access token by making a test API call
    if (!this.credentials.accessToken) return false;

    try {
      const response = await fetch(`${FEISHU_API_BASE}/auth/v3/tenant_access_token/internal`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          app_id: this.credentials.appId,
          app_secret: this.credentials.appSecret,
        }),
      });

      return response.ok;
    } catch (error) {
      console.error("[Feishu Drive] Credential validation failed:", error);
      return false;
    }
  }

  // ============================================================================
  // Webhook Handling (Real Mode)
  // ============================================================================

  async handleWebhook(payload: unknown): Promise<RawFileRecord[]> {
    const event = this.validateWebhookPayload(payload);

    if (!event) {
      console.warn("[Feishu Drive] Invalid webhook payload received");
      return [];
    }

    // Process event through mapper
    const result = processFeishuDriveEvent(event);

    // Log ingestion
    console.log(
      `[Feishu Drive] Event ${event.event_type} for ${event.file.name} → ` +
      `${result.destinations.join(", ")}`
    );

    return [result.fileRecord];
  }

  private validateWebhookPayload(payload: unknown): FeishuDriveEvent | null {
    if (!payload || typeof payload !== "object") return null;

    const p = payload as Record<string, unknown>;

    // Check for valid Feishu Drive event structure
    const eventType = p.event_type as string;
    const file = p.file as FeishuFile;
    const timestamp = p.timestamp as string;

    if (!eventType || !file || !timestamp) return null;

    // Validate event type
    const validEventTypes = ["file.created", "file.updated", "file.moved", "file.shared", "file.deleted"];
    if (!validEventTypes.includes(eventType)) return null;

    // Validate file structure
    if (!file.token || !file.name || !file.modify_time) return null;

    return {
      event_type: eventType as FeishuDriveEvent["event_type"],
      file,
      timestamp,
      actor: p.actor as FeishuDriveEvent["actor"],
      old_parent_token: p.old_parent_token as string | undefined,
      new_parent_token: p.new_parent_token as string | undefined,
    };
  }

  // ============================================================================
  // Real API Methods
  // ============================================================================

  /**
   * List files in a folder
   * GET https://open.feishu.cn/open-apis/drive/v1/files/{folderToken}/children
   */
  async listFolder(folderToken: string, options?: { pageSize?: number }): Promise<FeishuFile[]> {
    if (this.shouldUseMock()) {
      return mockFeishuFiles.filter(f => f.parent_token === folderToken);
    }

    const accessToken = this.credentials.accessToken || process.env.FEISHU_ACCESS_TOKEN;
    if (!accessToken) {
      throw new Error("Feishu access token not configured");
    }

    try {
      const response = await fetch(
        `${FEISHU_API_BASE}/drive/${DRIVE_API_VERSION}/files/${folderToken}/children?page_size=${options?.pageSize || 200}`,
        {
          headers: {
            "Authorization": `Bearer ${accessToken}`,
            "Content-Type": "application/json",
          },
        }
      );

      if (!response.ok) {
        if (response.status === 401) {
          throw new Error("Feishu authentication failed. Check access token.");
        }
        throw new Error(`Feishu API error: ${response.status} ${response.statusText}`);
      }

      const data = await response.json();
      return (data.data?.files || []).map((f: any) => this.transformApiFile(f));
    } catch (error) {
      console.error("[Feishu Drive] listFolder error:", error);
      throw error;
    }
  }

  /**
   * Search files
   * GET https://open.feishu.cn/open-apis/drive/v1/files/search
   */
  async searchFiles(query: string, options?: { limit?: number }): Promise<FeishuFile[]> {
    if (this.shouldUseMock()) {
      return mockFeishuFiles.filter(f =>
        f.name.toLowerCase().includes(query.toLowerCase())
      );
    }

    const accessToken = this.credentials.accessToken || process.env.FEISHU_ACCESS_TOKEN;
    if (!accessToken) {
      throw new Error("Feishu access token not configured");
    }

    try {
      const response = await fetch(
        `${FEISHU_API_BASE}/drive/${DRIVE_API_VERSION}/files/search?query=${encodeURIComponent(query)}&page_size=${options?.limit || 50}`,
        {
          headers: {
            "Authorization": `Bearer ${accessToken}`,
            "Content-Type": "application/json",
          },
        }
      );

      if (!response.ok) {
        throw new Error(`Feishu API error: ${response.status}`);
      }

      const data = await response.json();
      return (data.data?.files || []).map((f: any) => this.transformApiFile(f));
    } catch (error) {
      console.error("[Feishu Drive] searchFiles error:", error);
      throw error;
    }
  }

  /**
   * Get file metadata
   * GET https://open.feishu.cn/open-apis/drive/v1/files/{fileToken}/meta
   */
  async getFileMetadata(fileToken: string): Promise<FeishuFile | null> {
    if (this.shouldUseMock()) {
      return mockFeishuFiles.find(f => f.token === fileToken) || null;
    }

    const accessToken = this.credentials.accessToken || process.env.FEISHU_ACCESS_TOKEN;
    if (!accessToken) return null;

    try {
      const response = await fetch(
        `${FEISHU_API_BASE}/drive/${DRIVE_API_VERSION}/files/${fileToken}/meta`,
        {
          headers: {
            "Authorization": `Bearer ${accessToken}`,
            "Content-Type": "application/json",
          },
        }
      );

      if (!response.ok) return null;

      const data = await response.json();
      return this.transformApiFile(data.data);
    } catch (error) {
      console.error("[Feishu Drive] getFileMetadata error:", error);
      return null;
    }
  }

  // ============================================================================
  // Fetch Methods (Interface Implementation)
  // ============================================================================

  async fetchFiles(options?: FetchOptions): Promise<RawFileRecord[]> {
    if (this.shouldUseMock()) {
      return this.fetchMockFiles(options);
    }

    // Real mode: Fetch from configured folders
    const allFiles: FeishuFile[] = [];

    for (const folderToken of this.folderTokens) {
      try {
        const files = await this.listFolder(folderToken);
        allFiles.push(...files);
      } catch (error) {
        console.warn(`[Feishu Drive] Failed to fetch folder ${folderToken}:`, error);
      }
    }

    // Apply time filter
    if (options?.since) {
      const since = new Date(options.since);
      return allFiles
        .filter(f => new Date(f.modify_time) >= since)
        .map(f => mapFeishuFile(f).fileRecord);
    }

    return allFiles.map(f => mapFeishuFile(f).fileRecord);
  }

  private async fetchMockFiles(options?: FetchOptions): Promise<RawFileRecord[]> {
    await new Promise(resolve => setTimeout(resolve, 700));

    let files = [...mockFeishuFiles];

    if (options?.since) {
      const since = new Date(options.since);
      files = files.filter(f => new Date(f.modify_time) >= since);
    }

    return files.map(f => mapFeishuFile(f).fileRecord);
  }

  // ============================================================================
  // Enhanced Sync - Returns enriched data
  // ============================================================================

  async syncDriveFiles(options?: FetchOptions): Promise<{
    files: EnrichedFeishuFile[];
    batchResult: FeishuBatchResult;
    summary: {
      total: number;
      actionable: number;
      linked: number;
      recentlyUpdated: number;
      byCategory: Record<string, number>;
    };
  }> {
    const files = this.shouldUseMock()
      ? mockFeishuFiles
      : await this.fetchAllFilesFromDrive(options);

    const batchResult = processFeishuBatch(files);

    const enriched = files.map(f => enrichFeishuFile(f));

    return {
      files: enriched,
      batchResult,
      summary: {
        total: files.length,
        actionable: enriched.filter(f => f.isActionable).length,
        linked: enriched.filter(f => f.projectLink.projectId).length,
        recentlyUpdated: enriched.filter(f => {
          const days = (Date.now() - new Date(f.modify_time).getTime()) / (1000 * 60 * 60 * 24);
          return days < 2;
        }).length,
        byCategory: batchResult.summary.byCategory,
      },
    };
  }

  private async fetchAllFilesFromDrive(options?: FetchOptions): Promise<FeishuFile[]> {
    const allFiles: FeishuFile[] = [];

    // Fetch from root folders
    const rootFolders = this.folderTokens.length > 0
      ? this.folderTokens
      : ["folder-business", "folder-travel", "folder-academic", "folder-teaching"];

    for (const folderToken of rootFolders) {
      try {
        const files = await this.listFolder(folderToken);
        allFiles.push(...files);
      } catch (error) {
        console.warn(`[Feishu Drive] Failed to fetch folder ${folderToken}:`, error);
      }
    }

    return allFiles;
  }

  // ============================================================================
  // Connector Configuration
  // ============================================================================

  setFolderTokens(tokens: string[]): void {
    this.folderTokens = tokens;
  }

  getConnectorStatus(): {
    mode: "mock" | "real";
    status: "connected" | "disconnected" | "error";
    folderCount: number;
    lastSyncAt?: string;
  } {
    return {
      mode: this.shouldUseMock() ? "mock" : "real",
      status: this.isAuthenticated() ? "connected" : "disconnected",
      folderCount: this.folderTokens.length,
    };
  }

  // ============================================================================
  // Private Helpers
  // ============================================================================

  private transformApiFile(apiFile: any): FeishuFile {
    return {
      token: apiFile.token,
      name: apiFile.name,
      type: apiFile.type,
      mime_type: apiFile.mime_type,
      doc_type: apiFile.doc_type,
      size: apiFile.size,
      owner_id: apiFile.owner_id,
      owner_name: apiFile.owner_name,
      create_time: apiFile.create_time,
      modify_time: apiFile.modify_time,
      url: apiFile.url,
      parent_token: apiFile.parent_token,
      parent_path: apiFile.path,
      revision: apiFile.revision,
      is_starred: apiFile.is_starred,
      is_deleted: apiFile.is_deleted,
    };
  }
}

export const feishuDriveConnector = new FeishuDriveConnector();
