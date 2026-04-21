// Personal Ops Dashboard - Briefing Engine
// Rule-based briefing generation

import {
  Project,
  ActionItem,
  Blocker,
  TimelineEvent,
  FileRecord,
} from "@/types/dashboard";

export interface TodayBrief {
  summary: string;
  stats: {
    dueToday: number;
    overdue: number;
    criticalEvents: number;
  };
  topPriority: string[];
  quickWins: string[];
}

export interface WeekOutlook {
  headline: string;
  keyDays: { day: string; events: string[] }[];
  preparationNeeded: string[];
}

export interface RiskSummary {
  criticalCount: number;
  redProjects: string[];
  imminentDeadlines: { title: string; due: string }[];
  highBlockers: string[];
}

export interface ProjectsNeedingAttention {
  stalled: string[];
  noNextAction: string[];
  highBlockerCount: { name: string; count: number }[];
}

/**
 * Generate today briefing
 */
export function generateTodayBrief(
  actionItems: ActionItem[],
  blockers: Blocker[],
  timelineEvents: TimelineEvent[]
): TodayBrief {
  const now = new Date();
  const today = now.toISOString().split("T")[0];

  // Items due today
  const dueToday = actionItems.filter(
    (a) => a.dueAt?.split("T")[0] === today && a.status !== "done"
  );

  // Overdue items
  const overdue = actionItems.filter(
    (a) =>
      a.dueAt &&
      new Date(a.dueAt) < now &&
      a.status !== "done"
  );

  // Critical events today
  const criticalEvents = timelineEvents.filter(
    (e) =>
      e.startAt.split("T")[0] === today && e.critical &&
      new Date(e.startAt) > now
  );

  // Top priorities (P1 + critical)
  const topPriority = dueToday
    .filter((a) => a.priority === 1)
    .map((a) => a.title)
    .slice(0, 3);

  // Quick wins (P3, no blockers)
  const quickWins = actionItems
    .filter((a) => a.priority === 3 && a.status !== "done")
    .map((a) => a.title)
    .slice(0, 2);

  // Generate summary
  let summary = "";
  if (dueToday.length === 0) {
    summary = "Clear schedule today. Focus on strategic work.";
  } else if (dueToday.length <= 2) {
    summary = `Light day with ${dueToday.length} focus item${dueToday.length > 1 ? 's' : ''}.`;
  } else {
    summary = `Heavy day ahead with ${dueToday.length} items due.`;
  }

  if (overdue.length > 0) {
    summary += ` ${overdue.length} item${overdue.length > 1 ? 's' : ''} overdue.`;
  }

  return {
    summary,
    stats: {
      dueToday: dueToday.length,
      overdue: overdue.length,
      criticalEvents: criticalEvents.length,
    },
    topPriority,
    quickWins,
  };
}

/**
 * Generate 7-day outlook
 */
export function generateWeekOutlook(
  timelineEvents: TimelineEvent[],
  actionItems: ActionItem[]
): WeekOutlook {
  const now = new Date();
  const nextWeek = new Date();
  nextWeek.setDate(nextWeek.getDate() + 7);

  const upcomingEvents = timelineEvents.filter(
    (e) => {
      const date = new Date(e.startAt);
      return date >= now && date <= nextWeek;
    }
  ).sort((a, b) => new Date(a.startAt).getTime() - new Date(b.startAt).getTime());

  // Group by day
  const eventsByDay = new Map<string, string[]>();
  upcomingEvents.forEach((e) => {
    const day = new Date(e.startAt).toLocaleDateString("en-US", {
      weekday: "short",
      month: "short",
      day: "numeric",
    });
    if (!eventsByDay.has(day)) {
      eventsByDay.set(day, []);
    }
    eventsByDay.get(day)!.push(e.title);
  });

  const keyDays = Array.from(eventsByDay.entries()).slice(0, 5).map(([day, events]) => ({
    day,
    events: events.slice(0, 3),
  }));

  // Preparation needed
  const preparationNeeded: string[] = [];
  const criticalEvents = upcomingEvents.filter((e) => e.critical);
  if (criticalEvents.length > 0) {
    preparationNeeded.push(`${criticalEvents.length} critical events require prep`);
  }

  // Items due within week
  const dueThisWeek = actionItems.filter(
    (a) =>
      a.dueAt &&
      new Date(a.dueAt) >= now &&
      new Date(a.dueAt) <= nextWeek &&
      a.status !== "done"
  );
  if (dueThisWeek.length > 3) {
    preparationNeeded.push(`${dueThisWeek.length} items due this week`);
  }

  let headline = "";
  if (upcomingEvents.length === 0) {
    headline = "Quiet week ahead. Good time for deep work.";
  } else if (upcomingEvents.length < 5) {
    headline = "Light schedule. Space for planning.";
  } else {
    headline = `Busy week with ${upcomingEvents.length} events.`;
  }

  return {
    headline,
    keyDays,
    preparationNeeded,
  };
}

