// Obsidian Vault Scanner
// Scans local vault directory for markdown files

import type { ObsidianNote, ObsidianTask, ObsidianDailyNote, VaultScanResult, VaultScanOptions } from "./types";

// Mock data for development when real vault is not available
const mockVaultPath = "/Users/user/Documents/ObsidianVault";

const mockNotes: ObsidianNote[] = [
  {
    path: "Projects/TerraTact Business Plan.md",
    name: "TerraTact Business Plan",
    content: `# TerraTact Business Plan

## Status: Draft

- [ ] Finalize revenue model #project/terratct #priority/high
- [ ] Review with advisor
- [x] Complete market research

## Links
- [[Investor Pitch Deck]]
- [[Costa Rica Trip]] (personal)

Updated: 2024-01-15
`,
    stat: {
      ctime: Date.now() - 30 * 24 * 60 * 60 * 1000,
      mtime: Date.now() - 2 * 24 * 60 * 60 * 1000,
      size: 2048,
    },
  },
  {
    path: "Daily/2024-01-20.md",
    name: "2024-01-20",
    content: `# 2024-01-20 Saturday

## Tasks
- [ ] Submit YAU application #project/yau #due/2024-01-25
- [x] Review TerraTact pitch deck
- [ ] Call Chen about funding #priority/critical

## Highlights
- Great feedback on pitch from advisor
- Costa Rica visa docs ready

## Links
- [[YAU Application Materials]]
`,
    stat: {
      ctime: Date.now() - 1 * 24 * 60 * 60 * 1000,
      mtime: Date.now() - 6 * 60 * 60 * 1000,
      size: 1024,
    },
  },
  {
    path: "Daily/2024-01-19.md",
    name: "2024-01-19",
    content: `# 2024-01-19 Friday

## Tasks
- [x] Teaching prep for next week
- [ ] Review student midterms

## Highlights
- Completed course syllabus update

## Links
- [[Teaching Portfolio]]
`,
    stat: {
      ctime: Date.now() - 2 * 24 * 60 * 60 * 1000,
      mtime: Date.now() - 2 * 24 * 60 * 60 * 1000,
      size: 512,
    },
  },
  {
    path: "Projects/Costa Rica COE Trip.md",
    name: "Costa Rica COE Trip",
    content: `# Costa Rica COE Trip

## Dates: March 15-30, 2024

## Status: Planning

- [ ] Book accommodation #travel #urgent
- [x] Get digital nomad visa docs
- [ ] Reserve workspace in San José

## Budget
See [[Costa Rica Budget]]
`,
    stat: {
      ctime: Date.now() - 60 * 24 * 60 * 60 * 1000,
      mtime: Date.now() - 5 * 24 * 60 * 60 * 1000,
      size: 1536,
    },
  },
  {
    path: "Academic/YAU Lecturer Application.md",
    name: "YAU Lecturer Application",
    content: `---
title: YAU Lecturer Application
status: in-progress
due: 2024-01-25
priority: high
project: yau
---

# YAU Lecturer Application

## Requirements
- [ ] CV
- [x] Teaching portfolio
- [ ] Research statement
- [ ] Recommendation letters

## Timeline
Deadline: January 25, 2024
`,
    stat: {
      ctime: Date.now() - 45 * 24 * 60 * 60 * 1000,
      mtime: Date.now() - 1 * 24 * 60 * 60 * 1000,
      size: 3072,
    },
  },
  {
    path: "Inbox/Untitled Note.md",
    name: "Untitled Note",
    content: `# Untitled Note

Random thoughts here...

- [ ] Process this note later
`,
    stat: {
      ctime: Date.now() - 7 * 24 * 60 * 60 * 1000,
      mtime: Date.now() - 7 * 24 * 60 * 60 * 1000,
      size: 256,
    },
  },
  {
    path: "Clippings/Climate Tech Investment Trends 2025.md",
    name: "Climate Tech Investment Trends 2025",
    content: `---
title: Climate Tech Investment Trends 2025
source: https://example.com/climate-tech
author: Investment Weekly
date: 2024-01-15
tags: [climtech, investment]
---

# Climate Tech Investment Trends 2025

## Key Points
- Seed rounds averaging $2-5M
- Target: $3M for TerraTact

## Highlights
> Minimum viable product focus critical
> Climate data integration is differentiator

## Tasks
- [ ] Share with cofounder #action/terratct
`,
    stat: {
      ctime: Date.now() - 10 * 24 * 60 * 60 * 1000,
      mtime: Date.now() - 5 * 24 * 60 * 60 * 1000,
      size: 4096,
    },
  },
  {
    path: "Teaching/Course Syllabus - Spring 2025.md",
    name: "Course Syllabus - Spring 2025",
    content: `---
course: CS101
semester: Spring 2025
status: draft
---

# Course Syllabus - Spring 2025

## Schedule
- Week 1: Introduction
- Week 2: Fundamentals

## Tasks
- [ ] Submit for department approval #priority/high
- [ ] Create Canvas page
- [x] Write learning objectives
`,
    stat: {
      ctime: Date.now() - 90 * 24 * 60 * 60 * 1000,
      mtime: Date.now() - 3 * 24 * 60 * 60 * 1000,
      size: 2048,
    },
  },
];

