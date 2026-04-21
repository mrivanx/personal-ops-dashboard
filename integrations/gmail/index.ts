// Gmail Connector
// Maps Gmail messages to Blocker / TimelineEvent / BriefingEntry candidates
// API: https://developers.google.com/gmail/api/reference/rest

import { BaseConnector } from "../base-connector";
import { RawBlocker, RawTimelineEvent, RawBriefingEntry, FetchOptions } from "../types";

const GMAIL_API_BASE = "https://gmail.googleapis.com/gmail/v1";

interface GmailMessage {
  id: string;
  threadId: string;
  labelIds?: string[];
  snippet?: string;
  payload?: {
    headers: Array<{ name: string; value: string }>;
    parts?: Array<{ mimeType: string; body: { data?: string } }>;
    body?: { data?: string };
  };
  sizeEstimate?: number;
  historyId?: string;
  internalDate?: string; // Unix timestamp in ms
}

interface GmailThread {
  id: string;
  historyId?: string;
  messages?: GmailMessage[];
}

// Mock data
const mockGmailMessages: GmailMessage[] = [
  {
    id: "gmail-001",
    threadId: "thread-001",
    labelIds: ["INBOX", "IMPORTANT"],
    snippet: "Action required: Your bank statements are ready for download...",
    payload: {
      headers: [
        { name: "Subject", value: "Bank Statements Ready - Costa Rica COE" },
        { name: "From", value: "bank@example.com" },
        { name: "Date", value: new Date().toISOString() },
      ],
    },
    internalDate: String(Date.now() - 2 * 60 * 60 * 1000),
  },
  {
    id: "gmail-002",
    threadId: "thread-002",
    labelIds: ["INBOX"],
    snippet: "Chen has requested a follow-up meeting next week...",
    payload: {
      headers: [
        { name: "Subject", value: "RE: Seed Round Discussion - TerraTact" },
        { name: "From", value: "chen@investor.com" },
        { name: "Date", value: new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString() },
      ],
    },
    internalDate: String(Date.now() - 24 * 60 * 60 * 1000),
  },
  {
    id: "gmail-003",
    threadId: "thread-003",
    labelIds: ["INBOX", "UNREAD"],
    snippet: "Reminder: Tax filing deadline is approaching...",
    payload: {
      headers: [
        { name: "Subject", value: "URGENT: Tax Extension Deadline Tomorrow" },
        { name: "From", value: "tax@example.com" },
        { name: "Date", value: new Date().toISOString() },
      ],
    },
    internalDate: String(Date.now() - 4 * 60 * 60 * 1000),
  },
];

export interface GmailIngestResult {
  messages: GmailMessage[];
  blockers: RawBlocker[];
  events: RawTimelineEvent[];
  briefingEntries: RawBriefingEntry[];
  summary: {
    total: number;
    unread: number;
    important: number;
    actionRequired: number;
  };
}

export class GmailConnector extends BaseConnector {
  id = "gmail" as const;

  constructor() {
    super({
      id: "gmail",
      name: "Gmail",
      description: "Process emails for blockers, events, and briefings",
      entityTypesSupported: ["blocker", "timeline-event", "briefing"],
      authMode: "oauth2",
      syncMode: "polling",
      pollInterval: 10 * 60 * 1000,
      mockEnabled: false,
    });
  }

  protected async validateCredentials(): Promise<boolean> {
    if (this.mockMode) return true;
    return !!this.credentials.accessToken || !!process.env.GOOGLE_GMAIL_ACCESS_TOKEN;
  }

  async ingest(options?: FetchOptions): Promise<GmailIngestResult> {
    const messages = await this.fetchMessages(options);
    const analyzed = this.analyzeMessages(messages);

    return {
      messages,
      blockers: analyzed.blockers,
      events: analyzed.events,
      briefingEntries: analyzed.briefings,
      summary: analyzed.summary,
    };
  }

  async fetchBlockers(options?: FetchOptions): Promise<RawBlocker[]> {
    const result = await this.ingest(options);
    return result.blockers;
  }

  async fetchTimelineEvents(options?: FetchOptions): Promise<RawTimelineEvent[]> {
    const result = await this.ingest(options);
    return result.events;
  }

  private async fetchMessages(options?: FetchOptions): Promise<GmailMessage[]> {
    const accessToken = this.credentials.accessToken || process.env.GOOGLE_GMAIL_ACCESS_TOKEN;

    if (!accessToken || this.shouldUseMock()) {
      return this.fetchMockMessages(options);
    }

    try {
      // Search for actionable emails
      // Query: unread OR important OR has deadline/urgent keywords
      const query = options?.since
        ? `after:${Math.floor(new Date(options.since).getTime() / 1000)}`
        : "is:unread OR is:important OR subject:(deadline OR urgent OR action required)";

      const params = new URLSearchParams({
        q: query,
        maxResults: String(options?.limit || 50),
      });

      const response = await fetch(`${GMAIL_API_BASE}/me/messages?${params}`, {
        headers: { Authorization: `Bearer ${accessToken}` },
      });

      if (!response.ok) {
        throw new Error(`Gmail API error: ${response.status}`);
      }

      const data = await response.json();
      const messageIds = (data.messages || []).map((m: any) => m.id);

      // Fetch full message details
      const messages: GmailMessage[] = [];
      for (const id of messageIds.slice(0, 25)) {
        const msgResponse = await fetch(`${GMAIL_API_BASE}/me/messages/${id}`, {
          headers: { Authorization: `Bearer ${accessToken}` },
        });
        if (msgResponse.ok) {
          messages.push(await msgResponse.json());
        }
      }

      return messages;
    } catch (error) {
      console.error("Gmail fetch error:", error);
      throw error;
    }
  }

