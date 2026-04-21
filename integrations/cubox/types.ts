// Personal Ops Dashboard - Cubox Connector Types

/**
 * Cubox API Item (response from Cubox API)
 */
export interface CuboxAPIItem {
  userSearchEngineID: string;
  title: string;
  description: string;
  url: string;
  tags: string[];
  folder: string;
  createdAt: string;
  updatedAt: string;
  archived: boolean;
  content?: string;
  highlights?: CuboxAPIHighlight[];
  type: "link" | "image" | "note" | "article";
  cover?: string;
  articleName?: string;
  articleWordCount?: number;
}

/**
 * Cubox API Highlight
 */
export interface CuboxAPIHighlight {
  id: string;
  text: string;
  note?: string;
  color: "yellow" | "red" | "blue" | "green";
  createdAt: string;
}

/**
 * Internal Cubox Item (unified for mock and real)
 */
export interface CuboxItem {
  id: string;
  title: string;
  description?: string;
  url: string;
  tags?: string[];
  folder?: string;
  createdAt: string;
  updatedAt: string;
  archived: boolean;
  content?: string;
  highlights?: CuboxHighlight[];
  type: "link" | "image" | "note" | "article";
  cover?: string;
  articleName?: string;
  articleWordCount?: number;
}

/**
 * Internal Cubox Highlight
 */
export interface CuboxHighlight {
  id?: string;
  text: string;
  note?: string;
  color?: string;
  createdAt?: string;
}

/**
 * Enriched Cubox FileRecord with derived metadata
 */
export interface EnrichedCuboxFile {
  id: string;
  title: string;
  url: string;
  type: "link" | "image" | "note" | "article";
  folder?: string;
  tags: string[];
  createdAt: string;
  updatedAt: string;

  // Derived fields
  inferredCategory?: string;
  suggestedAction?: string;
  projectId?: string;
  projectConfidence?: number;
  readingStatus: "unread" | "reading" | "completed";

  // Highlights
  highlightCount: number;
  hasUrgentHighlights: boolean;
  highlightPreview?: string;

  // Actions
  shouldCreateAction: boolean;
  shouldIncludeInBriefing: boolean;
}

/**
 * Filter options for Cubox items
 */
export interface CuboxFilterOptions {
  uncategorized?: boolean; // No project linked
  categorized?: boolean;   // Has project linked
  withHighlights?: boolean;
  projectRelated?: boolean;
  readingStatus?: ("unread" | "reading" | "completed")[];
  since?: string;
  tags?: string[];
  folders?: string[];
}

/**
 * Cubox sync result
 */
export interface CuboxSyncResult {
  items: EnrichedCuboxFile[];
  total: number;
  withHighlights: number;
  withProjectLink: number;
  urgentCount: number;
  actionCandidates: EnrichedCuboxFile[];
  briefingCandidates: EnrichedCuboxFile[];
  _note?: string; // Internal note about read/write limitations
}
