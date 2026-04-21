// Personal Ops Dashboard - Selectors & Derived State
// Centralized query/filter logic

import {
  Project,
  ActionItem,
  Blocker,
  TimelineEvent,
  FileRecord,
  ProjectType,
  ProjectStatus,
  ActionItemStatus,
} from "@/types/dashboard";

// ============================================================================
// Time Utilities
// ============================================================================

export function isToday(dateStr: string): boolean {
  const today = new Date().toISOString().split("T")[0];
  return dateStr.split("T")[0] === today;
}

export function isThisWeek(dateStr: string): boolean {
  const date = new Date(dateStr);
  const now = new Date();
  const weekFromNow = new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000);
  return date >= now && date <= weekFromNow;
}

export function isOverdue(dateStr: string): boolean {
  return new Date(dateStr) < new Date();
}

export function getHoursUntil(dateStr: string): number {
  return (new Date(dateStr).getTime() - Date.now()) / (1000 * 60 * 60);
}

export function formatRelativeTime(dateStr: string): string {
  const hours = getHoursUntil(dateStr);
  if (hours < 0) return `${Math.floor(Math.abs(hours))}h ago`;
  if (hours < 24) return `${Math.floor(hours)}h`;
  return `${Math.floor(hours / 24)}d`;
}

// ============================================================================
// Project Selectors
// ============================================================================

export interface ProjectFilters {
  types?: ProjectType[];
  statuses?: ProjectStatus[];
  search?: string;
}

export function selectProjects(
  projects: Project[],
  filters?: ProjectFilters
): Project[] {
  let result = [...projects];

  if (filters?.types?.length) {
    result = result.filter((p) => filters.types!.includes(p.type));
  }

  if (filters?.statuses?.length) {
    result = result.filter((p) => filters.statuses!.includes(p.status));
  }

  if (filters?.search) {
    const search = filters.search.toLowerCase();
    result = result.filter(
      (p) =>
        p.name.toLowerCase().includes(search) ||
        p.summary.toLowerCase().includes(search) ||
        p.tags.some((t) => t.toLowerCase().includes(search))
    );
  }

  // Sort: red > yellow > green
  const statusOrder = { red: 0, yellow: 1, green: 2 };
  return result.sort((a, b) => statusOrder[a.status] - statusOrder[b.status]);
}

export function selectProjectsByStatus(
  projects: Project[],
  status: ProjectStatus
): Project[] {
  return projects.filter((p) => p.status === status);
}

export function selectActiveProjects(projects: Project[]): Project[] {
  return projects.filter((p) => p.status !== "green" || p.blockerCount > 0);
}

// ============================================================================
// Blocker Selectors
// ============================================================================

export interface BlockerFilters {
  severities?: ("low" | "medium" | "high")[];
  projectIds?: string[];
  overdueOnly?: boolean;
}

export function selectBlockers(
  blockers: Blocker[],
  filters?: BlockerFilters
): Blocker[] {
  let result = blockers.filter((b) => !b.resolved);

  if (filters?.severities?.length) {
    result = result.filter((b) => filters.severities!.includes(b.severity));
  }

  if (filters?.projectIds?.length) {
    result = result.filter((b) => filters.projectIds!.includes(b.projectId));
  }

  if (filters?.overdueOnly) {
    result = result.filter((b) => b.dueAt && isOverdue(b.dueAt));
  }

  // Sort: high > medium > low, then by due date
  const severityOrder = { high: 0, medium: 1, low: 2 };
  return result.sort((a, b) => {
    if (severityOrder[a.severity] !== severityOrder[b.severity]) {
      return severityOrder[a.severity] - severityOrder[b.severity];
    }
    if (!a.dueAt) return 1;
    if (!b.dueAt) return -1;
    return new Date(a.dueAt).getTime() - new Date(b.dueAt).getTime();
  });
}

export function selectBlockersForProject(
  blockers: Blocker[],
  projectId: string
): { active: Blocker[]; resolved: Blocker[] } {
  const projectBlockers = blockers.filter((b) => b.projectId === projectId);
  return {
    active: projectBlockers.filter((b) => !b.resolved),
    resolved: projectBlockers.filter((b) => b.resolved),
  };
}

export function selectCriticalBlockers(blockers: Blocker[]): Blocker[] {
  return blockers.filter((b) => !b.resolved && b.severity === "high");
}

// ============================================================================
// Action Item Selectors
// ============================================================================

export interface ActionItemFilters {
  statuses?: ActionItemStatus[];
  priorities?: number[];
  projectIds?: string[];
  dueWindow?: "today" | "week" | "overdue";
}

export function selectActionItems(
  items: ActionItem[],
  filters?: ActionItemFilters
): ActionItem[] {
  let result = [...items];

  if (filters?.statuses?.length) {
    result = result.filter((i) => filters.statuses!.includes(i.status));
  }

  if (filters?.priorities?.length) {
    result = result.filter((i) => filters.priorities!.includes(i.priority));
  }

  if (filters?.projectIds?.length) {
    result = result.filter((i) =>
      i.linkedProjectId ? filters.projectIds!.includes(i.linkedProjectId) : false
    );
  }

  if (filters?.dueWindow) {
    result = result.filter((i) => {
      if (!i.dueAt) return false;
      switch (filters.dueWindow) {
        case "today":
          return isToday(i.dueAt);
        case "week":
          return isThisWeek(i.dueAt);
        case "overdue":
          return isOverdue(i.dueAt) && i.status !== "done";
        default:
          return true;
      }
    });
  }

  // Sort by priority then due date
  return result.sort((a, b) => {
    if (a.priority !== b.priority) return a.priority - b.priority;
    if (!a.dueAt) return 1;
    if (!b.dueAt) return -1;
    return new Date(a.dueAt).getTime() - new Date(b.dueAt).getTime();
  });
}