// ============================================================================
// Scanner Implementation
// ============================================================================

export class VaultScanner {
  private vaultPath: string;
  private useMock: boolean;

  constructor(vaultPath: string, useMock: boolean = false) {
    this.vaultPath = vaultPath || process.env.OBSIDIAN_VAULT_PATH || mockVaultPath;
    this.useMock = useMock;
  }

  /**
   * Scan vault for markdown files
   */
  async scan(options?: Partial<VaultScanOptions>): Promise<VaultScanResult> {
    if (this.useMock) {
      return this.scanMock(options);
    }

    // Try to use File System Access API if available
    try {
      const notes = await this.scanRealVault(options);
      if (notes.length > 0) {
        return this.processNotes(notes, options);
      }
    } catch (error) {
      console.warn("[ObsidianScanner] Real scan failed:", error);
    }

    console.warn("[ObsidianScanner] Using mock data. Set OBSIDIAN_VAULT_PATH to use real vault.");
    return this.scanMock(options);
  }

  /**
   * Scan real vault using File System Access API
   */
  private async scanRealVault(options?: Partial<VaultScanOptions>): Promise<ObsidianNote[]> {
    // Check if File System Access API is available
    if (typeof window === "undefined" || !("showDirectoryPicker" in window)) {
      throw new Error("File System Access API not available");
    }

    const notes: ObsidianNote[] = [];

    try {
      // Try to access the vault directory
      // Note: This requires user interaction to grant permission
      const handle = await (window as any).showDirectoryPicker();

      for await (const entry of handle.values()) {
        if (entry.kind === "file" && entry.name.endsWith(".md")) {
          const file = await entry.getFile();
          const content = await file.text();

          notes.push({
            path: entry.name,
            name: entry.name.replace(".md", ""),
            content,
            stat: {
              ctime: file.lastModified,
              mtime: file.lastModified,
              size: file.size,
            },
          });
        }
      }

      return notes;
    } catch (error) {
      console.error("[ObsidianScanner] Failed to access vault:", error);
      return [];
    }
  }

  /**
   * Process scanned notes
   */
  private async processNotes(notes: ObsidianNote[], options?: Partial<VaultScanOptions>): Promise<VaultScanResult> {
    let filteredNotes = notes;

    // Apply since filter
    if (options?.since) {
      const since = new Date(options.since).getTime();
      filteredNotes = notes.filter(n => n.stat.mtime >= since);
    }

    // Parse notes
    const dailyNotes: import("./types").ObsidianDailyNote[] = [];
    const allTasks: ObsidianTask[] = [];

    for (const note of filteredNotes) {
      // Check if daily note
      const isDailyNote = this.isDailyNote(note);
      const tasks = this.extractTasks(note);

      if (isDailyNote) {
        dailyNotes.push({
          ...note,
          date: this.extractDateFromDailyNote(note),
          isDailyNote: true,
          tasks,
          highlights: this.extractHighlights(note),
        });
      }

      allTasks.push(...tasks);
    }

    return {
      notes: filteredNotes,
      dailyNotes,
      tasks: allTasks,
      stats: {
        totalNotes: filteredNotes.length,
        dailyNotes: dailyNotes.length,
        uncompletedTasks: allTasks.filter(t => !t.completed).length,
        totalTasks: allTasks.length,
        lastScanAt: new Date().toISOString(),
      },
    };
  }

  /**
   * Scan a specific file
   */
  async scanFile(filePath: string): Promise<ObsidianNote | null> {
    if (this.useMock) {
      return mockNotes.find(n => n.path === filePath) || null;
    }

    // Real implementation would read file from disk
    return null;
  }

  /**
   * Get all uncompleted tasks from vault
   */
  async getPendingTasks(): Promise<ObsidianTask[]> {
    const scan = await this.scan();
    return scan.tasks.filter(t => !t.completed);
  }

  /**
   * Get daily notes
   */
  async getDailyNotes(): Promise<ObsidianDailyNote[]> {
    const scan = await this.scan();
    return scan.dailyNotes;
  }

