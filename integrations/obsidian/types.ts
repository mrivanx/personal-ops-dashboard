// Obsidian Vault Integration - Type Definitions
// Types for Obsidian markdown files, frontmatter, and tasks

// ============================================================================
// Core Obsidian Note Types
// ============================================================================

export interface ObsidianNote {
  path: string; // Relative path within vault, e.g., "Projects/TerraTact.md"
  name: string; // Filename without extension
  content: string; // Raw markdown content
  stat: {
    ctime: number; // Created time
    mtime: number; // Modified time
    size: number; // File size
  };
}

// ============================================================================
// Frontmatter Types
// ============================================================================

export interface ObsidianFrontmatter {
  title?: string;
  description?: string;
  tags?: string[];
  aliases?: string[];
  date?: string; // ISO date
  due?: string; // ISO date
  priority?: "low" | "medium" | "high" | "critical";
  status?: "todo" | "doing" | "done" | "archived";
  project?: string; // Project hint
  area?: string; // Life area: work/personal/academic
  source?: string; // Source URL or reference
  author?: string;
  rating?: number; // 1-5 for book/article notes
  [key: string]: unknown;
}

// ============================================================================
// Task Types (Markdown Checkbox Tasks)
// ============================================================================

export interface ObsidianTask {
  id: string; // Generated from line number + content hash
  text: string; // Task text
  completed: boolean;
  lineNumber: number;
  filePath: string;
  createdDate?: string;
  dueDate?: string;
  priority?: "low" | "medium" | "high";
  tags: string[];
  // Task metadata from inline tags
  context?: string[]; // e.g., #context/meeting
  projectHint?: string; // e.g., #project/terratct
}

// ============================================================================
// WikiLink Types
// ============================================================================

export interface ObsidianLink {
  displayText: string;
  linkText: string; // The [[...]] content
  path?: string; // Resolved path if found
  exists: boolean; // Whether the linked file exists
  lineNumber: number;
  isEmbed: boolean; // true if ![[...]] embed
}

// ============================================================================
// Daily Note Types
// ============================================================================

export interface ObsidianDailyNote extends ObsidianNote {
  date: string; // ISO date (YYYY-MM-DD)
  isDailyNote: true;
  tasks: ObsidianTask[];
  highlights: string[]; // Important lines from the day
}

// ============================================================================
// Vault Scan Types
// ============================================================================

export interface VaultScanResult {
  notes: ObsidianNote[];
  dailyNotes: ObsidianDailyNote[];
  tasks: ObsidianTask[];
  stats: {
    totalNotes: number;
    dailyNotes: number;
    uncompletedTasks: number;
    totalTasks: number;
    lastScanAt: string;
  };
}

export interface VaultScanOptions {
  vaultPath: string;
  includePatterns?: string[]; // e.g., ["**/*.md"]
  excludePatterns?: string[]; // e.g., [".obsidian/**", "**/.trash/**"]
  maxDepth?: number;
  since?: string; // ISO date - only scan files modified since
}

// ============================================================================
// Connector Types
// ============================================================================

export interface ObsidianConnectorConfig {
  vaultPath: string;
  vaultName: string;
  dailyNoteFolder?: string; // e.g., "Daily"
  inboxFolder?: string; // e.g., "Inbox"
  projectsFolder?: string; // e.g., "Projects"
  clippingsFolder?: string; // e.g., "Clippings"
  readOnly?: boolean;
}

// ============================================================================
// Parsed Note Types
// ============================================================================

export interface ParsedObsidianNote {
  note: ObsidianNote;
  frontmatter: ObsidianFrontmatter;
  tasks: ObsidianTask[];
  links: ObsidianLink[];
  tags: string[];
  headings: string[];
  // Derived fields
  isDailyNote: boolean;
  isProjectNote: boolean;
  isClipping: boolean;
  category: ObsidianNoteCategory;
}

export type ObsidianNoteCategory =
  | "daily" // Daily notes
  | "project" // Project notes
  | "inbox" // Inbox/unsorted
  | "clipping" // Web clippings/highlights
  | "academic" // Academic/lecturer notes
  | "reference" // Reference material
  | "meeting" // Meeting notes
  | "moc" // Map of Content
  | "other"; // Uncategorized

// ============================================================================
// Enriched Types (with computed fields)
// ============================================================================

export interface EnrichedObsidianNote extends ParsedObsidianNote {
  projectLink: {
    projectId?: string;
    confidence: number;
    matchedBy?: "frontmatter" | "path" | "tags" | "title" | "none";
  };
  suggestedActions: string[];
  briefingContent?: string;
  shouldCreateAction: boolean;
  shouldIncludeInBriefing: boolean;
}

// ============================================================================
// Ingestion Result
// ============================================================================

export interface ObsidianIngestResult {
  note: ObsidianNote;
  parsed: ParsedObsidianNote;
  fileRecord?: RawFileRecord;
  actionItems?: RawActionItem[];
  briefingEntry?: BriefingEntry;
  projectId?: string;
  confidence: number;
  autoApplied: boolean;
  destinations: ObsidianDestination[];
}

export type ObsidianDestination =
  | "recent-notes"
  | "daily-notes-panel"
  | "briefing-panel"
  | "next-best-actions"
  | "project-drawer"
  | "needs-review"
  | "inbox"
  | "archive";

// ============================================================================
// Re-export integration types
// ============================================================================

import type { RawFileRecord, RawActionItem, RawNote } from "../types";
import type { BriefingItem } from "@/lib/knowledge-routing";
export type { RawFileRecord, RawActionItem, RawNote };
export type BriefingEntry = BriefingItem;
