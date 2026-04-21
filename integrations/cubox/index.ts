// Cubox Connector
// Implements Cubox Save API for writing items TO Cubox
// IMPORTANT: Cubox does NOT provide an official read/sync API yet
// The provided endpoint (https://cubox.pro/c/api/save/<token>) is WRITE-ONLY

import { BaseConnector } from "../base-connector";
import {
  ConnectorConfig,
  RawFileRecord,
  RawNote,
  FetchOptions,
} from "../types";
import {
  mapCuboxToEnrichedFileRecord,
  mapCuboxToNote,
} from "./mapper";
import type { CuboxItem, EnrichedCuboxFile, CuboxSyncResult } from "./types";

// Export types
export type {
  CuboxItem,
  EnrichedCuboxFile,
  CuboxSyncResult,
} from "./types";

// ============================================================================
// Cubox Save API Types
// ============================================================================

export interface CuboxSaveRequest {
  type: "url" | string;
  content: string; // URL to save
  title?: string;
  description?: string;
  tags?: string[];
  folder?: string;
}

export interface CuboxSaveResponse {
  message: string;
  code: number;
}

export interface CuboxSaveError {
  code: number;
  message: string;
}

// Cubox API Error Codes
// Using string keys for negative error codes
export const CUBOX_ERROR_CODES: Record<string, string> = {
  "400": "参数错误 (Bad Request)",
  "401": "未授权 (Unauthorized)",
  "403": "禁止访问 (Forbidden)",
  "429": "请求过于频繁 (Rate Limited)",
  "500": "服务器内部错误 (Internal Server Error)",
  "-1100": "API Key 错误",
  "-1025": "需要升级会员使用",
  "-3030": "调用次数超过每日限制",
  "-1102": "不支持的 Type 类型",
  "-1": "未知错误",
};

// Mock Cubox items for demo/testing
const mockCuboxItems: CuboxItem[] = [
  {
    id: "cubox-001",
    title: "Digital Nomad Visa Requirements for Costa Rica",
    description: "Comprehensive guide to obtaining the digital nomad visa",
    url: "https://example.com/costa-rica-visa-guide",
    tags: ["costa rica", "visa", "digital nomad"],
    folder: "Travel/Research",
    createdAt: new Date(Date.now() - 14 * 24 * 60 * 60 * 1000).toISOString(),
    updatedAt: new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString(),
    archived: false,
    type: "article",
    highlights: [
      { text: "Minimum $3,000 monthly income required", note: "Check bank statements", color: "yellow" },
      { text: "Health insurance mandatory", note: "Get quotes", color: "red" },
    ],
  },
  {
    id: "cubox-002",
    title: "Climate Tech Investment Trends 2025",
    description: "Analysis of current funding landscape for climate startups",
    url: "https://example.com/climate-tech-trends",
    tags: ["fundraising", "climate", "investment"],
    folder: "Business/Research",
    createdAt: new Date(Date.now() - 10 * 24 * 60 * 60 * 1000).toISOString(),
    updatedAt: new Date(Date.now() - 5 * 24 * 60 * 60 * 1000).toISOString(),
    archived: false,
    type: "article",
    highlights: [
      { text: "Seed rounds averaging $2-5M", note: "Target: $3M", color: "green" },
    ],
  },
  {
    id: "cubox-003",
    title: "Teaching Portfolio Best Practices",
    description: "How to create an effective academic portfolio",
    url: "https://example.com/teaching-portfolio-guide",
    tags: ["academic", "portfolio", "teaching"],
    folder: "Academic/Career",
    createdAt: new Date(Date.now() - 21 * 24 * 60 * 60 * 1000).toISOString(),
    updatedAt: new Date(Date.now() - 14 * 24 * 60 * 60 * 1000).toISOString(),
    archived: false,
    type: "article",
    highlights: [
      { text: "Include student evaluations", note: "Get from dept", color: "blue" },
      { text: "Sample syllabi are critical", note: "Include 3 courses", color: "blue" },
    ],
  },
];

// ============================================================================
// Helper Functions
// ============================================================================

/**
 * Get Cubox Save URL from environment
 * URL format: https://cubox.pro/c/api/save/<system-generated-token>
 */
