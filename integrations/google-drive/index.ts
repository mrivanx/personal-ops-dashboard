// Google Drive Connector
// Maps Google Drive files to FileRecord
// API: https://developers.google.com/drive/api/reference/rest

import { BaseConnector } from "../base-connector";
import { RawFileRecord, FetchOptions } from "../types";

const GOOGLE_DRIVE_API_BASE = "https://www.googleapis.com/drive/v3";

interface GoogleDriveFile {
  id: string;
  name: string;
  mimeType: string;
  createdTime?: string;
  modifiedTime?: string;
  webViewLink?: string;
  webContentLink?: string;
  size?: string;
  owners?: Array<{ displayName: string; emailAddress: string }>;
  parents?: string[];
  properties?: Record<string, string>;
  description?: string;
}

// MIME type to file type mapping
const mimeTypeMap: Record<string, RawFileRecord["type"]> = {
  "application/pdf": "pdf",
  "application/vnd.google-apps.document": "doc",
  "application/vnd.google-apps.spreadsheet": "sheet",
  "application/vnd.google-apps.presentation": "slide",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document": "doc",
  "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet": "sheet",
  "application/vnd.openxmlformats-officedocument.presentationml.presentation": "slide",
  "image/jpeg": "image",
  "image/png": "image",
  "image/gif": "image",
  "image/svg+xml": "image",
};

// Mock data
const mockDriveFiles: GoogleDriveFile[] = [
  {
    id: "drive-001",
    name: "Costa Rica COE Application.pdf",
    mimeType: "application/pdf",
    createdTime: new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString(),
    modifiedTime: new Date(Date.now() - 2 * 24 * 60 * 60 * 1000).toISOString(),
    webViewLink: "https://drive.google.com/file/d/drive-001/view",
    size: "2048000",
    owners: [{ displayName: "User", emailAddress: "user@example.com" }],
    description: "Complete COE application with supporting documents",
  },
  {
    id: "drive-002",
    name: "TerraTact Pitch Deck v3",
    mimeType: "application/vnd.google-apps.presentation",
    createdTime: new Date(Date.now() - 14 * 24 * 60 * 60 * 1000).toISOString(),
    modifiedTime: new Date(Date.now() - 3 * 24 * 60 * 60 * 1000).toISOString(),
    webViewLink: "https://docs.google.com/presentation/d/drive-002/edit",
    owners: [{ displayName: "User", emailAddress: "user@example.com" }],
    description: "Seed round investor presentation",
  },
  {
    id: "drive-003",
    name: "Teaching Portfolio",
    mimeType: "application/vnd.google-apps.document",
    createdTime: new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString(),
    modifiedTime: new Date(Date.now() - 1 * 24 * 60 * 60 * 1000).toISOString(),
    webViewLink: "https://docs.google.com/document/d/drive-003/edit",
    owners: [{ displayName: "User", emailAddress: "user@example.com" }],
    description: "YAU lecturer application portfolio",
  },
  {
    id: "drive-004",
    name: "Tax Documents 2024.xlsx",
    mimeType: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    createdTime: new Date(Date.now() - 60 * 24 * 60 * 60 * 1000).toISOString(),
    modifiedTime: new Date(Date.now() - 5 * 24 * 60 * 60 * 1000).toISOString(),
    webViewLink: "https://drive.google.com/file/d/drive-004/view",
    size: "512000",
    owners: [{ displayName: "User", emailAddress: "user@example.com" }],
    description: "Tax filing documents and calculations",
  },
];

export class GoogleDriveConnector extends BaseConnector {
  id = "google-drive" as const;

  constructor() {
    super({
      id: "google-drive",
      name: "Google Drive",
      description: "Sync files from Google Drive",
      entityTypesSupported: ["file-record"],
      authMode: "oauth2",
      syncMode: "polling",
      pollInterval: 30 * 60 * 1000,
      mockEnabled: false,
    });
  }

  protected async validateCredentials(): Promise<boolean> {
    if (this.mockMode) return true;
    return !!this.credentials.accessToken || !!process.env.GOOGLE_DRIVE_ACCESS_TOKEN;
  }

