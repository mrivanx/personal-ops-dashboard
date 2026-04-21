// Feishu Calendar Connector
// Maps Feishu Calendar events to TimelineEvents
// Real API: https://open.feishu.cn/document/server-docs/calendar-v4/calendar-event/list

import { BaseConnector } from "../base-connector";
import {
  ConnectorConfig,
  RawTimelineEvent,
  FetchOptions,
} from "../types";

// Real API configuration
const FEISHU_API_BASE = "https://open.feishu.cn/open-apis";

// Feishu Calendar API types
interface FeishuEvent {
  event_id: string;
  summary: string;
  description?: string;
  start_time: {
    timestamp: string;
    timezone?: string;
  };
  end_time?: {
    timestamp: string;
    timezone?: string;
  };
  location?: {
    name?: string;
    address?: string;
  };
  attendee_ids?: string[];
  color?: number; // 0-11
  event_type?: string; // default, meeting, etc.
  r_rule?: string; // recurrence rule
  create_time: string;
  update_time: string;
}

// Mock Feishu Calendar events
const mockFeishuEvents: FeishuEvent[] = [
  {
    event_id: "feishu-cal-001",
    summary: "YAU Application Review",
    description: "Review lecturer application materials",
    start_time: {
      timestamp: new Date(Date.now() + 3 * 24 * 60 * 60 * 1000 + 10 * 60 * 60 * 1000).toISOString(),
      timezone: "Asia/Shanghai",
    },
    end_time: {
      timestamp: new Date(Date.now() + 3 * 24 * 60 * 60 * 1000 + 11 * 60 * 60 * 1000).toISOString(),
      timezone: "Asia/Shanghai",
    },
    location: { name: "Online" },
    color: 1, // Blue
    create_time: new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString(),
    update_time: new Date().toISOString(),
  },
  {
    event_id: "feishu-cal-002",
    summary: "Teaching Portfolio Submission",
    description: "Deadline for YAU application",
    start_time: {
      timestamp: new Date(Date.now() + 2 * 24 * 60 * 60 * 1000).toISOString(),
    },
    color: 11, // Red
    create_time: new Date(Date.now() - 14 * 24 * 60 * 60 * 1000).toISOString(),
    update_time: new Date().toISOString(),
  },
  {
    event_id: "feishu-cal-003",
    summary: "Coffee Chat: Potential Advisor",
    description: "Discuss potential advisory role",
    start_time: {
      timestamp: new Date(Date.now() + 1 * 24 * 60 * 60 * 1000 + 15 * 60 * 60 * 1000).toISOString(),
      timezone: "Asia/Shanghai",
    },
    end_time: {
      timestamp: new Date(Date.now() + 1 * 24 * 60 * 60 * 1000 + 16 * 60 * 60 * 1000).toISOString(),
      timezone: "Asia/Shanghai",
    },
    location: { name: "星巴克 (Starbucks)", address: "中关村" },
    color: 2,
    create_time: new Date(Date.now() - 2 * 24 * 60 * 60 * 1000).toISOString(),
    update_time: new Date().toISOString(),
  },
];

// Color mapping (similar to Google Calendar)
const colorToType: Record<number, RawTimelineEvent["type"]> = {
  1: "meeting",   // Blue
  2: "meeting",   // Green
  5: "meeting",   // Yellow
  6: "deadline",  // Orange
  11: "deadline", // Red
};

export class FeishuCalendarConnector extends BaseConnector {
  id = "feishu-calendar" as const;

  constructor() {
    super({
      id: "feishu-calendar",
      name: "Feishu Calendar",
      description: "Sync events from Feishu Calendar",
      entityTypesSupported: ["timeline-event"],
      authMode: "oauth2",
      syncMode: "hybrid",
      pollInterval: 10 * 60 * 1000,
      mockEnabled: false,
    });
  }

  protected async validateCredentials(): Promise<boolean> {
    if (this.mockMode) return true;
    return !!this.credentials.accessToken;
  }

  async fetchTimelineEvents(options?: FetchOptions): Promise<RawTimelineEvent[]> {
    if (this.shouldUseMock()) {
      return this.fetchMockEvents(options);
    }

    // Real API implementation
    return this.fetchRealEvents(options);
  }

