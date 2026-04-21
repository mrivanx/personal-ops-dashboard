// Apple Calendar Connector
// Maps Apple Calendar events to TimelineEvents
// Note: Real implementation requires macOS EventKit bridge

import { BaseConnector } from "../base-connector";
import { RawTimelineEvent, FetchOptions } from "../types";

interface AppleCalendarEvent {
  id: string;
  title: string;
  startDate: string;
  endDate?: string;
  allDay?: boolean;
  calendarName?: string;
  location?: string;
  notes?: string;
  url?: string;
  // EventKit specific
  eventIdentifier?: string;
  availability?: "busy" | "free" | "tentative" | "unavailable";
  hasAlarms?: boolean;
}

// Mock Apple Calendar events
const mockAppleEvents: AppleCalendarEvent[] = [
  {
    id: "apple-cal-001",
    title: "Morning Standup",
    startDate: new Date(Date.now() + 1 * 24 * 60 * 60 * 1000 + 9 * 60 * 60 * 1000).toISOString(),
    endDate: new Date(Date.now() + 1 * 24 * 60 * 60 * 1000 + 9.5 * 60 * 60 * 1000).toISOString(),
    calendarName: "Work",
    location: "Zoom",
  },
  {
    id: "apple-cal-002",
    title: "Costa Rica Visa Appointment",
    startDate: new Date(Date.now() + 3 * 24 * 60 * 60 * 1000 + 10 * 60 * 60 * 1000).toISOString(),
    endDate: new Date(Date.now() + 3 * 24 * 60 * 60 * 1000 + 11 * 60 * 60 * 1000).toISOString(),
    calendarName: "Personal",
    location: "Embassy",
    allDay: false,
  },
  {
    id: "apple-cal-003",
    title: "Flight to San José",
    startDate: new Date(Date.now() + 15 * 24 * 60 * 60 * 1000).toISOString(),
    endDate: new Date(Date.now() + 16 * 24 * 60 * 60 * 1000).toISOString(),
    calendarName: "Travel",
    allDay: true,
  },
];

// Bridge configuration
interface AppleBridgeConfig {
  // For future macOS agent
  agentEndpoint?: string;
  agentPort?: number;
  useLocalAgent: boolean;
}

export class AppleCalendarConnector extends BaseConnector {
  id = "apple-calendar" as const;
  private bridgeConfig: AppleBridgeConfig;

  constructor() {
    super({
      id: "apple-calendar",
      name: "Apple Calendar",
      description: "Sync events from Apple Calendar (requires macOS bridge)",
      entityTypesSupported: ["timeline-event"],
      authMode: "none",
      syncMode: "manual",
      pollInterval: 10 * 60 * 1000,
      mockEnabled: false,
    });

    this.bridgeConfig = {
      useLocalAgent: !!process.env.APPLE_CALENDAR_AGENT_ENDPOINT,
      agentEndpoint: process.env.APPLE_CALENDAR_AGENT_ENDPOINT,
      agentPort: process.env.APPLE_CALENDAR_AGENT_PORT
        ? parseInt(process.env.APPLE_CALENDAR_AGENT_ENDPOINT || "")
        : undefined,
    };
  }

  protected async validateCredentials(): Promise<boolean> {
    // Apple Calendar uses local permissions, not OAuth
    // Return true if running on macOS or bridge is configured
    return true;
  }

  getMode(): "mock" | "bridge-ready" | "local-agent" {
    if (this.mockMode) return "mock";
    if (this.bridgeConfig.useLocalAgent) return "local-agent";
    return "bridge-ready";
  }

  async fetchTimelineEvents(options?: FetchOptions): Promise<RawTimelineEvent[]> {
    const mode = this.getMode();

    switch (mode) {
      case "local-agent":
        return this.fetchViaAgent(options);
      case "mock":
        return this.fetchMockEvents(options);
      default:
        // bridge-ready: return empty with instructions
        console.log("[AppleCalendar] Bridge ready but not connected. Run local agent to sync.");
        return [];
    }
  }

  private async fetchViaAgent(options?: FetchOptions): Promise<RawTimelineEvent[]> {
    if (!this.bridgeConfig.agentEndpoint) {
      throw new Error("Apple Calendar agent endpoint not configured");
    }

    try {
      const response = await fetch(`${this.bridgeConfig.agentEndpoint}/events`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          since: options?.since,
          limit: options?.limit,
        }),
      });

      if (!response.ok) {
        throw new Error(`Apple Calendar agent error: ${response.status}`);
      }

      const events: AppleCalendarEvent[] = await response.json();
      return events.map((e) => this.normalizeEvent(e));
    } catch (error) {
      console.error("Apple Calendar agent fetch error:", error);
      throw error;
    }
  }

  private async fetchMockEvents(options?: FetchOptions): Promise<RawTimelineEvent[]> {
    await new Promise((resolve) => setTimeout(resolve, 500));
    let events = [...mockAppleEvents];

    if (options?.since) {
      const since = new Date(options.since);
      events = events.filter((e) => new Date(e.startDate) >= since);
    }

    return events.map((e) => this.normalizeEvent(e));
  }

  private normalizeEvent(event: AppleCalendarEvent): RawTimelineEvent {
    const type = this.inferEventType(event);
    const critical = this.isCritical(event);

    return {
      externalId: event.id,
      source: "apple-calendar",
      title: event.title,
      description: event.notes,
      type,
      startAt: event.startDate,
      endAt: event.endDate,
      location: event.location,
      critical,
      url: event.url,
    };
  }

  private inferEventType(event: AppleCalendarEvent): RawTimelineEvent["type"] {
    const title = event.title.toLowerCase();
    const cal = (event.calendarName || "").toLowerCase();

    if (cal.includes("travel") || title.includes("flight") || title.includes("trip")) {
      return "trip";
    }
    if (title.includes("deadline") || title.includes("due")) {
      return "deadline";
    }
    if (title.includes("meeting") || title.includes("sync") || title.includes("standup")) {
      return "meeting";
    }
    if (cal.includes("birthday") || title.includes("birthday")) {
      return "reminder";
    }

    return "meeting";
  }

  private isCritical(event: AppleCalendarEvent): boolean {
    return event.hasAlarms || event.title.toLowerCase().includes("urgent");
  }

  // Instructions for setting up local bridge
  getBridgeInstructions(): string {
    return `
Apple Calendar Bridge Setup:

1. Install the macOS agent:
   git clone https://github.com/your-org/apple-calendar-agent.git
   cd apple-calendar-agent && npm install

2. Run the agent:
   npm start -- --port 3456

3. Configure environment:
   APPLE_CALENDAR_AGENT_ENDPOINT=http://localhost:3456

4. Grant Calendar access when prompted by macOS

The agent uses EventKit API to read calendar events locally.
    `.trim();
  }
}

export const appleCalendarConnector = new AppleCalendarConnector();