function getCuboxSaveUrl(): string | null {
  // Server-side: use regular env var
  // Client-side: use NEXT_PUBLIC_ prefixed var
  return process.env.CUBOX_SAVE_URL ||
         process.env.NEXT_PUBLIC_CUBOX_SAVE_URL ||
         null;
}

/**
 * Mask sensitive URL for logging
 * https://cubox.pro/c/api/save/abc123... → https://cubox.pro/c/api/save/abc1***
 */
function maskCuboxUrl(url: string): string {
  try {
    const urlObj = new URL(url);
    const parts = urlObj.pathname.split("/");
    if (parts.length >= 4) {
      const token = parts[parts.length - 1];
      const maskedToken = token.length > 4
        ? token.substring(0, 4) + "***"
        : "***";
      parts[parts.length - 1] = maskedToken;
      urlObj.pathname = parts.join("/");
      return urlObj.toString();
    }
    return url.replace(/\/save\/.+$/, "/save/***");
  } catch {
    return "https://cubox.pro/c/api/save/***";
  }
}

/**
 * Parse Cubox API error response
 */
function parseCuboxError(responseText: string, statusCode: number): CuboxSaveError {
  // Try to parse JSON error
  try {
    const data = JSON.parse(responseText);
    if (data.code !== undefined) {
      return {
        code: data.code,
        message: data.message || CUBOX_ERROR_CODES[String(data.code)] || "未知错误",
      };
    }
  } catch {
    // Not JSON, use status code
  }

  // Map HTTP status to Cubox error
  if (statusCode === 401) {
    return { code: -1100, message: CUBOX_ERROR_CODES["-1100"] };
  }
  if (statusCode === 429) {
    return { code: -3030, message: CUBOX_ERROR_CODES["-3030"] };
  }
  if (statusCode === 400) {
    return { code: 400, message: CUBOX_ERROR_CODES["400"] };
  }

  return {
    code: -1,
    message: CUBOX_ERROR_CODES["-1"] + (responseText ? `: ${responseText.slice(0, 100)}` : "")
  };
}

// ============================================================================
// Cubox Connector Class
// ============================================================================

export class CuboxConnector extends BaseConnector {
  id = "cubox" as const;

  constructor() {
    super({
      id: "cubox",
      name: "Cubox",
      description: "Save items to Cubox (Write-only via Save API). Read sync not supported.",
      entityTypesSupported: ["file-record"],
      authMode: "api-key",
      syncMode: "manual",
      mockEnabled: false,
    });
  }

  protected async validateCredentials(): Promise<boolean> {
    const saveUrl = getCuboxSaveUrl();
    return !!saveUrl;
  }

  // ============================================================================
  // READ OPERATIONS - NOT SUPPORTED
  // Cubox Save API is WRITE-ONLY. No official read API exists.
  // ============================================================================

  async fetchFiles(options?: FetchOptions): Promise<RawFileRecord[]> {
    console.warn("[Cubox] READ operation not supported. Cubox Save API is write-only.");

    if (this.shouldUseMock()) {
      return this.fetchMockItems(options);
    }

    // Return empty array - real sync not possible
    return [];
  }

  async fetchNotes(options?: FetchOptions): Promise<RawNote[]> {
    console.warn("[Cubox] READ operation not supported. Cubox Save API is write-only.");
    return [];
  }

  // ============================================================================
  // WRITE OPERATIONS - Official Save API
  // ============================================================================