  /**
   * Get recently modified notes
   */
  async getRecentNotes(hours: number = 48): Promise<ObsidianNote[]> {
    const scan = await this.scan();
    const cutoff = Date.now() - hours * 60 * 60 * 1000;
    return scan.notes.filter(n => n.stat.mtime >= cutoff);
  }

  /**
   * Get notes by folder
   */
  async getNotesByFolder(folder: string): Promise<ObsidianNote[]> {
    const scan = await this.scan();
    return scan.notes.filter(n => n.path.startsWith(folder + "/"));
  }

  // ============================================================================
  // Mock Implementation
  // ============================================================================

  private async scanMock(options?: Partial<VaultScanOptions>): Promise<VaultScanResult> {
    // Simulate scan delay
    await new Promise(resolve => setTimeout(resolve, 300));

    let notes = [...mockNotes];

    // Apply since filter
    if (options?.since) {
      const since = new Date(options.since).getTime();
      notes = notes.filter(n => n.stat.mtime >= since);
    }

    // Parse notes
    const dailyNotes: ObsidianDailyNote[] = [];
    const allTasks: ObsidianTask[] = [];

    for (const note of notes) {
      // Check if daily note
      const isDailyNote = this.isDailyNote(note);
      const tasks = this.extractTasks(note);

      if (isDailyNote) {
        dailyNotes.push({
          ...note,
          date: this.extractDateFromDailyNote(note),
          isDailyNote: true,
          tasks,
          highlights: this.extractHighlights(note),
        });
      }

      allTasks.push(...tasks);
    }

    return {
      notes,
      dailyNotes,
      tasks: allTasks,
      stats: {
        totalNotes: notes.length,
        dailyNotes: dailyNotes.length,
        uncompletedTasks: allTasks.filter(t => !t.completed).length,
        totalTasks: allTasks.length,
        lastScanAt: new Date().toISOString(),
      },
    };
  }

  // ============================================================================
  // Parsing Helpers
  // ============================================================================

  private isDailyNote(note: ObsidianNote): boolean {
    // Daily notes have format: YYYY-MM-DD.md
    const dailyPattern = /^Daily\/\d{4}-\d{2}-\d{2}\.md$/;
    const namePattern = /^\d{4}-\d{2}-\d{2}$/;
    return dailyPattern.test(note.path) || namePattern.test(note.name);
  }

  private extractDateFromDailyNote(note: ObsidianNote): string {
    const match = note.name.match(/(\d{4}-\d{2}-\d{2})/);
    return match ? match[1] : new Date(note.stat.mtime).toISOString().split("T")[0];
  }

