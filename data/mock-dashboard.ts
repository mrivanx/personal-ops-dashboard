// Personal Ops Dashboard - Mock Data
// Realistic mock data representing actual personal operations

import {
  Project,
  ActionItem,
  Blocker,
  TimelineEvent,
  FileRecord,
  DashboardSummary,
} from "@/types/dashboard";

// Helper to get today's date as ISO string
const today = new Date();
const formatDate = (daysOffset: number = 0): string => {
  const date = new Date(today);
  date.setDate(date.getDate() + daysOffset);
  return date.toISOString();
};

// Mock Projects - 5 real-world parallel projects
export const mockProjects: Project[] = [
  {
    id: "proj-001",
    name: "Costa Rica COE Trip",
    type: "travel",
    status: "yellow",
    stage: "Planning & Booking",
    summary:
      "Digital nomad visa trip preparation. Need COE, accommodation booked, and travel insurance.",
    nextAction: "Submit COE application with bank statements",
    blockerCount: 1,
    updatedAt: formatDate(-2),
    tags: ["visa", "travel", "q2-2026"],
  },
  {
    id: "proj-002",
    name: "Coffactor / TerraTact Business",
    type: "business",
    status: "red",
    stage: "Fundraising & MVP",
    summary:
      "Climate-tech coffee marketplace. Seed round discussions ongoing. Need to finalize MVP for pilot.",
    nextAction: "Schedule investor follow-up calls",
    blockerCount: 2,
    updatedAt: formatDate(-5),
    tags: ["startup", "climate", "fundraising"],
  },
  {
    id: "proj-003",
    name: "YAU Lecturer Application",
    type: "application",
    status: "green",
    stage: "Document Preparation",
    summary:
      "Visiting lecturer position at YAU. Portfolio and reference letters in progress.",
    nextAction: "Finalize teaching portfolio PDF",
    blockerCount: 0,
    updatedAt: formatDate(-1),
    tags: ["academic", "teaching", "career"],
  },
  {
    id: "proj-004",
    name: "Teaching Operations",
    type: "teaching",
    status: "yellow",
    stage: "Active Semester",
    summary:
      "Current semester courses: Creative Coding and AI for Designers. Mid-term reviews coming up.",
    nextAction: "Prepare mid-term review materials",
    blockerCount: 1,
    updatedAt: formatDate(-3),
    tags: ["teaching", "semester", "students"],
  },
  {
    id: "proj-005",
    name: "Personal Admin / Docs",
    type: "personal",
    status: "red",
    stage: "Tax & Renewal Season",
    summary:
      "Tax filing 2025, passport renewal, health insurance review, and subscription audits.",
    nextAction: "File tax extension form",
    blockerCount: 1,
    updatedAt: formatDate(-7),
    tags: ["admin", "taxes", "renewals"],
  },
];

// Mock Action Items - Today Focus
export const mockActionItems: ActionItem[] = [
  {
    id: "act-001",
    title: "Submit Costa Rica COE application",
    source: "project",
    priority: 1,
    dueAt: formatDate(0),
    linkedProjectId: "proj-001",
    status: "todo",
    note: "Need bank statements from last 3 months",
  },
  {
    id: "act-002",
    title: "Follow up with Seed investor (Chen)",
    source: "task",
    priority: 1,
    dueAt: formatDate(0),
    linkedProjectId: "proj-002",
    status: "todo",
    note: "Waiting for term sheet feedback",
  },
  {
    id: "act-003",
    title: "Review mid-term project submissions",
    source: "calendar",
    priority: 2,
    dueAt: formatDate(0),
    linkedProjectId: "proj-004",
    status: "doing",
    note: "12 submissions to review",
  },
  {
    id: "act-004",
    title: "File tax extension (Form 4868)",
    source: "task",
    priority: 1,
    dueAt: formatDate(1),
    linkedProjectId: "proj-005",
    status: "blocked",
    note: "Deadline tomorrow - can't delay further",
  },
  {
    id: "act-005",
    title: "Compile teaching portfolio",
    source: "project",
    priority: 2,
    dueAt: formatDate(2),
    linkedProjectId: "proj-003",
    status: "doing",
    note: "Gather syllabi and student evaluations",
  },
];

