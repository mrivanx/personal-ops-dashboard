// Google Calendar Connector
// Maps Google Calendar events to TimelineEvents
// Real API: https://developers.google.com/calendar/api/v3/reference

import { BaseConnector } from "../base-connector";
import {
  ConnectorConfig,
  RawTimelineEvent,
  FetchOptions,
} from "../types";

// Real API configuration
const GOOGLE_CALENDAR_API_BASE = "https://www.googleapis.com/calendar/v3";

// Google Calendar API types (simplified)
interface GoogleEvent {
  id: string;
  summary: string;
  description?: string;
  start: {
    dateTime?: string;
    date?: string;
  };
  end?: {
    dateTime?: string;
    date?: string;
  };
  location?: string;
  attendees?: Array<{ email: string; displayName?: string }>;
  colorId?: string;
  calendarId?: string;
  calendarName?: string;
  created?: string;
  updated?: string;
  status?: string;
  htmlLink?: string;
}

// Mock Google Calendar events
const mockGoogleEvents: GoogleEvent[] = [
  {
    id: "gc-001",
    summary: "Costa Rica COE Application Deadline",
    description: "Final deadline for submitting COE application with all documents",
    start: { dateTime: new Date(Date.now() + 2 * 24 * 60 * 60 * 1000).toISOString() },
    end: { dateTime: new Date(Date.now() + 2 * 24 * 60 * 60 * 1000 + 60 * 60 * 1000).toISOString() },
    colorId: "11", // Red
    calendarName: "Personal",
    created: new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString(),
    updated: new Date().toISOString(),
    htmlLink: "https://calendar.google.com/event?id=gc-001",
  },
  {
    id: "gc-002",
    summary: "Investor Call: Chen",
    description: "Follow-up on seed round term sheet",
    start: { dateTime: new Date(Date.now() + 5 * 24 * 60 * 60 * 1000 + 9 * 60 * 60 * 1000).toISOString() },
    end: { dateTime: new Date(Date.now() + 5 * 24 * 60 * 60 * 1000 + 10 * 60 * 60 * 1000).toISOString() },
    location: "Zoom",
    attendees: [{ email: "chen@investor.com", displayName: "Chen Investor" }],
    colorId: "7", // Blue
    calendarName: "Business",
    created: new Date(Date.now() - 3 * 24 * 60 * 60 * 1000).toISOString(),
    updated: new Date().toISOString(),
  },
  {
    id: "gc-003",
    summary: "Mid-term Review Session",
    description: "Review student projects and provide feedback",
    start: { dateTime: new Date(Date.now() + 4 * 24 * 60 * 60 * 1000 + 14 * 60 * 60 * 1000).toISOString() },
    end: { dateTime: new Date(Date.now() + 4 * 24 * 60 * 60 * 1000 + 16 * 60 * 60 * 1000).toISOString() },
    location: "Classroom B",
    colorId: "5", // Yellow
    calendarName: "Teaching",
    created: new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString(),
    updated: new Date().toISOString(),
  },
  {
    id: "gc-004",
    summary: "Tax Extension Filing",
    description: "Submit Form 4868",
    start: { date: new Date(Date.now() + 1 * 24 * 60 * 60 * 1000).toISOString().split("T")[0] },
    colorId: "11", // Red
    calendarName: "Personal",
    created: new Date(Date.now() - 14 * 24 * 60 * 60 * 1000).toISOString(),
    updated: new Date().toISOString(),
  },
  {
    id: "gc-005",
    summary: "Team Sync: TerraTact",
    description: "Weekly team sync",
    start: { dateTime: new Date(Date.now() + 2 * 24 * 60 * 60 * 1000 + 10 * 60 * 60 * 1000).toISOString() },
    end: { dateTime: new Date(Date.now() + 2 * 24 * 60 * 60 * 1000 + 11 * 60 * 60 * 1000).toISOString() },
    location: "Google Meet",
    colorId: "2", // Green
    calendarName: "Business",
    created: new Date(Date.now() - 1 * 24 * 60 * 60 * 1000).toISOString(),
    updated: new Date().toISOString(),
  },
];

// Color to event type mapping
const colorToType: Record<string, RawTimelineEvent["type"]> = {
  "1": "meeting",    // Lavender
  "2": "meeting",    // Sage
  "3": "meeting",    // Grape
  "4": "meeting",    // Flamingo
  "5": "meeting",    // Banana
  "6": "deadline",   // Tangerine
  "7": "meeting",    // Peacock
  "8": "meeting",    // Graphite
  "9": "meeting",    // Blueberry
  "10": "meeting",   // Basil
  "11": "deadline",  // Tomato (red = urgent/deadline)
};

export class GoogleCalendarConnector extends BaseConnector {
  id = "google-calendar" as const;

  constructor() {
    super({
      id: "google-calendar",
      name: "Google Calendar",
      description: "Sync events from Google Calendar",
      entityTypesSupported: ["timeline-event"],
      authMode: "oauth2",
      syncMode: "hybrid",
      pollInterval: 10 * 60 * 1000,
      mockEnabled: false,
    });
  }

  // ============================================================================
  // Authentication
  // ============================================================================

  protected async validateCredentials(): Promise<boolean> {
    if (this.mockMode) return true;
    // Real validation would call Google OAuth token info endpoint
    return !!this.credentials.accessToken;
  }