  private extractTasks(note: ObsidianNote): ObsidianTask[] {
    const tasks: ObsidianTask[] = [];
    const lines = note.content.split("\n");

    const taskPattern = /^\s*- \[([ xX])\] (.+)$/;

    lines.forEach((line, index) => {
      const match = taskPattern.exec(line);
      if (match) {
        const text = match[2];
        tasks.push({
          id: `${note.path}-${index}-${this.hashString(text)}`,
          text: text.replace(/#[\w\/]+/g, "").trim(), // Remove tags from text
          completed: match[1].toLowerCase() === "x",
          lineNumber: index + 1,
          filePath: note.path,
          tags: this.extractTagsFromText(text),
          priority: this.extractPriorityFromText(text),
          dueDate: this.extractDueDateFromText(text),
          projectHint: this.extractProjectHintFromText(text),
        });
      }
    });

    return tasks;
  }

  private extractHighlights(note: ObsidianNote): string[] {
    const highlights: string[] = [];
    const lines = note.content.split("\n");

    // Lines marked as highlights in daily notes
    const highlightPattern = /^(>|Highlight|🌟|⭐)\s*(.+)$/;

    lines.forEach((line) => {
      const match = highlightPattern.exec(line);
      if (match) {
        highlights.push(match[2]);
      }
    });

    return highlights;
  }

  private extractTagsFromText(text: string): string[] {
    const tags: string[] = [];
    const tagPattern = /#([\w\/]+)/g;
    let match;
    while ((match = tagPattern.exec(text)) !== null) {
      tags.push(match[1]);
    }
    return tags;
  }

  private extractPriorityFromText(text: string): ObsidianTask["priority"] {
    if (text.includes("#priority/critical") || text.includes("#urgent")) return "high";
    if (text.includes("#priority/high")) return "high";
    if (text.includes("#priority/medium")) return "medium";
    if (text.includes("#priority/low")) return "low";
    return undefined;
  }

  private extractDueDateFromText(text: string): string | undefined {
    const duePattern = /#due\/(\d{4}-\d{2}-\d{2})/;
    const match = duePattern.exec(text);
    return match ? match[1] : undefined;
  }

  private extractProjectHintFromText(text: string): string | undefined {
    const projectPattern = /#project\/([\w-]+)/;
    const match = projectPattern.exec(text);
    return match ? match[1] : undefined;
  }

  private hashString(str: string): string {
    let hash = 0;
    for (let i = 0; i < str.length; i++) {
      const char = str.charCodeAt(i);
      hash = ((hash << 5) - hash) + char;
      hash = hash & hash;
    }
    return Math.abs(hash).toString(36).substring(0, 8);
  }
}

// ============================================================================
// File System Access API Helper
// ============================================================================

// Store directory handle for persistence
let vaultDirectoryHandle: FileSystemDirectoryHandle | null = null;

/**
 * Request access to Obsidian vault directory
 * This requires user interaction (button click)
 */
export async function requestVaultAccess(): Promise<{
  success: boolean;
  handle?: FileSystemDirectoryHandle;
  error?: string;
}> {
  if (typeof window === "undefined" || !("showDirectoryPicker" in window)) {
    return {
      success: false,
      error: "File System Access API not supported in this browser. Use Chrome/Edge.",
    };
  }

  try {
    const handle = await (window as any).showDirectoryPicker();
    vaultDirectoryHandle = handle;

    // Verify this looks like an Obsidian vault (has .obsidian folder or .md files)
    let hasMdFiles = false;
    let entryCount = 0;

    // @ts-ignore - File System Access API types
    for await (const entry of handle.values()) {
      entryCount++;
      if (entry.kind === "file" && entry.name.endsWith(".md")) {
        hasMdFiles = true;
        break;
      }
    }

    if (!hasMdFiles && entryCount > 0) {
      console.warn("[Obsidian] Selected directory may not be an Obsidian vault (no .md files found)");
    }

    return { success: true, handle };
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unknown error";
    if (message.includes("aborted")) {
      return { success: false, error: "User cancelled directory selection" };
    }
    return { success: false, error: message };
  }
}

/**
 * Scan vault using stored directory handle
 */
export async function scanVaultWithHandle(
  handle: FileSystemDirectoryHandle,
  options?: Partial<VaultScanOptions>
): Promise<ObsidianNote[]> {
  const notes: ObsidianNote[] = [];

  async function scanDirectory(dirHandle: FileSystemDirectoryHandle, pathPrefix: string = "") {
    // @ts-ignore - File System Access API types
    for await (const entry of dirHandle.values()) {
      const entryPath = pathPrefix ? `${pathPrefix}/${entry.name}` : entry.name;

      if (entry.kind === "directory") {
        // Skip hidden directories like .obsidian, .git
        if (entry.name.startsWith(".")) continue;
        await scanDirectory(entry as FileSystemDirectoryHandle, entryPath);
      } else if (entry.kind === "file" && entry.name.endsWith(".md")) {
        try {
          const file = await entry.getFile();
          const content = await file.text();

          notes.push({
            path: entryPath,
            name: entry.name.replace(".md", ""),
            content,
            stat: {
              ctime: file.lastModified,
              mtime: file.lastModified,
              size: file.size,
            },
          });
        } catch (e) {
          console.warn(`[Obsidian] Failed to read file ${entryPath}:`, e);
        }
      }
    }
  }

  await scanDirectory(handle);

  // Apply since filter
  if (options?.since) {
    const since = new Date(options.since).getTime();
    return notes.filter(n => n.stat.mtime >= since);
  }

  return notes;
}

// ============================================================================
// Factory
// ============================================================================

export function createVaultScanner(vaultPath?: string, useMock?: boolean): VaultScanner {
  const path = vaultPath || process.env.OBSIDIAN_VAULT_PATH || "/Users/mrivan/Library/CloudStorage/OneDrive-Personal/Obsidian";
  // Consider it real mode if vault path exists (checked at runtime)
  const hasVaultPath = !!process.env.OBSIDIAN_VAULT_PATH;
  const mock = useMock ?? !hasVaultPath;
  return new VaultScanner(path, mock);
}

// Export utility to check if real vault is accessible
export async function checkVaultAccess(): Promise<{
  accessible: boolean;
  path: string;
  noteCount: number;
}> {
  const scanner = createVaultScanner();
  try {
    const result = await scanner.scan();
    return {
      accessible: result.notes.length > 0,
      path: scanner["vaultPath"],
      noteCount: result.notes.length,
    };
  } catch {
    return {
      accessible: false,
      path: scanner["vaultPath"],
      noteCount: 0,
    };
  }
}

export { mockNotes, mockVaultPath };
