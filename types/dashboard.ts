// Personal Ops Dashboard - Type Definitions
// Core data models for the dashboard

export type ProjectType =
  | "travel"
  | "business"
  | "teaching"
  | "application"
  | "operations"
  | "personal";

export type ProjectStatus = "green" | "yellow" | "red";

export type ActionItemSource =
  | "calendar"
  | "task"
  | "ticktick"
  | "project"
  | "trip"
  | "file"
  | "cubox"
  | "manual"
  | "obsidian"
  | "feishu"
  | "google-calendar"
  | string; // Allow other connector sources

export type ActionItemStatus = "todo" | "doing" | "done" | "blocked";

export type BlockerSeverity = "low" | "medium" | "high";

export type TimelineEventType =
  | "meeting"
  | "deadline"
  | "payment"
  | "trip"
  | "submission"
  | "reminder";

export type FileType = "pdf" | "image" | "doc" | "sheet" | "slide" | "other";

// Core Project entity
export interface Project {
  id: string;
  name: string;
  type: ProjectType;
  status: ProjectStatus;
  stage: string;
  summary: string;
  nextAction?: string;
  blockerCount: number;
  updatedAt: string; // ISO date string
  tags: string[];
}

// Actionable items from various sources
export interface ActionItem {
  id: string;
  title: string;
  source: ActionItemSource;
  priority: 1 | 2 | 3; // 1 = highest
  dueAt?: string; // ISO date string
  linkedProjectId?: string;
  status: ActionItemStatus;
  note?: string;
}

// Blockers that prevent project progress
export interface Blocker {
  id: string;
  title: string;
  projectId: string;
  severity: BlockerSeverity;
  dueAt?: string; // ISO date string
  owner?: string;
  suggestedNextAction?: string;
  resolved: boolean;
}

// Events for the timeline view
export interface TimelineEvent {
  id: string;
  title: string;
  type: TimelineEventType;
  startAt: string; // ISO date string
  endAt?: string; // ISO date string
  linkedProjectId?: string;
  critical: boolean;
}

// File records for recent uploads
export interface FileRecord {
  id: string;
  name: string;
  uploadedAt: string; // ISO date string
  type: FileType;
  linkedProjectId?: string;
  inferredCategory?: string;
  suggestedAction?: string;
}

// Dashboard summary stats
export interface DashboardSummary {
  todayDate: string;
  todayKeyItemsCount: number;
  nextSevenDaysEventsCount: number;
  redProjectsCount: number;
  yellowProjectsCount: number;
  greenProjectsCount: number;
  activeBlockersCount: number;
}

// Helper type for project with blockers
export interface ProjectWithBlockers extends Project {
  blockers: Blocker[];
}

// Status rule configuration for extensibility
export interface StatusRule {
  name: string;
  description: string;
  check: (project: Project, blockers: Blocker[]) => boolean;
}
