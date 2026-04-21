// Obsidian Note Templates
// Lightweight template generators for dashboard → Obsidian workflows

import type { ObsidianNote } from "./types";

// ============================================================================
// Template Types
// ============================================================================

export interface DailyBriefTemplate {
  date: string;
  summary: string;
  priorities: string[];
  risks: string[];
  preparationNeeded: string[];
  stats: {
    dueToday: number;
    overdue: number;
    criticalEvents: number;
  };
}

export interface ProjectSummaryTemplate {
  projectName: string;
  projectType: string;
  status: string;
  stage: string;
  summary: string;
  nextAction?: string;
  activeBlockers: Array<{
    title: string;
    severity: string;
    dueAt?: string;
  }>;
  upcomingEvents: Array<{
    title: string;
    type: string;
    startAt: string;
  }>;
  actionItems: Array<{
    title: string;
    priority: number;
    dueAt?: string;
  }>;
}

export interface ActionCaptureTemplate {
  title: string;
  source: string;
  priority: number;
  dueAt?: string;
  projectName?: string;
  note?: string;
}

export interface BlockerReviewTemplate {
  date: string;
  totalActive: number;
  highSeverity: number;
  criticalProjects: string[];
  blockersByProject: Record<string, string[]>;
  suggestedActions: string[];
}

// ============================================================================
// Daily Brief Template
// ============================================================================

export function generateDailyBriefTemplate(data: DailyBriefTemplate): string {
  const today = new Date(data.date).toDateString();
  const timestamp = new Date().toISOString();

  return `---
date: ${data.date}
type: daily-brief
generated: ${timestamp}
---

# Daily Brief - ${today}

## 🎯 Today's Priorities

${data.priorities.length > 0
    ? data.priorities.map(p => `- [ ] ${p}`).join("\n")
    : "- No priorities set for today"
  }

## ⚠️ Risk Radar

${data.risks.length > 0
    ? data.risks.map(r => `- ${r}`).join("\n")
    : "- No critical risks detected"
  }

## 📋 Preparation Needed

${data.preparationNeeded.length > 0
    ? data.preparationNeeded.map(p => `- [ ] ${p}`).join("\n")
    : "- Nothing to prepare"
  }

## 📊 Stats

| Metric | Count |
|--------|-------|
| Due Today | ${data.stats.dueToday} |
| Overdue | ${data.stats.overdue} |
| Critical Events | ${data.stats.criticalEvents} |

---
*Generated from Personal Ops Dashboard*
`;
}

// ============================================================================
// Project Summary Template
// ============================================================================

export function generateProjectSummaryTemplate(data: ProjectSummaryTemplate): string {
  const timestamp = new Date().toISOString();

  return `---
project: ${data.projectName}
type: ${data.projectType}
status: ${data.status}
stage: ${data.stage}
generated: ${timestamp}
---

# ${data.projectName}

## Summary

${data.summary}

${data.nextAction ? `## 🎯 Next Action

${data.nextAction}
` : ""}
## 🚧 Active Blockers (${data.activeBlockers.length})

${data.activeBlockers.length > 0
    ? data.activeBlockers.map(b => `- [ ] **${b.severity}**: ${b.title}${b.dueAt ? ` (due ${b.dueAt})` : ""}`).join("\n")
    : "- No active blockers"
  }

## 📅 Upcoming Events (${data.upcomingEvents.length})

${data.upcomingEvents.length > 0
    ? data.upcomingEvents.map(e => `- ${e.type}: ${e.title} (${e.startAt})`).join("\n")
    : "- No upcoming events"
  }

## ✅ Action Items (${data.actionItems.length})

${data.actionItems.length > 0
    ? data.actionItems
      .sort((a, b) => a.priority - b.priority)
      .map(a => `- [ ] **P${a.priority}**: ${a.title}${a.dueAt ? ` (due ${a.dueAt})` : ""}`)
      .join("\n")
    : "- No active action items"
  }

---
*Generated from Personal Ops Dashboard*
`;
}

// ============================================================================
// Action Capture Template
// ============================================================================

export function generateActionCaptureTemplate(data: ActionCaptureTemplate): string {
  const timestamp = new Date().toISOString();
  const priorityLabel = data.priority === 1 ? "high" : data.priority === 2 ? "medium" : "low";

  return `---
source: ${data.source}
type: action-capture
captured: ${timestamp}
priority: ${priorityLabel}
${data.projectName ? `project: ${data.projectName}` : ""}
---

# ${data.title}

${data.note ? `**Note:** ${data.note}\n` : ""}
**Priority:** P${data.priority} (${priorityLabel})
**Source:** ${data.source}
${data.dueAt ? `**Due:** ${data.dueAt}` : ""}

## Related

- Link to related notes
- Add context as needed

---
*Captured from Personal Ops Dashboard*
`;
}

// ============================================================================
// Blocker Review Template
// ============================================================================