  /**
   * Save a URL/item to Cubox
   * This uses the official Cubox Save API
   *
   * POST https://cubox.pro/c/api/save/<token>
   * Body: { type: "url", content: "https://...", title?, description?, tags?, folder? }
   */
  async saveToCubox(params: {
    url: string;
    title?: string;
    description?: string;
    tags?: string[];
    folder?: string;
  }): Promise<{ success: boolean; error?: CuboxSaveError }> {
    const saveUrl = getCuboxSaveUrl();

    if (!saveUrl) {
      return {
        success: false,
        error: { code: -1100, message: "Cubox Save URL not configured. Set CUBOX_SAVE_URL environment variable." },
      };
    }

    // Validate URL
    if (!params.url.startsWith("http://") && !params.url.startsWith("https://")) {
      return {
        success: false,
        error: { code: 400, message: "Invalid URL. Must start with http:// or https://" },
      };
    }

    const requestBody: CuboxSaveRequest = {
      type: "url",
      content: params.url,
      title: params.title || "",
      description: params.description || "",
      tags: params.tags || [],
      folder: params.folder || "",
    };

    console.log(`[Cubox] Saving to: ${maskCuboxUrl(saveUrl)}`);
    console.log(`[Cubox] Title: ${requestBody.title || "(empty)"}`);

    try {
      const response = await fetch(saveUrl, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify(requestBody),
      });

      const responseText = await response.text();
      console.log(`[Cubox] Response: ${response.status} ${responseText.slice(0, 200)}`);

      if (response.ok) {
        try {
          const data: CuboxSaveResponse = JSON.parse(responseText);
          if (data.code === 200) {
            return { success: true };
          }
          return {
            success: false,
            error: { code: data.code, message: data.message || "Unknown error" },
          };
        } catch {
          return { success: true }; // Non-JSON success response
        }
      }

      // Error response
      const error = parseCuboxError(responseText, response.status);
      console.error(`[Cubox] Save failed: [${error.code}] ${error.message}`);
      return { success: false, error };

    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      console.error("[Cubox] Network error:", message);
      return {
        success: false,
        error: { code: -1, message: `Network error: ${message}` },
      };
    }
  }

  // ============================================================================
  // Mock implementations for demo mode
  // ============================================================================

  private async fetchMockItems(options?: FetchOptions): Promise<RawFileRecord[]> {
    await new Promise((resolve) => setTimeout(resolve, 500));
    let items = mockCuboxItems.filter((i) => i.type !== "note");
    return items.map((item) => this.normalizeToFileRecord(item));
  }

  private normalizeToFileRecord(item: CuboxItem): RawFileRecord {
    const enriched = mapCuboxToEnrichedFileRecord(item);
    return enriched.fileRecord;
  }

  // ============================================================================
  // DEPRECATED: syncCuboxItems - No longer supported for real data
  // Cubox Save API is write-only. Use saveToCubox() instead.
  // ============================================================================

  async syncCuboxItems(options?: FetchOptions): Promise<CuboxSyncResult> {
    const saveUrl = getCuboxSaveUrl();

    if (saveUrl && !this.shouldUseMock()) {
      console.warn("[Cubox] syncCuboxItems() is deprecated. Cubox Save API does not support reading.");
      console.warn("[Cubox] Use saveToCubox() to save items TO Cubox instead.");
    }

    // Always return mock data for UI display
    // Real sync from Cubox is not possible
    const items = mockCuboxItems;

    const enriched: EnrichedCuboxFile[] = items.map((item) => {
      const result = mapCuboxToEnrichedFileRecord(item);
      return {
        id: item.id,
        title: item.title,
        url: item.url,
        type: item.type,
        folder: item.folder,
        tags: item.tags || [],
        createdAt: item.createdAt,
        updatedAt: item.updatedAt,
        inferredCategory: result.derived.inferredCategory,
        suggestedAction: result.derived.suggestedAction,
        projectId: result.derived.projectLink.projectId,
        projectConfidence: result.derived.projectLink.confidence,
        readingStatus: result.derived.readingStatus,
        highlightCount: item.highlights?.length || 0,
        hasUrgentHighlights: item.highlights?.some(
          (h) => h.color === "red" || h.note?.toLowerCase().includes("urgent")
        ) || false,
        highlightPreview: item.highlights?.slice(0, 2).map((h) => h.text.slice(0, 50)).join("; "),
        shouldCreateAction: false,
        shouldIncludeInBriefing: false,
      };
    });

    return {
      items: enriched,
      total: enriched.length,
      withHighlights: enriched.filter((e) => e.highlightCount > 0).length,
      withProjectLink: enriched.filter((e) => e.projectId).length,
      urgentCount: enriched.filter((e) => e.hasUrgentHighlights).length,
      actionCandidates: [],
      briefingCandidates: [],
      _note: "Cubox Save API is write-only. Real sync from Cubox is not supported.",
    };
  }
}

export const cuboxConnector = new CuboxConnector();