  private async fetchMockMessages(options?: FetchOptions): Promise<GmailMessage[]> {
    await new Promise((resolve) => setTimeout(resolve, 700));
    let messages = [...mockGmailMessages];

    if (options?.since) {
      const since = new Date(options.since).getTime();
      messages = messages.filter((m) => {
        const date = m.internalDate ? parseInt(m.internalDate) : Date.now();
        return date >= since;
      });
    }

    if (options?.limit) {
      messages = messages.slice(0, options.limit);
    }

    return messages;
  }

  private analyzeMessages(messages: GmailMessage[]): {
    blockers: RawBlocker[];
    events: RawTimelineEvent[];
    briefings: RawBriefingEntry[];
    summary: GmailIngestResult["summary"];
  } {
    const blockers: RawBlocker[] = [];
    const events: RawTimelineEvent[] = [];
    const briefings: RawBriefingEntry[] = [];

    let actionRequired = 0;

    for (const msg of messages) {
      const subject = msg.payload?.headers.find((h) => h.name === "Subject")?.value || "No Subject";
      const from = msg.payload?.headers.find((h) => h.name === "From")?.value || "Unknown";
      const date = msg.payload?.headers.find((h) => h.name === "Date")?.value;
      const snippet = msg.snippet || "";

      const analysis = this.analyzeEmail(subject, snippet, from);

      if (analysis.isBlocker) {
        blockers.push({
          externalId: msg.id,
          source: "gmail",
          title: `Email: ${subject}`,
          severity: analysis.severity,
          dueAt: analysis.dueDate,
          suggestedNextAction: analysis.suggestedAction,
          description: snippet,
          createdAt: new Date().toISOString(),
        });
        actionRequired++;
      }

      if (analysis.isEvent) {
        events.push({
          externalId: msg.id,
          source: "gmail",
          title: `Email: ${subject}`,
          type: analysis.eventType || "reminder",
          startAt: date || new Date().toISOString(),
          critical: analysis.severity === "high",
          description: snippet,
        });
      }

      briefings.push({
        externalId: `gmail-${msg.id}`,
        source: "gmail",
        type: "email",
        title: subject,
        content: snippet,
        receivedAt: date || new Date().toISOString(),
        priority: analysis.severity === "high" ? 1 : analysis.severity === "medium" ? 2 : 3,
        url: `https://mail.google.com/mail/u/0/#inbox/${msg.id}`,
      });
    }

    return {
      blockers,
      events,
      briefings,
      summary: {
        total: messages.length,
        unread: messages.filter((m) => m.labelIds?.includes("UNREAD")).length,
        important: messages.filter((m) => m.labelIds?.includes("IMPORTANT")).length,
        actionRequired,
      },
    };
  }

  private analyzeEmail(
    subject: string,
    snippet: string,
    from: string
  ): {
    isBlocker: boolean;
    isEvent: boolean;
    severity: "low" | "medium" | "high";
    eventType?: "meeting" | "deadline" | "payment" | "trip" | "submission" | "reminder";
    dueDate?: string;
    suggestedAction?: string;
  } {
    const lowerSubject = subject.toLowerCase();
    const lowerSnippet = snippet.toLowerCase();

    const urgentKeywords = ["urgent", "deadline", "tomorrow", "action required", "asap", "critical"];
    const isUrgent = urgentKeywords.some((kw) => lowerSubject.includes(kw) || lowerSnippet.includes(kw));

    const deadlineKeywords = ["deadline", "due", "expires", "expires on"];
    const isDeadline = deadlineKeywords.some((kw) => lowerSubject.includes(kw));

    const paymentKeywords = ["payment", "invoice", "bill due", "subscription"];
    const isPayment = paymentKeywords.some((kw) => lowerSubject.includes(kw));

    const meetingKeywords = ["meeting", "call", "sync", "interview", "appointment"];
    const isMeeting = meetingKeywords.some((kw) => lowerSubject.includes(kw));

    // Determine severity
    let severity: "low" | "medium" | "high" = "low";
    if (isUrgent) severity = "high";
    else if (from.includes("important") || lowerSubject.includes("important")) severity = "medium";

    // Determine event type
    let eventType: "meeting" | "deadline" | "payment" | "trip" | "submission" | "reminder" = "reminder";
    if (isPayment) eventType = "payment";
    else if (isDeadline) eventType = "deadline";
    else if (isMeeting) eventType = "meeting";
    else eventType = "reminder";

    // Suggest action
    let suggestedAction = "Review and respond";
    if (isPayment) suggestedAction = "Verify payment details and approve";
    if (isDeadline) suggestedAction = "Complete required action before deadline";
    if (isMeeting) suggestedAction = "Add to calendar and prepare agenda";

    return {
      isBlocker: isUrgent || isDeadline,
      isEvent: isMeeting || isDeadline || isPayment,
      severity,
      eventType,
      suggestedAction,
    };
  }
}

export const gmailConnector = new GmailConnector();