  async refreshAuth(): Promise<boolean> {
    const refreshToken = this.credentials.refreshToken;
    if (!refreshToken) {
      return false;
    }

    try {
      // Real implementation would refresh Google OAuth token
      // POST https://oauth2.googleapis.com/token
      const clientId = process.env.GOOGLE_CLIENT_ID;
      const clientSecret = process.env.GOOGLE_CLIENT_SECRET;

      if (!clientId || !clientSecret) {
        console.warn("Google OAuth credentials not configured for token refresh");
        return false;
      }

      const response = await fetch("https://oauth2.googleapis.com/token", {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded" },
        body: new URLSearchParams({
          client_id: clientId,
          client_secret: clientSecret,
          refresh_token: refreshToken,
          grant_type: "refresh_token",
        }),
      });

      if (!response.ok) {
        console.error("Token refresh failed:", response.status, response.statusText);
        return false;
      }

      const data = await response.json();
      if (data.access_token) {
        this.credentials.accessToken = data.access_token;
        if (data.expires_in) {
          const expiresAt = new Date(Date.now() + data.expires_in * 1000).toISOString();
          this.credentials.expiresAt = expiresAt;
        }
        return true;
      }

      return false;
    } catch (error) {
      console.error("Token refresh error:", error);
      return false;
    }
  }

  // ============================================================================
  // Fetch Methods
  // ============================================================================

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
      throw new Error("Google Calendar access token not configured");
    }

    try {
      // Calculate time range: past 14 days to future 30 days
      const now = new Date();
      const timeMin = options?.since || new Date(now.getTime() - 14 * 24 * 60 * 60 * 1000).toISOString();
      const timeMax = new Date(now.getTime() + 30 * 24 * 60 * 60 * 1000).toISOString();

      const params = new URLSearchParams({
        timeMin,
        timeMax,
        singleEvents: "true", // Expand recurring events
        orderBy: "startTime",
        maxResults: String(options?.limit || 250),
      });

      const response = await fetch(
        `${GOOGLE_CALENDAR_API_BASE}/calendars/primary/events?${params}`,
        {
          headers: {
            Authorization: `Bearer ${accessToken}`,
            Accept: "application/json",
          },
        }
      );

      if (!response.ok) {
        if (response.status === 401) {
          // Token expired - try refresh
          const refreshed = await this.refreshAuth();
          if (refreshed) {
            // Retry with new token
            return this.fetchRealEvents(options);
          }
        }
        throw new Error(`Google Calendar API error: ${response.status} ${response.statusText}`);
      }

      const data = await response.json();
      const events: GoogleEvent[] = data.items || [];

      return events.map((event) => this.normalizeEvent(event));
    } catch (error) {
      console.error("Google Calendar fetch error:", error);
      throw error;
    }
  }

  private async fetchMockEvents(options?: FetchOptions): Promise<RawTimelineEvent[]> {
    await new Promise((resolve) => setTimeout(resolve, 600));

    let events = [...mockGoogleEvents];

    // Filter by date
    if (options?.since) {
      const since = new Date(options.since);
      events = events.filter((e) => {
        const start = e.start.dateTime || e.start.date;
        return start && new Date(start) >= since;
      });
    }

    if (options?.limit) {
      events = events.slice(0, options.limit);
    }

    return events.map((event) => this.normalizeEvent(event));
  }

  // ============================================================================
  // Normalization
  // ============================================================================

  private normalizeEvent(event: GoogleEvent): RawTimelineEvent {
    const startAt = event.start.dateTime || event.start.date || new Date().toISOString();
    const endAt = event.end?.dateTime || event.end?.date;

    // Infer event type from color and title keywords
    const type = this.inferEventType(event);

    // Critical if red color or title contains urgent keywords
    const critical = this.isCriticalEvent(event);

    return {
      externalId: event.id,
      source: "google-calendar",
      title: event.summary,
      description: event.description,
      type,
      startAt,
      endAt,
      location: event.location,
      attendees: event.attendees?.map((a) => a.displayName || a.email),
      critical,
      url: event.htmlLink,
    };
  }

  private inferEventType(event: GoogleEvent): RawTimelineEvent["type"] {
    // Check color first
    if (event.colorId && colorToType[event.colorId]) {
      return colorToType[event.colorId];
    }

    // Check title keywords
    const title = event.summary.toLowerCase();
    if (title.includes("deadline") || title.includes("due")) return "deadline";
    if (title.includes("payment") || title.includes("pay")) return "payment";
    if (title.includes("trip") || title.includes("travel") || title.includes("flight")) return "trip";
    if (title.includes("submit") || title.includes("submission")) return "submission";
    if (title.includes("reminder")) return "reminder";

    return "meeting";
  }

  private isCriticalEvent(event: GoogleEvent): boolean {
    // Red color indicates critical
    if (event.colorId === "11") return true;

    // Check title keywords
    const title = event.summary.toLowerCase();
    const criticalKeywords = ["urgent", "critical", "deadline", "important", "asap"];
    return criticalKeywords.some((kw) => title.includes(kw));
  }
}

// Export singleton
export const googleCalendarConnector = new GoogleCalendarConnector();
