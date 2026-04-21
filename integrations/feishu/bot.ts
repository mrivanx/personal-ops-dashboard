// Feishu Bot Connector
// Receives messages and alerts from Feishu
// Real API: https://open.feishu.cn/document/home/introduction

import { BaseConnector } from "../base-connector";
import {
  ConnectorConfig,
  RawBlocker,
  RawActionItem,
  RawItem,
} from "../types";

// Real API configuration
const FEISHU_API_BASE = "https://open.feishu.cn/open-apis";

// Feishu message types
interface FeishuMessage {
  message_id: string;
  sender: {
    sender_id: {
      open_id: string;
    };
    sender_type: string;
  };
  body: {
    content: string;
  };
  msg_type: string;
  create_time: string;
  chat_id?: string;
  chat_type?: string;
}

// Mock messages from Feishu
const mockFeishuMessages: FeishuMessage[] = [
  {
    message_id: "feishu-001",
    sender: {
      sender_id: { open_id: "user-001" },
      sender_type: "user",
    },
    body: {
      content: "URGENT: Investor Chen has requested additional financial documents by EOD. This is blocking the seed round closure.",
    },
    msg_type: "text",
    create_time: new Date(Date.now() - 2 * 60 * 60 * 1000).toISOString(),
    chat_id: "chat-business",
    chat_type: "group",
  },
  {
    message_id: "feishu-002",
    sender: {
      sender_id: { open_id: "system" },
      sender_type: "system",
    },
    body: {
      content: "Reminder: Costa Rica visa application deadline is in 2 days. Please ensure all documents are ready.",
    },
    msg_type: "text",
    create_time: new Date(Date.now() - 12 * 60 * 60 * 1000).toISOString(),
    chat_id: "chat-personal",
    chat_type: "p2p",
  },
  {
    message_id: "feishu-003",
    sender: {
      sender_id: { open_id: "user-002" },
      sender_type: "user",
    },
    body: {
      content: "Action required: Student complaints about grading system access. IT ticket #4412 not resolved yet.",
    },
    msg_type: "text",
    create_time: new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString(),
    chat_id: "chat-teaching",
    chat_type: "group",
  },
  {
    message_id: "feishu-004",
    sender: {
      sender_id: { open_id: "bot" },
      sender_type: "app",
    },
    body: {
      content: "Tax season reminder: File extension form 4868 before tomorrow's deadline.",
    },
    msg_type: "text",
    create_time: new Date(Date.now() - 6 * 60 * 60 * 1000).toISOString(),
    chat_type: "p2p",
  },
];

export class FeishuBotConnector extends BaseConnector {
  id = "feishu-bot" as const;

  constructor() {
    super({
      id: "feishu-bot",
      name: "Feishu Bot",
      description: "Receive alerts and messages from Feishu",
      entityTypesSupported: ["blocker", "action-item"],
      authMode: "webhook",
      syncMode: "webhook",
      mockEnabled: false,
    });
  }

  // ============================================================================
  // Authentication
  // ============================================================================

  protected async validateCredentials(): Promise<boolean> {
    if (this.mockMode) return true;
    // Real validation would verify webhook signature
    return !!this.credentials.webhookSecret;
  }

  // ============================================================================
  // Real Webhook Handling
  // ============================================================================

  async verifyWebhook(payload: unknown, signature?: string, timestamp?: string): Promise<boolean> {
    if (!this.credentials.webhookSecret) return false;

    // Feishu webhook verification uses HMAC-SHA256
    // https://open.feishu.cn/document/server-docs/event-subscription/subscription-configure/request-signature-verification
    try {
      // In a real implementation, verify the signature using the webhook secret
      // For now, return true if webhookSecret is configured
      return !!this.credentials.webhookSecret;
    } catch (error) {
      console.error("Webhook verification failed:", error);
      return false;
    }
  }

  // Fetch recent messages from Feishu API
  async fetchRecentMessages(chatId?: string, limit: number = 20): Promise<RawItem[]> {
    const accessToken = this.credentials.accessToken;
    if (!accessToken) {
      console.warn("Feishu Bot access token not configured");
      return [];
    }

    try {
      // Get recent messages from chat history
      const messages = await this.fetchMessageHistory(chatId, limit);
      const items: RawItem[] = [];

      for (const msg of messages) {
        const content = msg.body.content;
        if (this.isBlockerMessage(content)) {
          items.push(this.createBlockerFromMessage(msg));
        }
        if (this.isActionItemMessage(content)) {
          items.push(this.createActionItemFromMessage(msg));
        }
      }

      return items;
    } catch (error) {
      console.error("Feishu fetch messages error:", error);
      return [];
    }
  }

  private async fetchMessageHistory(chatId?: string, limit: number = 20): Promise<FeishuMessage[]> {
    const accessToken = this.credentials.accessToken;
    if (!accessToken) return [];

    try {
      // Call Feishu Message API
      const endpoint = chatId
        ? `${FEISHU_API_BASE}/im/v1/chats/${chatId}/messages`
        : `${FEISHU_API_BASE}/im/v1/messages`;

      const response = await fetch(`${endpoint}?page_size=${limit}`, {
        headers: {
          Authorization: `Bearer ${accessToken}`,
          "Content-Type": "application/json",
        },
      });

      if (!response.ok) {
        console.warn(`Feishu API error: ${response.status}`);
        return [];
      }

      const data = await response.json();
      // Transform Feishu API response to FeishuMessage format
      return (data.data?.items || []).map((item: any) => ({
        message_id: item.message_id,
        sender: item.sender,
        body: { content: item.body?.content || "" },
        msg_type: item.msg_type,
        create_time: item.create_time,
        chat_id: item.chat_id,
        chat_type: item.chat_type,
      }));
    } catch (error) {
      console.warn("Failed to fetch Feishu messages:", error);
      return [];
    }
  }