// Mock Blockers
export const mockBlockers: Blocker[] = [
  {
    id: "blk-001",
    title: "Missing 3-month bank statements for COE",
    projectId: "proj-001",
    severity: "high",
    dueAt: formatDate(2),
    owner: "Self",
    suggestedNextAction: "Contact bank for certified statements",
    resolved: false,
  },
  {
    id: "blk-002",
    title: "Lead investor paused due to market conditions",
    projectId: "proj-002",
    severity: "high",
    dueAt: formatDate(7),
    owner: "Chen (Investor)",
    suggestedNextAction: "Schedule call to understand concerns",
    resolved: false,
  },
  {
    id: "blk-003",
    title: "CTO candidate declined offer",
    projectId: "proj-002",
    severity: "medium",
    dueAt: formatDate(14),
    owner: "Self",
    suggestedNextAction: "Reach out to backup candidate (Alex)",
    resolved: false,
  },
  {
    id: "blk-004",
    title: "Student grading system access expired",
    projectId: "proj-004",
    severity: "medium",
    dueAt: formatDate(0),
    owner: "IT Support",
    suggestedNextAction: "Submit IT ticket #4412",
    resolved: false,
  },
  {
    id: "blk-005",
    title: "Missing W-2 from previous employer",
    projectId: "proj-005",
    severity: "high",
    dueAt: formatDate(-2), // Already past due
    owner: "Previous Employer HR",
    suggestedNextAction: "Call HR directly, not just email",
    resolved: false,
  },
  {
    id: "blk-006",
    title: "Passport photo requirements unclear",
    projectId: "proj-005",
    severity: "low",
    dueAt: formatDate(30),
    owner: "Self",
    suggestedNextAction: "Check embassy website for updated specs",
    resolved: false,
  },
];

// Mock Timeline Events - Next 7 Days
export const mockTimelineEvents: TimelineEvent[] = [
  {
    id: "evt-001",
    title: "COE Application Deadline",
    type: "deadline",
    startAt: formatDate(0),
    critical: true,
    linkedProjectId: "proj-001",
  },
  {
    id: "evt-002",
    title: "Coffee Chat: Potential Advisor",
    type: "meeting",
    startAt: formatDate(0) + "T15:00:00.000Z",
    endAt: formatDate(0) + "T16:00:00.000Z",
    critical: false,
    linkedProjectId: "proj-002",
  },
  {
    id: "evt-003",
    title: "Tax Extension Filing",
    type: "deadline",
    startAt: formatDate(1),
    critical: true,
    linkedProjectId: "proj-005",
  },
  {
    id: "evt-004",
    title: "Teaching Portfolio Due",
    type: "submission",
    startAt: formatDate(2),
    critical: true,
    linkedProjectId: "proj-003",
  },
  {
    id: "evt-005",
    title: "Team Sync: TerraTact",
    type: "meeting",
    startAt: formatDate(2) + "T10:00:00.000Z",
    endAt: formatDate(2) + "T11:00:00.000Z",
    critical: false,
    linkedProjectId: "proj-002",
  },
  {
    id: "evt-006",
    title: "AWS Subscription Renewal",
    type: "payment",
    startAt: formatDate(3),
    critical: false,
  },
  {
    id: "evt-007",
    title: "Mid-Term Review Session",
    type: "meeting",
    startAt: formatDate(4) + "T14:00:00.000Z",
    endAt: formatDate(4) + "T16:00:00.000Z",
    critical: true,
    linkedProjectId: "proj-004",
  },
  {
    id: "evt-008",
    title: "Investor Call: Chen Follow-up",
    type: "meeting",
    startAt: formatDate(5) + "T09:00:00.000Z",
    endAt: formatDate(5) + "T10:00:00.000Z",
    critical: true,
    linkedProjectId: "proj-002",
  },
  {
    id: "evt-009",
    title: "Health Insurance Review Deadline",
    type: "deadline",
    startAt: formatDate(6),
    critical: false,
    linkedProjectId: "proj-005",
  },
  {
    id: "evt-010",
    title: "Flight Check: Costa Rica Options",
    type: "trip",
    startAt: formatDate(7),
    critical: false,
    linkedProjectId: "proj-001",
  },
  {
    id: "evt-011",
    title: "Quarterly Business Tax Payment",
    type: "payment",
    startAt: formatDate(5),
    critical: true,
    linkedProjectId: "proj-002",
  },
  {
    id: "evt-012",
    title: "YAU Application Portal Closes",
    type: "deadline",
    startAt: formatDate(14),
    critical: true,
    linkedProjectId: "proj-003",
  },
];