export function selectTodayActionItems(items: ActionItem[]): ActionItem[] {
  return selectActionItems(items, { dueWindow: "today", statuses: ["todo", "doing", "blocked"] });
}

export function selectOverdueActionItems(items: ActionItem[]): ActionItem[] {
  return selectActionItems(items, { dueWindow: "overdue" });
}

// ============================================================================
// Timeline Event Selectors
// ============================================================================

export interface EventFilters {
  types?: TimelineEvent["type"][];
  criticalOnly?: boolean;
  projectIds?: string[];
  window?: "today" | "week" | "next72h";
}

export function selectTimelineEvents(
  events: TimelineEvent[],
  filters?: EventFilters
): TimelineEvent[] {
  let result = [...events];

  if (filters?.types?.length) {
    result = result.filter((e) => filters.types!.includes(e.type));
  }

  if (filters?.criticalOnly) {
    result = result.filter((e) => e.critical);
  }

  if (filters?.projectIds?.length) {
    result = result.filter((e) =>
      e.linkedProjectId ? filters.projectIds!.includes(e.linkedProjectId) : false
    );
  }

  if (filters?.window) {
    const now = new Date();
    result = result.filter((e) => {
      const eventDate = new Date(e.startAt);
      switch (filters.window) {
        case "today":
          return isToday(e.startAt);
        case "week":
          const weekFromNow = new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000);
          return eventDate >= now && eventDate <= weekFromNow;
        case "next72h":
          const hours72 = new Date(now.getTime() + 72 * 60 * 60 * 1000);
          return eventDate >= now && eventDate <= hours72;
        default:
          return true;
      }
    });
  }

  return result.sort(
    (a, b) => new Date(a.startAt).getTime() - new Date(b.startAt).getTime()
  );
}

export function selectUpcomingEvents(events: TimelineEvent[]): TimelineEvent[] {
  const now = new Date();
  return events
    .filter((e) => new Date(e.startAt) >= now)
    .sort((a, b) => new Date(a.startAt).getTime() - new Date(b.startAt).getTime());
}

// ============================================================================
// File Selectors
// ============================================================================

export interface FileFilters {
  types?: FileRecord["type"][];
  projectIds?: string[];
  recentOnly?: boolean;
}

export function selectFiles(files: FileRecord[], filters?: FileFilters): FileRecord[] {
  let result = [...files];

  if (filters?.types?.length) {
    result = result.filter((f) => filters.types!.includes(f.type));
  }

  if (filters?.projectIds?.length) {
    result = result.filter((f) =>
      f.linkedProjectId ? filters.projectIds!.includes(f.linkedProjectId) : false
    );
  }

  if (filters?.recentOnly) {
    const weekAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString();
    result = result.filter((f) => f.uploadedAt >= weekAgo);
  }

  return result.sort(
    (a, b) => new Date(b.uploadedAt).getTime() - new Date(a.uploadedAt).getTime()
  );
}

export function selectFilesForProject(
  files: FileRecord[],
  projectId: string
): FileRecord[] {
  return files
    .filter((f) => f.linkedProjectId === projectId)
    .sort((a, b) => new Date(b.uploadedAt).getTime() - new Date(a.uploadedAt).getTime());
}

// ============================================================================
// Relationship Builders
// ============================================================================

export interface ProjectWithRelations {
  project: Project;
  blockers: Blocker[];
  events: TimelineEvent[];
  files: FileRecord[];
  actionItems: ActionItem[];
}

export function buildProjectWithRelations(
  project: Project,
  allBlockers: Blocker[],
  allEvents: TimelineEvent[],
  allFiles: FileRecord[],
  allActionItems: ActionItem[]
): ProjectWithRelations {
  return {
    project,
    blockers: allBlockers.filter((b) => b.projectId === project.id),
    events: allEvents.filter((e) => e.linkedProjectId === project.id),
    files: allFiles.filter((f) => f.linkedProjectId === project.id),
    actionItems: allActionItems.filter((a) => a.linkedProjectId === project.id),
  };
}

// ============================================================================
// Summary Stats
// ============================================================================

export interface DashboardStats {
  projects: {
    total: number;
    red: number;
    yellow: number;
    green: number;
  };
  actionItems: {
    total: number;
    today: number;
    overdue: number;
    completed: number;
  };
  blockers: {
    total: number;
    high: number;
    medium: number;
    low: number;
  };
  events: {
    total: number;
    thisWeek: number;
    critical: number;
  };
}

export function computeDashboardStats(
  projects: Project[],
  actionItems: ActionItem[],
  blockers: Blocker[],
  timelineEvents: TimelineEvent[]
): DashboardStats {
  const activeBlockers = blockers.filter((b) => !b.resolved);

  return {
    projects: {
      total: projects.length,
      red: projects.filter((p) => p.status === "red").length,
      yellow: projects.filter((p) => p.status === "yellow").length,
      green: projects.filter((p) => p.status === "green").length,
    },
    actionItems: {
      total: actionItems.length,
      today: selectTodayActionItems(actionItems).length,
      overdue: selectOverdueActionItems(actionItems).length,
      completed: actionItems.filter((a) => a.status === "done").length,
    },
    blockers: {
      total: activeBlockers.length,
      high: activeBlockers.filter((b) => b.severity === "high").length,
      medium: activeBlockers.filter((b) => b.severity === "medium").length,
      low: activeBlockers.filter((b) => b.severity === "low").length,
    },
    events: {
      total: timelineEvents.length,
      thisWeek: timelineEvents.filter((e) => isThisWeek(e.startAt)).length,
      critical: timelineEvents.filter((e) => e.critical).length,
    },
  };
}
