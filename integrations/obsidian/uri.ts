// Obsidian URI Bridge
// Provides deep links between Dashboard and Obsidian app

import type { ObsidianNote } from "./types";

// ============================================================================
// URI Schemes
// ============================================================================

const OBSIDIAN_PROTOCOL = "obsidian://";

export interface ObsidianURIActions {
  // Open existing note
  openNote: (path: string) => string;

  // Create new note
  createNote: (name: string, content?: string, vault?: string) => string;

  // Append to daily note
  appendToDaily: (content: string, vault?: string) => string;

  // Search in vault
  search: (query: string, vault?: string) => string;

  // Open specific vault
  openVault: (vault: string) => string;
}

// ============================================================================
// URI Builder
// ============================================================================

export function buildObsidianURI(
  action: "open" | "new" | "daily" | "search",
  params: Record<string, string>
): string {
  const queryParams = new URLSearchParams();

  for (const [key, value] of Object.entries(params)) {
    if (value) {
      queryParams.set(key, value);
    }
  }

  return `${OBSIDIAN_PROTOCOL}${action}?${queryParams.toString()}`;
}

// ============================================================================
// Action Implementations
// ============================================================================

/**
 * Open a note in Obsidian
 * obsidian://open?vault=VaultName&file=Path/To/Note
 */
export function openNoteInObsidian(path: string, vault?: string): string {
  const vaultName = vault || process.env.OBSIDIAN_VAULT_NAME || "vault";

  return buildObsidianURI("open", {
    vault: vaultName,
    file: path,
  });
}

/**
 * Create a new note in Obsidian
 * obsidian://new?vault=VaultName&name=NoteName&content=NoteContent
 */
export function createNoteInObsidian(
  name: string,
  content?: string,
  vault?: string
): string {
  const vaultName = vault || process.env.OBSIDIAN_VAULT_NAME || "vault";
  const params: Record<string, string> = {
    vault: vaultName,
    name,
  };

  if (content) {
    params.content = content;
  }

  return buildObsidianURI("new", params);
}

/**
 * Append content to daily note
 * obsidian://daily?vault=VaultName&content=ContentToAppend
 */
export function appendToDailyNote(content: string, vault?: string): string {
  const vaultName = vault || process.env.OBSIDIAN_VAULT_NAME || "vault";

  return buildObsidianURI("daily", {
    vault: vaultName,
    content: encodeURIComponent(content),
  });
}

/**
 * Search in Obsidian vault
 * obsidian://search?vault=VaultName&query=searchTerm
 */
export function searchInObsidian(query: string, vault?: string): string {
  const vaultName = vault || process.env.OBSIDIAN_VAULT_NAME || "vault";

  return buildObsidianURI("search", {
    vault: vaultName,
    query: encodeURIComponent(query),
  });
}

/**
 * Open specific vault
 * obsidian://open?vault=VaultName
 */
export function openVault(vault: string): string {
  return buildObsidianURI("open", { vault });
}

// ============================================================================
// Note-Specific Actions
// ============================================================================

export function openObsidianNote(note: ObsidianNote, vault?: string): string {
  return openNoteInObsidian(note.path, vault);
}

export function editObsidianNote(note: ObsidianNote, vault?: string): string {
  return openNoteInObsidian(note.path, vault);
}

// ============================================================================
// Quick Actions
// ============================================================================

export function quickCaptureToInbox(
  text: string,
  vault?: string,
  inboxPath?: string
): string {
  const vaultName = vault || process.env.OBSIDIAN_VAULT_NAME || "vault";
  const inbox = inboxPath || "Inbox/Capture";

  const content = `# Quick Capture

${text}

---
Captured: ${new Date().toISOString()}
`;

  return createNoteInObsidian(
    `${inbox}/${new Date().toISOString().split("T")[0]} Quick Capture`,
    content,
    vaultName
  );
}

export function addTaskToProject(
  task: string,
  projectNote: string,
  vault?: string
): string {
  const vaultName = vault || process.env.OBSIDIAN_VAULT_NAME || "vault";
  const content = `\n- [ ] ${task}`;

  return buildObsidianURI("new", {
    vault: vaultName,
    name: projectNote,
    append: "true",
    content: encodeURIComponent(content),
  });
}

// ============================================================================
// URI Validation
// ============================================================================

export function isObsidianURI(uri: string): boolean {
  return uri.startsWith(OBSIDIAN_PROTOCOL);
}

export function parseObsidianURI(
  uri: string
): {
  action: string;
  params: Record<string, string>;
} | null {
  if (!isObsidianURI(uri)) return null;

  const url = new URL(uri);
  const action = url.pathname.replace(/^\//, "") || "open";
  const params: Record<string, string> = {};

  url.searchParams.forEach((value, key) => {
    params[key] = value;
  });

  return { action, params };
}

// ============================================================================
// Web Link (for browsers without Obsidian protocol)
// ============================================================================

export function getObsidianWebLink(
  notePath: string,
  vault?: string
): string {
  // Fallback to Obsidian Publish if available, otherwise return protocol URI
  // In practice, this would check if note is published
  return openNoteInObsidian(notePath, vault);
}

// ============================================================================
// Export Utils
// ============================================================================

export function openExternalLink(url: string): void {
  if (typeof window !== "undefined") {
    window.open(url, "_blank");
  }
}

export function openObsidianLink(uri: string): void {
  if (typeof window !== "undefined") {
    // Try to open Obsidian
    window.location.href = uri;
  }
}