  async fetchFiles(options?: FetchOptions): Promise<RawFileRecord[]> {
    if (this.shouldUseMock()) {
      return this.fetchMockFiles(options);
    }
    return this.fetchRealFiles(options);
  }

  private async fetchRealFiles(options?: FetchOptions): Promise<RawFileRecord[]> {
    const accessToken = this.credentials.accessToken || process.env.GOOGLE_DRIVE_ACCESS_TOKEN;
    if (!accessToken) {
      throw new Error("Google Drive access token not configured");
    }

    try {
      // Query: modified recently, not trashed
      const since = options?.since
        ? new Date(options.since).toISOString()
        : new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString();

      const query = `modifiedTime > '${since}' and trashed = false and mimeType != 'application/vnd.google-apps.folder'`;

      const params = new URLSearchParams({
        q: query,
        pageSize: String(options?.limit || 100),
        fields: "files(id,name,mimeType,createdTime,modifiedTime,webViewLink,size,owners,description)",
        orderBy: "modifiedTime desc",
      });

      const response = await fetch(`${GOOGLE_DRIVE_API_BASE}/files?${params}`, {
        headers: { Authorization: `Bearer ${accessToken}` },
      });

      if (!response.ok) {
        throw new Error(`Google Drive API error: ${response.status}`);
      }

      const data = await response.json();
      const files: GoogleDriveFile[] = data.files || [];

      return files.map((file) => this.normalizeFile(file));
    } catch (error) {
      console.error("Google Drive fetch error:", error);
      throw error;
    }
  }

  private async fetchMockFiles(options?: FetchOptions): Promise<RawFileRecord[]> {
    await new Promise((resolve) => setTimeout(resolve, 600));
    let files = [...mockDriveFiles];

    if (options?.since) {
      const since = new Date(options.since);
      files = files.filter((f) => {
        const modified = f.modifiedTime ? new Date(f.modifiedTime) : new Date();
        return modified >= since;
      });
    }

    if (options?.limit) {
      files = files.slice(0, options.limit);
    }

    return files.map((f) => this.normalizeFile(f));
  }

  private normalizeFile(file: GoogleDriveFile): RawFileRecord {
    const type = mimeTypeMap[file.mimeType] || "other";

    return {
      externalId: file.id,
      source: "google-drive",
      name: file.name,
      type,
      uploadedAt: file.modifiedTime || file.createdTime || new Date().toISOString(),
      url: file.webViewLink || file.webContentLink,
      folder: file.parents?.[0],
      tags: file.properties ? Object.values(file.properties) : undefined,
      summary: file.description,
    };
  }

  private inferCategory(name: string, description?: string): string {
    const text = `${name} ${description || ""}`.toLowerCase();

    if (text.includes("tax") || text.includes("finance") || text.includes("invoice")) {
      return "Financial Document";
    }
    if (text.includes("pitch") || text.includes("investor") || text.includes("deck")) {
      return "Investment Material";
    }
    if (text.includes("portfolio") || text.includes("cv") || text.includes("resume")) {
      return "Career Document";
    }
    if (text.includes("travel") || text.includes("visa") || text.includes("flight")) {
      return "Travel Document";
    }
    if (text.includes("teaching") || text.includes("syllabus") || text.includes("course")) {
      return "Teaching Material";
    }
    if (text.includes("contract") || text.includes("agreement") || text.includes("legal")) {
      return "Legal Document";
    }

    return "General Document";
  }

  private suggestAction(file: GoogleDriveFile): string | undefined {
    const modified = file.modifiedTime ? new Date(file.modifiedTime) : new Date();
    const daysSinceModified = (Date.now() - modified.getTime()) / (1000 * 60 * 60 * 24);

    if (daysSinceModified < 1) {
      return "Recently updated - review changes";
    }

    if (file.mimeType.includes("spreadsheet")) {
      return "Update calculations or review data";
    }

    if (file.mimeType.includes("presentation")) {
      return "Review slides before sharing";
    }

    if (file.mimeType.includes("document")) {
      return "Review content for updates";
    }

    return "Archive if no longer needed";
  }
}

export const googleDriveConnector = new GoogleDriveConnector();