// Mock Recent Files
export const mockRecentFiles: FileRecord[] = [
  {
    id: "file-001",
    name: "COE_Bank_Statements_Q1.pdf",
    uploadedAt: formatDate(-1),
    type: "pdf",
    linkedProjectId: "proj-001",
    inferredCategory: "Financial Document",
    suggestedAction: "Submit with COE application",
  },
  {
    id: "file-002",
    name: "TerraTact_Pitch_Deck_v3.pdf",
    uploadedAt: formatDate(-2),
    type: "pdf",
    linkedProjectId: "proj-002",
    inferredCategory: "Investment Material",
    suggestedAction: "Send to interested investors",
  },
  {
    id: "file-003",
    name: "Teaching_Portfolio_Draft.pages",
    uploadedAt: formatDate(-1),
    type: "doc",
    linkedProjectId: "proj-003",
    inferredCategory: "Academic Portfolio",
    suggestedAction: "Export to PDF and finalize",
  },
  {
    id: "file-004",
    name: "Student_Midterm_Grades.xlsx",
    uploadedAt: formatDate(-3),
    type: "sheet",
    linkedProjectId: "proj-004",
    inferredCategory: "Grade Sheet",
    suggestedAction: "Upload to grading system",
  },
  {
    id: "file-005",
    name: "Tax_Documents_2024.zip",
    uploadedAt: formatDate(-5),
    type: "other",
    linkedProjectId: "proj-005",
    inferredCategory: "Tax Archive",
    suggestedAction: "Organize for filing",
  },
  {
    id: "file-006",
    name: "Passport_Photo_2025.jpg",
    uploadedAt: formatDate(-4),
    type: "image",
    linkedProjectId: "proj-005",
    inferredCategory: "ID Photo",
    suggestedAction: "Verify meets requirements",
  },
  {
    id: "file-007",
    name: "Costa_Rica_Housing_Options.pdf",
    uploadedAt: formatDate(-6),
    type: "pdf",
    linkedProjectId: "proj-001",
    inferredCategory: "Housing Research",
    suggestedAction: "Contact top 3 options",
  },
  {
    id: "file-008",
    name: "Letter_of_Recommendation_Smith.pdf",
    uploadedAt: formatDate(-2),
    type: "pdf",
    linkedProjectId: "proj-003",
    inferredCategory: "Reference Letter",
    suggestedAction: "Add to application package",
  },
];

// Dashboard Summary
export const mockDashboardSummary: DashboardSummary = {
  todayDate: formatDate(0),
  todayKeyItemsCount: 5,
  nextSevenDaysEventsCount: 11,
  redProjectsCount: 2,
  yellowProjectsCount: 2,
  greenProjectsCount: 1,
  activeBlockersCount: 6,
};

// Helper functions for data access
export function getProjectById(id: string): Project | undefined {
  return mockProjects.find((p) => p.id === id);
}

export function getBlockersForProject(projectId: string): Blocker[] {
  return mockBlockers.filter(
    (b) => b.projectId === projectId && !b.resolved
  );
}

export function getEventsForNextDays(days: number = 7): TimelineEvent[] {
  const cutoff = new Date();
  cutoff.setDate(cutoff.getDate() + days);
  return mockTimelineEvents.filter((e) => {
    const eventDate = new Date(e.startAt);
    return eventDate <= cutoff;
  });
}

export function getTodayActionItems(): ActionItem[] {
  const todayStr = formatDate(0).split("T")[0];
  return mockActionItems.filter((a) => {
    if (!a.dueAt) return false;
    const dueDate = a.dueAt.split("T")[0];
    return dueDate === todayStr && a.status !== "done";
  });
}

export function getCriticalBlockers(): Blocker[] {
  return mockBlockers.filter(
    (b) => !b.resolved && b.severity === "high"
  );
}
