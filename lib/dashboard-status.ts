// Personal Ops Dashboard - Status Rules
// Deterministic rules for project health status (Phase 1 - no AI)

import { Project, Blocker, ProjectStatus } from "@/types/dashboard";

// Configuration constants for status rules
const STATUS_CONFIG = {
  // Days without update before triggering yellow
  staleThresholdDays: 14,

  // Days until deadline to trigger yellow
  upcomingDeadlineThreshold: 7,

  // Days until deadline to trigger red
  criticalDeadlineThreshold: 2,

  // Days after update to consider "recent"
  recentUpdateThreshold: 7,
};

/**
 * Check if project has high severity blockers
 */
function hasHighSeverityBlockers(
  blockers: Blocker[],
  projectId: string
): boolean {
  return blockers.some(
    (b) => b.projectId === projectId && !b.resolved && b.severity === "high"
  );
}

/**
 * Check if project has any active blockers
 */
function hasActiveBlockers(blockers: Blocker[], projectId: string): boolean {
  return blockers.some((b) => b.projectId === projectId && !b.resolved);
}

/**
 * Check if project was updated recently (within threshold)
 */
function hasRecentUpdate(project: Project): boolean {
  const lastUpdate = new Date(project.updatedAt);
  const daysSinceUpdate =
    (Date.now() - lastUpdate.getTime()) / (1000 * 60 * 60 * 24);
  return daysSinceUpdate <= STATUS_CONFIG.recentUpdateThreshold;
}

/**
 * Check if project has critical upcoming deadline (within critical threshold)
 */
function hasCriticalUpcomingDeadline(
  project: Project,
  blockers: Blocker[]
): boolean {
  // Check blockers with due dates
  const projectBlockers = blockers.filter(
    (b) => b.projectId === project.id && !b.resolved && b.dueAt
  );

  for (const blocker of projectBlockers) {
    if (!blocker.dueAt) continue;
    const dueDate = new Date(blocker.dueAt);
    const daysUntil =
      (dueDate.getTime() - Date.now()) / (1000 * 60 * 60 * 24);
    if (daysUntil <= STATUS_CONFIG.criticalDeadlineThreshold && daysUntil >= 0) {
      return true;
    }
    if (daysUntil < 0) {
      // Past due
      return true;
    }
  }

  return false;
}

/**
 * Check if project has upcoming deadline within 7 days
 */
function hasUpcomingDeadline(project: Project, blockers: Blocker[]): boolean {
  const projectBlockers = blockers.filter(
    (b) => b.projectId === project.id && !b.resolved && b.dueAt
  );

  for (const blocker of projectBlockers) {
    if (!blocker.dueAt) continue;
    const dueDate = new Date(blocker.dueAt);
    const daysUntil =
      (dueDate.getTime() - Date.now()) / (1000 * 60 * 60 * 24);
    if (daysUntil <= STATUS_CONFIG.upcomingDeadlineThreshold && daysUntil >= 0) {
      return true;
    }
  }

  return false;
}

/**
 * Check if project lacks clear next action
 */
function lacksNextAction(project: Project): boolean {
  return !project.nextAction || project.nextAction.trim() === "";
}

/**
 * Calculate project status based on deterministic rules
 *
 * RED if:
 * - Has high severity blocker, OR
 * - Has critical upcoming/past deadline, OR
 * - Lacks clear next action
 *
 * YELLOW if:
 * - Has active blockers (not high severity), OR
 * - Has upcoming deadline within 7 days, OR
 * - Not updated in 7-14 days
 *
 * GREEN if:
 * - No high priority blockers, AND
 * - No critical upcoming deadlines, AND
 * - Updated within last 7 days
 */
export function calculateProjectStatus(
  project: Project,
  blockers: Blocker[]
): ProjectStatus {
  // RED conditions (most severe)
  if (hasHighSeverityBlockers(blockers, project.id)) {
    return "red";
  }

  if (hasCriticalUpcomingDeadline(project, blockers)) {
    return "red";
  }

  if (lacksNextAction(project)) {
    return "red";
  }

  // YELLOW conditions
  if (hasActiveBlockers(blockers, project.id)) {
    return "yellow";
  }

  if (hasUpcomingDeadline(project, blockers)) {
    return "yellow";
  }

  if (!hasRecentUpdate(project)) {
    return "yellow";
  }

  // Default to GREEN
  return "green";
}

/**
 * Get status explanation for a project
 */
export function getStatusExplanation(
  project: Project,
  blockers: Blocker[]
): string {
  const status = calculateProjectStatus(project, blockers);

  if (status === "red") {
    if (hasHighSeverityBlockers(blockers, project.id)) {
      return "High severity blocker preventing progress";
    }
    if (hasCriticalUpcomingDeadline(project, blockers)) {
      return "Critical deadline approaching or past due";
    }
    if (lacksNextAction(project)) {
      return "No clear next action defined";
    }
  }

  if (status === "yellow") {
    if (hasActiveBlockers(blockers, project.id)) {
      return "Active blockers need attention";
    }
    if (hasUpcomingDeadline(project, blockers)) {
      return "Upcoming deadline within 7 days";
    }
    if (!hasRecentUpdate(project)) {
      return "No recent updates (7+ days)";
    }
  }

  return "Project on track";
}

/**
 * Get status color for UI
 */
export function getStatusColor(status: ProjectStatus): string {
  switch (status) {
    case "green":
      return "bg-emerald-500";
    case "yellow":
      return "bg-amber-500";
    case "red":
      return "bg-rose-500";
    default:
      return "bg-slate-400";
  }
}

/**
 * Get status border color for UI
 */
export function getStatusBorderColor(status: ProjectStatus): string {
  switch (status) {
    case "green":
      return "border-emerald-500/30";
    case "yellow":
      return "border-amber-500/30";
    case "red":
      return "border-rose-500/30";
    default:
      return "border-slate-400/30";
  }
}

/**
 * Get status background color for UI
 */
export function getStatusBgColor(status: ProjectStatus): string {
  switch (status) {
    case "green":
      return "bg-emerald-500/10";
    case "yellow":
      return "bg-amber-500/10";
    case "red":
      return "bg-rose-500/10";
    default:
      return "bg-slate-500/10";
  }
}

/**
 * Status label mapping
 */
export const statusLabels: Record<ProjectStatus, string> = {
  green: "On Track",
  yellow: "Needs Attention",
  red: "Blocked / At Risk",
};

/**
 * Severity color mapping
 */
export function getSeverityColor(severity: "low" | "medium" | "high"): string {
  switch (severity) {
    case "high":
      return "text-rose-500 bg-rose-500/10 border-rose-500/20";
    case "medium":
      return "text-amber-500 bg-amber-500/10 border-amber-500/20";
    case "low":
      return "text-slate-500 bg-slate-500/10 border-slate-500/20";
    default:
      return "text-slate-500 bg-slate-500/10";
  }
}

/**
 * Priority indicator
 */
export function getPriorityIndicator(priority: number): string {
  switch (priority) {
    case 1:
      return "text-rose-500";
    case 2:
      return "text-amber-500";
    case 3:
      return "text-emerald-500";
    default:
      return "text-slate-500";
  }
}
