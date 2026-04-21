// Google Tasks Connector
// Maps Google Tasks to ActionItems
// API: https://developers.google.com/tasks/reference/rest

import { BaseConnector } from "../base-connector";
import { RawActionItem, FetchOptions } from "../types";

const GOOGLE_TASKS_API_BASE = "https://tasks.googleapis.com/tasks/v1";

interface GoogleTask {
  id: string;
  title: string;
  notes?: string;
  status: "needsAction" | "completed";
  due?: string; // RFC 3339 timestamp
  completed?: string;
  deleted?: boolean;
  hidden?: boolean;
  position?: string;
  parent?: string;
  links?: Array<{ type: string; description: string; link: string }>;
}

interface GoogleTaskList {
  id: string;
  title: string;
  updated?: string;
}

// Mock data
const mockGoogleTasks: GoogleTask[] = [
  {
    id: "gt-001",
    title: "Complete Costa Rica COE application",
    notes: "Submit all required documents including bank statements",
    status: "needsAction",
    due: new Date(Date.now() + 2 * 24 * 60 * 60 * 1000).toISOString(),
  },
  {
    id: "gt-002",
    title: "Review pitch deck feedback",
    notes: "Consolidate investor feedback and update v4",
    status: "needsAction",
    due: new Date(Date.now() + 5 * 24 * 60 * 60 * 1000).toISOString(),
  },
  {
    id: "gt-003",
    title: "Prepare mid-term grading rubric",
    status: "needsAction",
    due: new Date(Date.now() + 1 * 24 * 60 * 60 * 1000).toISOString(),
  },
  {
    id: "gt-004",
    title: "Follow up on tax documents",
    notes: "Call accountant about missing W-2",
    status: "needsAction",
    due: new Date(Date.now()).toISOString(),
  },
  {
    id: "gt-005",
    title: "Completed sample task",
    status: "completed",
    completed: new Date().toISOString(),
  },
];

export class GoogleTasksConnector extends BaseConnector {
  id = "google-tasks" as const;

  constructor() {
    super({
      id: "google-tasks",
      name: "Google Tasks",
      description: "Sync tasks from Google Tasks",
      entityTypesSupported: ["action-item"],
      authMode: "oauth2",
      syncMode: "polling",
      pollInterval: 5 * 60 * 1000,
      mockEnabled: false,
    });
  }

  protected async validateCredentials(): Promise<boolean> {
    if (this.mockMode) return true;
    return !!this.credentials.accessToken;
  }

  async fetchActionItems(options?: FetchOptions): Promise<RawActionItem[]> {
    if (this.shouldUseMock()) {
      return this.fetchMockTasks(options);
    }
    return this.fetchRealTasks(options);
  }

  private async fetchRealTasks(options?: FetchOptions): Promise<RawActionItem[]> {
    const accessToken = this.credentials.accessToken || process.env.GOOGLE_TASKS_ACCESS_TOKEN;
    if (!accessToken) {
      throw new Error("Google Tasks access token not configured");
    }

    try {
      // Get all task lists
      const listsResponse = await fetch(`${GOOGLE_TASKS_API_BASE}/users/@me/lists`, {
        headers: { Authorization: `Bearer ${accessToken}` },
      });

      if (!listsResponse.ok) {
        throw new Error(`Google Tasks API error: ${listsResponse.status}`);
      }

      const listsData = await listsResponse.json();
      const taskLists: GoogleTaskList[] = listsData.items || [];

      const allTasks: RawActionItem[] = [];

      // Fetch tasks from each list
      for (const list of taskLists) {
        const params = new URLSearchParams({
          showCompleted: "false",
          maxResults: String(options?.limit || 100),
        });

        if (options?.since) {
          params.append("completedMin", options.since);
        }

        const tasksResponse = await fetch(
          `${GOOGLE_TASKS_API_BASE}/lists/${list.id}/tasks?${params}`,
          { headers: { Authorization: `Bearer ${accessToken}` } }
        );

        if (tasksResponse.ok) {
          const tasksData = await tasksResponse.json();
          const tasks: GoogleTask[] = tasksData.items || [];

          for (const task of tasks) {
            if (!task.deleted && task.status !== "completed") {
              allTasks.push(this.normalizeTask(task, list.title));
            }
          }
        }
      }

      return allTasks;
    } catch (error) {
      console.error("Google Tasks fetch error:", error);
      throw error;
    }
  }

  private async fetchMockTasks(options?: FetchOptions): Promise<RawActionItem[]> {
    await new Promise((resolve) => setTimeout(resolve, 500));
    let tasks = mockGoogleTasks.filter((t) => t.status !== "completed" && !t.deleted);

    if (options?.since) {
      const since = new Date(options.since);
      tasks = tasks.filter((t) => t.due && new Date(t.due) >= since);
    }

    if (options?.limit) {
      tasks = tasks.slice(0, options.limit);
    }

    return tasks.map((t) => this.normalizeTask(t, "My Tasks"));
  }

  private normalizeTask(task: GoogleTask, listName?: string): RawActionItem {
    // Infer priority from title keywords
    const priority = this.inferPriority(task.title);

    // Map status
    const status = task.status === "completed" ? "done" : "todo";

    // Build project hint from list name
    const projectHint = listName?.toLowerCase().replace(/\s+/g, "-");

    return {
      externalId: task.id,
      source: "google-tasks",
      title: task.title,
      description: task.notes,
      priority,
      dueAt: task.due,
      projectName: listName !== "My Tasks" ? listName : undefined,
      status,
      url: task.links?.[0]?.link,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
  }

  private inferPriority(title: string): 1 | 2 | 3 {
    const lower = title.toLowerCase();
    if (lower.includes("urgent") || lower.includes("critical") || lower.includes("asap")) {
      return 1;
    }
    if (lower.includes("important") || lower.includes("high priority")) {
      return 2;
    }
    return 3;
  }
}

export const googleTasksConnector = new GoogleTasksConnector();
