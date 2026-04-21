// TickTick Connector
// Maps TickTick tasks to ActionItems
// Real API: https://developer.ticktick.com/

import { BaseConnector } from "../base-connector";
import {
  ConnectorConfig,
  RawActionItem,
  FetchOptions,
} from "../types";

// TickTick API types (simplified)
interface TickTickTask {
  id: string;
  title: string;
  content?: string;
  status: 0 | 1 | 2; // 0=normal, 1=completed, 2=archived
  priority: 0 | 1 | 3 | 5; // 0=none, 1=low, 3=medium, 5=high
  dueDate?: string; // timestamp
  projectId?: string;
  projectName?: string;
  tags?: string[];
  createdTime: string;
  modifiedTime: string;
  url?: string;
}

interface TickTickProject {
  id: string;
  name: string;
  color?: string;
}

// Real API configuration
const TICKTICK_API_BASE = "https://api.ticktick.com/open/v1";

// Mock TickTick data
const mockTickTickTasks: TickTickTask[] = [
  {
    id: "tt-001",
    title: "Complete Costa Rica COE application",
    content: "Submit all required documents including bank statements",
    status: 0,
    priority: 5,
    dueDate: new Date(Date.now() + 2 * 24 * 60 * 60 * 1000).toISOString(),
    projectId: "proj-001",
    projectName: "Costa Rica COE Trip",
    tags: ["visa", "urgent"],
    createdTime: new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString(),
    modifiedTime: new Date().toISOString(),
  },
  {
    id: "tt-002",
    title: "Review pitch deck feedback",
    content: "Consolidate investor feedback and update v4",
    status: 0,
    priority: 3,
    projectId: "proj-002",
    projectName: "Coffactor Business",
    tags: ["startup", "fundraising"],
    createdTime: new Date(Date.now() - 3 * 24 * 60 * 60 * 1000).toISOString(),
    modifiedTime: new Date().toISOString(),
  },
  {
    id: "tt-003",
    title: "Prepare mid-term grading rubric",
    status: 0,
    priority: 1,
    dueDate: new Date(Date.now() + 1 * 24 * 60 * 60 * 1000).toISOString(),
    projectId: "proj-004",
    projectName: "Teaching Operations",
    tags: ["grading", "students"],
    createdTime: new Date(Date.now() - 2 * 24 * 60 * 60 * 1000).toISOString(),
    modifiedTime: new Date().toISOString(),
  },
  {
    id: "tt-004",
    title: "Follow up on tax documents",
    content: "Call accountant about missing W-2",
    status: 0,
    priority: 5,
    dueDate: new Date(Date.now() + 0).toISOString(), // Today
    projectId: "proj-005",
    projectName: "Personal Admin",
    tags: ["taxes", "urgent"],
    createdTime: new Date(Date.now() - 1 * 24 * 60 * 60 * 1000).toISOString(),
    modifiedTime: new Date().toISOString(),
  },
];

export class TickTickConnector extends BaseConnector {
  id = "ticktick" as const;

  constructor() {
    super({
      id: "ticktick",
      name: "TickTick",
      description: "Sync tasks from TickTick",
      entityTypesSupported: ["action-item"],
      authMode: "api-key",
      syncMode: "polling",
      pollInterval: 5 * 60 * 1000,
      mockEnabled: false,
    });
  }

  // ============================================================================
  // Authentication
  // ============================================================================

  protected async validateCredentials(): Promise<boolean> {
    // In real implementation, would validate API key with TickTick
    if (this.mockMode) {
      return true;
    }
    // Real validation would happen here
    return !!this.credentials.apiKey;
  }

  // ============================================================================
  // Fetch Methods
  // ============================================================================

  async fetchActionItems(options?: FetchOptions): Promise<RawActionItem[]> {
    if (this.shouldUseMock()) {
      return this.fetchMockTasks(options);
    }

    // Real API implementation
    return this.fetchRealTasks(options);
  }

  private async fetchRealTasks(options?: FetchOptions): Promise<RawActionItem[]> {
    const apiKey = this.credentials.apiKey;
    if (!apiKey) {
      throw new Error("TickTick API key not configured");
    }

    try {
      // Fetch projects first to build name mapping
      const projects = await this.fetchProjects();
      const projectMap = new Map(projects.map((p) => [p.id, p.name]));

      // Fetch tasks with optional date filter
      const since = options?.since
        ? `?since=${encodeURIComponent(options.since)}`
        : "";

      const response = await fetch(`${TICKTICK_API_BASE}/task${since}`, {
        headers: {
          Authorization: `Bearer ${apiKey}`,
          "Content-Type": "application/json",
        },
      });

      if (!response.ok) {
        throw new Error(`TickTick API error: ${response.status} ${response.statusText}`);
      }

      const tasks: TickTickTask[] = await response.json();

      // Filter out completed/archived unless specified
      const activeTasks = tasks.filter((t) => t.status === 0);

      // Map and normalize
      return activeTasks.map((task) => ({
        ...this.normalizeTask(task),
        projectName: task.projectName || projectMap.get(task.projectId || "") || undefined,
      }));
    } catch (error) {
      console.error("TickTick fetch error:", error);
      throw error;
    }
  }

  private async fetchProjects(): Promise<TickTickProject[]> {
    const apiKey = this.credentials.apiKey;
    if (!apiKey) return [];

    try {
      const response = await fetch(`${TICKTICK_API_BASE}/project`, {
        headers: {
          Authorization: `Bearer ${apiKey}`,
          "Content-Type": "application/json",
        },
      });

      if (!response.ok) {
        console.warn(`Failed to fetch TickTick projects: ${response.status}`);
        return [];
      }

      return await response.json();
    } catch (error) {
      console.warn("Failed to fetch TickTick projects:", error);
      return [];
    }
  }

  private async fetchMockTasks(options?: FetchOptions): Promise<RawActionItem[]> {
    // Simulate API delay
    await new Promise((resolve) => setTimeout(resolve, 500));

    let tasks = [...mockTickTickTasks];

    // Apply filters
    if (options?.since) {
      const since = new Date(options.since);
      tasks = tasks.filter((t) => new Date(t.modifiedTime) > since);
    }

    // Convert to RawActionItem
    return tasks.map((task) => this.normalizeTask(task));
  }

  // ============================================================================
  // Normalization
  // ============================================================================

  private normalizeTask(task: TickTickTask): RawActionItem {
    // Map TickTick priority (0=none, 1=low, 3=medium, 5=high) to RawActionItem priority (1-3)
    const priorityMap: Record<number, 1 | 2 | 3> = {
      0: 3, // none → low priority
      1: 3, // low → priority 3
      3: 2, // medium → priority 2
      5: 1, // high → priority 1
    };

    const statusMap: Record<number, "todo" | "doing" | "done"> = {
      0: "todo",
      1: "done",
      2: "done",
    };

    return {
      externalId: task.id,
      source: "ticktick",
      title: task.title,
      description: task.content,
      status: statusMap[task.status] || "todo",
      priority: priorityMap[task.priority] || 2,
      dueAt: task.dueDate,
      tags: task.tags || [],
      projectName: task.projectName,
      url: task.url,
      createdAt: task.createdTime,
      updatedAt: task.modifiedTime,
    };
  }
}

// Export singleton
export const ticktickConnector = new TickTickConnector();