export function generateBlockerReviewTemplate(data: BlockerReviewTemplate): string {
  const timestamp = new Date().toISOString();

  return `---
date: ${data.date}
type: blocker-review
severity: ${data.highSeverity > 0 ? "high" : "normal"}
generated: ${timestamp}
---

# Blocker Review - ${new Date(data.date).toDateString()}

## Overview

- **Total Active Blockers:** ${data.totalActive}
- **High Severity:** ${data.highSeverity}
- **Critical Projects:** ${data.criticalProjects.join(", ") || "None"}

## By Project

${Object.entries(data.blockersByProject).length > 0
    ? Object.entries(data.blockersByProject)
      .map(([project, blockers]) => `### ${project}\n\n${blockers.map(b => `- [ ] ${b}`).join("\n")}`)
      .join("\n\n")
    : "- No active blockers"
  }

## Suggested Actions

${data.suggestedActions.length > 0
    ? data.suggestedActions.map(a => `- ${a}`).join("\n")
    : "- Monitor situation"
  }

---
*Generated from Personal Ops Dashboard*
`;
}

// ============================================================================
// Quick Capture Templates (for appending)
// ============================================================================

export function generateQuickCaptureLine(text: string, source?: string): string {
  const timestamp = new Date().toLocaleTimeString("en-US", {
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
  });
  return `- [ ] ${text}${source ? ` [${source}]` : ""} (${timestamp})`;
}

export function generateBriefingLine(item: {
  title: string;
  priority: "high" | "medium" | "low";
  content: string;
}): string {
  const priorityEmoji = item.priority === "high" ? "🔴" : item.priority === "medium" ? "🟡" : "🟢";
  return `- ${priorityEmoji} **${item.title}**: ${item.content}`;
}

export function generateRiskSummaryLine(blocker: {
  title: string;
  severity: "low" | "medium" | "high";
  projectName?: string;
}): string {
  const severityEmoji = blocker.severity === "high" ? "🔴" : blocker.severity === "medium" ? "🟡" : "🟢";
  return `- ${severityEmoji} **${blocker.title}**${blocker.projectName ? ` (${blocker.projectName})` : ""}`;
}

// ============================================================================
// Daily Note Append Template
// ============================================================================

export function generateDailyNoteAppend(content: {
  briefingItems?: Array<{ title: string; priority: "high" | "medium" | "low"; content: string }>;
  actionItems?: Array<{ title: string; priority: number }>;
  riskSummary?: Array<{ title: string; severity: "low" | "medium" | "high"; projectName?: string }>;
}): string {
  const sections: string[] = [];

  if (content.briefingItems && content.briefingItems.length > 0) {
    sections.push(`## 📊 Dashboard Briefing\n\n${content.briefingItems.map(generateBriefingLine).join("\n")}`);
  }

  if (content.actionItems && content.actionItems.length > 0) {
    sections.push(`## ✅ New Actions\n\n${content.actionItems
      .sort((a, b) => a.priority - b.priority)
      .map(a => generateQuickCaptureLine(a.title, `P${a.priority}`))
      .join("\n")}`);
  }

  if (content.riskSummary && content.riskSummary.length > 0) {
    sections.push(`## ⚠️ Risk Summary\n\n${content.riskSummary.map(generateRiskSummaryLine).join("\n")}`);
  }

  const timestamp = new Date().toLocaleTimeString("en-US", {
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
  });

  return `\n\n---\n\n**📱 Dashboard Sync** @ ${timestamp}\n\n${sections.join("\n\n")}\n`;
}

// ============================================================================
// Note Title Generators
// ============================================================================

export function generateDailyNoteTitle(date?: string): string {
  const d = date ? new Date(date) : new Date();
  return `Daily/${d.toISOString().split("T")[0]}`;
}

export function generateProjectNoteTitle(projectName: string, type: "summary" | "notes" | "meeting" = "summary"): string {
  const sanitized = projectName.replace(/[^a-zA-Z0-9\s-]/g, "").trim();
  const timestamp = new Date().toISOString().split("T")[0];
  return `Projects/${sanitized}/${type.charAt(0).toUpperCase() + type.slice(1)} ${timestamp}`;
}

export function generateActionNoteTitle(actionTitle: string): string {
  const sanitized = actionTitle.slice(0, 50).replace(/[^a-zA-Z0-9\s-]/g, "").trim();
  const timestamp = new Date().toISOString().split("T")[0];
  return `Actions/${timestamp} ${sanitized}`;
}

// ============================================================================
// Export Summary
// ============================================================================

export function getTemplateSummary(): {
  templates: string[];
  quickActions: string[];
} {
  return {
    templates: [
      "daily-brief",
      "project-summary",
      "action-capture",
      "blocker-review",
    ],
    quickActions: [
      "append-to-daily",
      "create-action-note",
      "create-project-note",
      "append-risk-summary",
    ],
  };
}
