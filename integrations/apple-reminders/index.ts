// Apple Reminders Connector
// Maps Apple Reminders to ActionItems
// Note: Real implementation requires macOS EventKit bridge

import { BaseConnector } from "../base-connector";
import { RawActionItem, FetchOptions } from "../types";

interface AppleReminder {
  id: string;
  title: string;
  notes?: string;
  completed: boolean;
  dueDate?: string;
  completionDate?: string;
  creationDate?: string;
  priority?: 0 | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9; // 1-9, 0 = none
  listName?: string;
  // EventKit specific
  alarm?: {
    absoluteDate?: string;
    relativeOffset?: number;
  };
  recurrence?: string;
}

// Mock Apple Reminders
const mockAppleReminders: AppleReminder[] = [
  {
    id: "apple-rem-001",
    title: "Call dentist to schedule cleaning",
    notes: "Dr. Smith's office: (555) 123-4567",
    completed: false,
    dueDate: new Date(Date.now() + 2 * 24 * 60 * 60 * 1000 + 10 * 60 * 60 * 1000).toISOString(),
    priority: 5,
    listName: "Personal",
  },
  {
    id: "apple-rem-002",
    title: "Review TerraTact financial projections",
    completed: false,
    dueDate: new Date(Date.now() + 1 * 24 * 60 * 60 * 1000).toISOString(),
    priority: 3,
    listName: "Business",
  },
  {
    id: "apple-rem-003",
    title: "Prepare IB exam materials",
    notes: "Physics and Biology review sheets",
    completed: false,
    dueDate: new Date(Date.now() + 5 * 24 * 60 * 60 * 1000).toISOString(),
    priority: 7,
    listName: "Teaching",
  },
];

interface AppleBridgeConfig {
  agentEndpoint?: string;
  useLocalAgent: boolean;
}

export class AppleRemindersConnector extends BaseConnector {
  id = "apple-reminders" as const;
  private bridgeConfig: AppleBridgeConfig;

  constructor() {
    super({
      id: "apple-reminders",
      name: "Apple Reminders",
      description: "Sync reminders from Apple Reminders app (requires macOS bridge)",
      entityTypesSupported: ["action-item"],
      authMode: "none",
      syncMode: "manual",
      pollInterval: 5 * 60 * 1000,
      mockEnabled: false,
    });

    this.bridgeConfig = {
      useLocalAgent: !!process.env.APPLE_REMINDERS_AGENT_ENDPOINT,
      agentEndpoint: process.env.APPLE_REMINDERS_AGENT_ENDPOINT,
    };
  }

  protected async validateCredentials(): Promise<boolean> {
    return true;
  }

  getMode(): "mock" | "bridge-ready" | "local-agent" {
    if (this.mockMode) return "mock";
    if (this.bridgeConfig.useLocalAgent) return "local-agent";
    return "bridge-ready";
  }

  async fetchActionItems(options?: FetchOptions): Promise<RawActionItem[]> {
    const mode = this.getMode();

    switch (mode) {
      case "local-agent":
        return this.fetchViaAgent(options);
      case "mock":
        return this.fetchMockReminders(options);
      default:
        console.log("[AppleReminders] Bridge ready but not connected. Run local agent to sync.");
        return [];
    }
  }

  private async fetchViaAgent(options?: FetchOptions): Promise<RawActionItem[]> {
    if (!this.bridgeConfig.agentEndpoint) {
      throw new Error("Apple Reminders agent endpoint not configured");
    }

    try {
      const response = await fetch(`${this.bridgeConfig.agentEndpoint}/reminders`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          since: options?.since,
          completed: false, // Only fetch incomplete
          limit: options?.limit,
        }),
      });

      if (!response.ok) {
        throw new Error(`Apple Reminders agent error: ${response.status}`);
      }

      const reminders: AppleReminder[] = await response.json();
      return reminders.map((r) => this.normalizeReminder(r));
    } catch (error) {
      console.error("Apple Reminders agent fetch error:", error);
      throw error;
    }
  }

  private async fetchMockReminders(options?: FetchOptions): Promise<RawActionItem[]> {
    await new Promise((resolve) => setTimeout(resolve, 400));
    let reminders = mockAppleReminders.filter((r) => !r.completed);

    if (options?.since) {
      const since = new Date(options.since);
      reminders = reminders.filter((r) => !r.dueDate || new Date(r.dueDate) >= since);
    }

    if (options?.limit) {
      reminders = reminders.slice(0, options.limit);
    }

    return reminders.map((r) => this.normalizeReminder(r));
  }

  private normalizeReminder(reminder: AppleReminder): RawActionItem {
    // Map Apple priority (1-9, 0=none) to our priority (1-3)
    const priority: 1 | 2 | 3 = reminder.priority && reminder.priority >= 7
      ? 1
      : reminder.priority && reminder.priority >= 4
      ? 2
      : 3;

    return {
      externalId: reminder.id,
      source: "apple-reminders",
      title: reminder.title,
      description: reminder.notes,
      priority,
      dueAt: reminder.dueDate,
      projectName: reminder.listName,
      status: reminder.completed ? "done" : "todo",
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
  }

  getBridgeInstructions(): string {
    return `
Apple Reminders Bridge Setup:

1. The same agent handles both Calendar and Reminders:
   APPLE_CALENDAR_AGENT_ENDPOINT=http://localhost:3456

2. Grant Reminders access when prompted:
   - System Preferences > Security & Privacy > Privacy > Reminders
   - Check your terminal/app

3. Note: Requires macOS 10.15+ for full EventKit support
    `.trim();
  }
}

export const appleRemindersConnector = new AppleRemindersConnector();