/**
 * Generate risk summary
 */
export function generateRiskSummary(
  projects: Project[],
  blockers: Blocker[],
  timelineEvents: TimelineEvent[]
): RiskSummary {
  const now = new Date();
  const hours72 = 72 * 60 * 60 * 1000;

  // Red projects
  const redProjects = projects
    .filter((p) => p.status === "red")
    .map((p) => p.name);

  // Imminent deadlines
  const imminentDeadlines = timelineEvents
    .filter((e) => {
      const eventTime = new Date(e.startAt).getTime();
      const timeUntil = eventTime - now.getTime();
      return timeUntil > 0 && timeUntil <= hours72 && (e.critical || e.type === "deadline");
    })
    .map((e) => ({
      title: e.title,
      due: new Date(e.startAt).toLocaleString("en-US", {
        weekday: "short",
        hour: "numeric",
        hour12: true,
      }),
    }));

  // High severity blockers
  const highBlockers = blockers
    .filter((b) => !b.resolved && b.severity === "high")
    .map((b) => b.title)
    .slice(0, 3);

  return {
    criticalCount: redProjects.length + highBlockers.length + imminentDeadlines.length,
    redProjects,
    imminentDeadlines,
    highBlockers,
  };
}

/**
 * Generate projects needing attention
 */
export function generateProjectsNeedingAttention(
  projects: Project[],
  actionItems: ActionItem[],
  blockers: Blocker[]
): ProjectsNeedingAttention {
  const now = new Date();
  const weekAgo = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);

  // Stalled projects (no update in 7+ days, not green)
  const stalled = projects
    .filter((p) => {
      if (p.status === "green") return false;
      const updated = new Date(p.updatedAt);
      return updated < weekAgo;
    })
    .map((p) => p.name);

  // Projects without next action
  const noNextAction = projects
    .filter((p) => !p.nextAction || p.nextAction.trim() === "")
    .map((p) => p.name);

  // Projects with multiple blockers
  const blockerCounts = new Map<string, number>();
  blockers
    .filter((b) => !b.resolved)
    .forEach((b) => {
      blockerCounts.set(b.projectId, (blockerCounts.get(b.projectId) || 0) + 1);
    });

  const highBlockerCount = Array.from(blockerCounts.entries())
    .filter(([_, count]) => count >= 2)
    .map(([projectId, count]) => {
      const project = projects.find((p) => p.id === projectId);
      return { name: project?.name || "Unknown", count };
    });

  return {
    stalled,
    noNextAction,
    highBlockerCount,
  };
}

/**
 * Generate full briefing
 */
export interface FullBriefing {
  today: TodayBrief;
  outlook: WeekOutlook;
  risks: RiskSummary;
  attention: ProjectsNeedingAttention;
  generatedAt: string;
}

export function generateFullBriefing(
  projects: Project[],
  actionItems: ActionItem[],
  blockers: Blocker[],
  timelineEvents: TimelineEvent[]
): FullBriefing {
  return {
    today: generateTodayBrief(actionItems, blockers, timelineEvents),
    outlook: generateWeekOutlook(timelineEvents, actionItems),
    risks: generateRiskSummary(projects, blockers, timelineEvents),
    attention: generateProjectsNeedingAttention(projects, actionItems, blockers),
    generatedAt: new Date().toISOString(),
  };
}