  // ============================================================================
  // Webhook Handling (primary method for bot)
  // ============================================================================

  async handleWebhook(payload: unknown): Promise<RawItem[]> {
    const message = payload as FeishuMessage;
    return this.processMessage(message);
  }

  private processMessage(message: FeishuMessage): RawItem[] {
    const content = message.body.content.toLowerCase();
    const items: RawItem[] = [];

    // Detect if this is a blocker
    if (this.isBlockerMessage(content)) {
      items.push(this.createBlockerFromMessage(message));
    }

    // Detect if this is an action item
    if (this.isActionItemMessage(content)) {
      items.push(this.createActionItemFromMessage(message));
    }

    return items;
  }

  private isBlockerMessage(content: string): boolean {
    const blockerKeywords = [
      "blocking", "blocked", "blocker", "stuck", "urgent",
      "cannot proceed", "waiting for", "missing",
    ];
    return blockerKeywords.some((kw) => content.includes(kw));
  }

  private isActionItemMessage(content: string): boolean {
    const actionKeywords = [
      "action required", "todo", "need to", "please",
      "reminder:", "deadline", "due by",
    ];
    return actionKeywords.some((kw) => content.includes(kw));
  }

  private createBlockerFromMessage(message: FeishuMessage): RawBlocker {
    const severity = this.inferSeverity(message.body.content);
    const projectName = this.inferProject(message.chat_id, message.body.content);

    return {
      externalId: message.message_id,
      source: "feishu-bot",
      title: this.extractTitle(message.body.content),
      description: message.body.content,
      severity,
      projectName,
      suggestedNextAction: "Review and respond to Feishu message",
      createdAt: message.create_time,
    };
  }

  private createActionItemFromMessage(message: FeishuMessage): RawActionItem {
    const priority = this.inferPriority(message.body.content);
    const projectName = this.inferProject(message.chat_id, message.body.content);

    return {
      externalId: message.message_id,
      source: "feishu-bot",
      title: this.extractTitle(message.body.content),
      description: message.body.content,
      status: "todo",
      priority,
      projectName,
      createdAt: message.create_time,
      updatedAt: message.create_time,
    };
  }

  // ============================================================================
  // Inference Helpers
  // ============================================================================

  private inferSeverity(content: string): "low" | "medium" | "high" {
    const highKeywords = ["urgent", "blocking", "critical", "asap", "eod"];
    const mediumKeywords = ["need", "should", "please"];

    const lower = content.toLowerCase();
    if (highKeywords.some((kw) => lower.includes(kw))) return "high";
    if (mediumKeywords.some((kw) => lower.includes(kw))) return "medium";
    return "low";
  }

  private inferPriority(content: string): 1 | 2 | 3 {
    const severity = this.inferSeverity(content);
    const map: Record<string, 1 | 2 | 3> = { high: 1, medium: 2, low: 3 };
    return map[severity] ?? 2;
  }

  private inferProject(chatId?: string, content?: string): string | undefined {
    // Map chat IDs to projects
    const chatProjectMap: Record<string, string> = {
      "chat-business": "Coffactor / TerraTact Business",
      "chat-teaching": "Teaching Operations",
      "chat-personal": "Personal Admin / Docs",
    };

    if (chatId && chatProjectMap[chatId]) {
      return chatProjectMap[chatId];
    }

    // Infer from content
    const contentMap: Record<string, string> = {
      "costa rica": "Costa Rica COE Trip",
      "investor": "Coffactor / TerraTact Business",
      "student": "Teaching Operations",
      "grading": "Teaching Operations",
      "tax": "Personal Admin / Docs",
    };

    if (content) {
      const lower = content.toLowerCase();
      for (const [keyword, project] of Object.entries(contentMap)) {
        if (lower.includes(keyword)) return project;
      }
    }

    return undefined;
  }

  private extractTitle(content: string): string {
    // Extract first sentence or first 50 chars
    const firstSentence = content.split(/[.!?]/)[0];
    if (firstSentence.length <= 60) return firstSentence;
    return content.slice(0, 57) + "...";
  }

  // ============================================================================
  // Mock Data
  // ============================================================================

  async fetchBlockers(): Promise<RawBlocker[]> {
    if (!this.mockMode) return [];

    const items: RawBlocker[] = [];
    for (const msg of mockFeishuMessages) {
      if (this.isBlockerMessage(msg.body.content)) {
        items.push(this.createBlockerFromMessage(msg));
      }
    }
    return items;
  }

  async fetchActionItems(): Promise<RawActionItem[]> {
    if (!this.mockMode) return [];

    const items: RawActionItem[] = [];
    for (const msg of mockFeishuMessages) {
      if (this.isActionItemMessage(msg.body.content)) {
        items.push(this.createActionItemFromMessage(msg));
      }
    }
    return items;
  }
}

export const feishuBotConnector = new FeishuBotConnector();