  private async fetchRealEvents(options?: FetchOptions): Promise<RawTimelineEvent[]> {
    const accessToken = this.credentials.accessToken;
    if (!accessToken) {
      throw new Error("Feishu Calendar access token not configured");
    }

    try {
      // Get user's primary calendar first
      const calendarId = await this.getPrimaryCalendarId();
      if (!calendarId) {
        throw new Error("No primary calendar found");
      }

      // Calculate time range
      const now = new Date();
      const timeMin = options?.since || new Date(now.getTime() - 14 * 24 * 60 * 60 * 1000).toISOString();
      const timeMax = new Date(now.getTime() + 30 * 24 * 60 * 60 * 1000).toISOString();

      // Fetch events from Feishu Calendar API
      const params = new URLSearchParams({
        page_size: String(options?.limit || 250),
        start_time: new Date(timeMin).getTime().toString(),
        end_time: new Date(timeMax).getTime().toString(),
      });

      const response = await fetch(
        `${FEISHU_API_BASE}/calendar/v4/calendars/${calendarId}/events?${params}`,
        {
          headers: {
            Authorization: `Bearer ${accessToken}`,
            Accept: "application/json",
          },
        }
      );

      if (!response.ok) {
        throw new Error(`Feishu Calendar API error: ${response.status} ${response.statusText}`);
      }

      const data = await response.json();
      const events: FeishuEvent[] = (data.data?.items || []).map((item: any) => ({
        event_id: item.event_id,
        summary: item.summary,
        description: item.description,
        start_time: {
          timestamp: item.start_time?.timestamp || item.start_time?.date || new Date().toISOString(),
          timezone: item.start_time?.timezone,
        },
        end_time: item.end_time
          ? {
              timestamp: item.end_time.timestamp || item.end_time.date,
              timezone: item.end_time.timezone,
            }
          : undefined,
        location: item.location,
        attendee_ids: item.attendee_ids,
        color: item.color,
        event_type: item.event_type,
        r_rule: item.r_rule,
        create_time: item.create_time,
        update_time: item.update_time,
      }));

      return events.map((event) => this.normalizeEvent(event));
    } catch (error) {
      console.error("Feishu Calendar fetch error:", error);
      throw error;
    }
  }

  private async getPrimaryCalendarId(): Promise<string | null> {
    const accessToken = this.credentials.accessToken;
    if (!accessToken) return null;

    try {
      // Fetch user's calendar list
      const response = await fetch(
        `${FEISHU_API_BASE}/calendar/v4/calendars?page_size=10`,
        {
          headers: {
            Authorization: `Bearer ${accessToken}`,
            Accept: "application/json",
          },
        }
      );

      if (!response.ok) {
        console.warn(`Failed to fetch Feishu calendars: ${response.status}`);
        return null;
      }

      const data = await response.json();
      const calendars = data.data?.calendar_list || [];

      // Return primary calendar (usually the first one or marked as primary)
      const primary = calendars.find((c: any) => c.is_primary) || calendars[0];
      return primary?.calendar_id || null;
    } catch (error) {
      console.warn("Failed to get primary calendar:", error);
      return null;
    }
  }

  private async fetchMockEvents(options?: FetchOptions): Promise<RawTimelineEvent[]> {
    await new Promise((resolve) => setTimeout(resolve, 400));

    let events = [...mockFeishuEvents];

    if (options?.since) {
      const since = new Date(options.since);
      events = events.filter((e) => new Date(e.start_time.timestamp) >= since);
    }

    if (options?.limit) {
      events = events.slice(0, options.limit);
    }

    return events.map((event) => this.normalizeEvent(event));
  }

  private normalizeEvent(event: FeishuEvent): RawTimelineEvent {
    const type = this.inferEventType(event);
    const critical = this.isCriticalEvent(event);

    return {
      externalId: event.event_id,
      source: "feishu-calendar",
      title: event.summary,
      description: event.description,
      type,
      startAt: event.start_time.timestamp,
      endAt: event.end_time?.timestamp,
      location: event.location?.name || event.location?.address,
      critical,
    };
  }

  private inferEventType(event: FeishuEvent): RawTimelineEvent["type"] {
    if (event.color !== undefined && colorToType[event.color]) {
      return colorToType[event.color];
    }

    const title = event.summary.toLowerCase();
    if (title.includes("deadline") || title.includes("截止")) return "deadline";
    if (title.includes("提交")) return "submission";
    if (title.includes("付款") || title.includes("payment")) return "payment";
    if (title.includes("出差") || title.includes("trip")) return "trip";

    return "meeting";
  }

  private isCriticalEvent(event: FeishuEvent): boolean {
    if (event.color === 11) return true; // Red

    const title = event.summary.toLowerCase();
    const criticalKeywords = ["urgent", "紧急", "重要", "deadline", "截止"];
    return criticalKeywords.some((kw) => title.includes(kw));
  }
}

export const feishuCalendarConnector = new FeishuCalendarConnector();
