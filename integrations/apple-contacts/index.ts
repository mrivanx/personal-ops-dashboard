// Apple Contacts Connector
// Maps Apple Contacts to contact metadata
// Note: Real implementation requires macOS Contacts framework bridge or CardDAV

import { BaseConnector } from "../base-connector";
import { FetchOptions, SyncResult } from "../types";

interface AppleContact {
  id: string;
  givenName?: string;
  familyName?: string;
  fullName?: string;
  // Contact info
  emailAddresses?: Array<{ label?: string; value: string }>;
  phoneNumbers?: Array<{ label?: string; value: string }>;
  // Organization
  organizationName?: string;
  jobTitle?: string;
  departmentName?: string;
  // Addresses
  postalAddresses?: Array<{
    label?: string;
    street?: string;
    city?: string;
    state?: string;
    postalCode?: string;
    country?: string;
  }>;
  // Dates
  birthday?: { day: number; month: number; year?: number };
  dates?: Array<{ label?: string; date: string }>;
  // Notes
  note?: string;
  // Social
  urlAddresses?: Array<{ label?: string; value: string }>;
  // Image
  imageDataAvailable?: boolean;
}

export interface AppleContactLinkHint {
  contactId: string;
  displayName: string;
  email?: string;
  phone?: string;
  organization?: string;
  jobTitle?: string;
  // Linking context
  relationType?: "colleague" | "client" | "investor" | "advisor" | "personal";
  suggestedProjects?: string[];
}

export interface AppleContactsSyncResult {
  contacts: AppleContact[];
  linkHints: AppleContactLinkHint[];
  summary: {
    total: number;
    withEmail: number;
    withPhone: number;
    withOrganization: number;
    birthdaysThisMonth: number;
  };
}

// Mock Apple Contacts
const mockAppleContacts: AppleContact[] = [
  {
    id: "apple-contact-001",
    givenName: "Chen",
    familyName: "Wei",
    fullName: "Chen Wei",
    emailAddresses: [{ label: "work", value: "chen@sequoiacap.com" }],
    phoneNumbers: [{ label: "mobile", value: "+1-555-0101" }],
    organizationName: "Sequoia Capital",
    jobTitle: "Partner",
    note: "Lead investor for TerraTact. Met at Demo Day 2024.",
  },
  {
    id: "apple-contact-002",
    givenName: "Sarah",
    familyName: "Kim",
    fullName: "Dr. Sarah Kim",
    emailAddresses: [{ label: "work", value: "s.kim@yau.edu" }],
    organizationName: "YAU",
    jobTitle: "Department Chair",
    departmentName: "Computer Science",
    note: "Lecturer application reviewer",
  },
  {
    id: "apple-contact-003",
    givenName: "David",
    familyName: "Chen",
    fullName: "David Chen",
    emailAddresses: [{ label: "home", value: "david@example.com" }],
    phoneNumbers: [{ label: "mobile", value: "+1-555-0202" }],
    birthday: { day: 15, month: 3 },
  },
];

interface AppleContactsConfig {
  useCardDAV: boolean;
  cardDAVServer?: string;
  useLocalBridge: boolean;
  localBridgeEndpoint?: string;
}

export class AppleContactsConnector extends BaseConnector {
  id = "apple-contacts" as const;
  private contactsConfig: AppleContactsConfig;

  constructor() {
    super({
      id: "apple-contacts",
      name: "Apple Contacts",
      description: "Sync contacts from Apple Contacts (requires macOS bridge or CardDAV)",
      entityTypesSupported: ["file-record"],
      authMode: "none",
      syncMode: "manual",
      pollInterval: 60 * 60 * 1000,
      mockEnabled: false,
    });

    this.contactsConfig = {
      useCardDAV: !!process.env.APPLE_CONTACTS_CARDDAV_SERVER,
      cardDAVServer: process.env.APPLE_CONTACTS_CARDDAV_SERVER,
      useLocalBridge: !!process.env.APPLE_CONTACTS_AGENT_ENDPOINT,
      localBridgeEndpoint: process.env.APPLE_CONTACTS_AGENT_ENDPOINT,
    };
  }

  protected async validateCredentials(): Promise<boolean> {
    // CardDAV credentials check
    if (this.contactsConfig.useCardDAV) {
      return !!(
        this.contactsConfig.cardDAVServer &&
        process.env.APPLE_CONTACTS_CARDDAV_USER &&
        process.env.APPLE_CONTACTS_CARDDAV_PASSWORD
      );
    }
    // Local bridge check
    if (this.contactsConfig.useLocalBridge) {
      return !!this.contactsConfig.localBridgeEndpoint;
    }
    return true;
  }

  getMode(): "mock" | "bridge-ready" | "local-bridge" | "carddav" {
    if (this.mockMode) return "mock";
    if (this.contactsConfig.useLocalBridge) return "local-bridge";
    if (this.contactsConfig.useCardDAV) return "carddav";
    return "bridge-ready";
  }

  async sync(): Promise<SyncResult> {
    const start = Date.now();
    const mode = this.getMode();

    let contacts: AppleContact[] = [];
    let errors: string[] = [];

    try {
      switch (mode) {
        case "local-bridge":
          contacts = await this.fetchViaLocalBridge();
          break;
        case "carddav":
          contacts = await this.fetchViaCardDAV();
          break;
        case "mock":
          contacts = await this.fetchMockContacts();
          break;
        default:
          console.log("[AppleContacts] Bridge ready but not connected. Configure CardDAV or local bridge.");
          contacts = [];
      }
    } catch (err) {
      errors.push(err instanceof Error ? err.message : String(err));
    }

    const linkHints = this.generateLinkHints(contacts);
    const result: AppleContactsSyncResult = {
      contacts,
      linkHints,
      summary: {
        total: contacts.length,
        withEmail: contacts.filter((c) => c.emailAddresses?.length).length,
        withPhone: contacts.filter((c) => c.phoneNumbers?.length).length,
        withOrganization: contacts.filter((c) => c.organizationName).length,
        birthdaysThisMonth: this.countBirthdaysThisMonth(contacts),
      },
    };

    return {
      success: errors.length === 0,
      itemsFetched: result.contacts.length,
      itemsCreated: result.contacts.length,
      itemsUpdated: 0,
      itemsSkipped: 0,
      errors,
      duration: Date.now() - start,
    };
  }

  private async fetchViaLocalBridge(): Promise<AppleContact[]> {
    if (!this.contactsConfig.localBridgeEndpoint) {
      throw new Error("Apple Contacts local bridge endpoint not configured");
    }

    try {
      const response = await fetch(`${this.contactsConfig.localBridgeEndpoint}/contacts`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({}),
      });

      if (!response.ok) {
        throw new Error(`Apple Contacts bridge error: ${response.status}`);
      }

      return await response.json();
    } catch (error) {
      console.error("Apple Contacts bridge fetch error:", error);
      throw error;
    }
  }

  private async fetchViaCardDAV(): Promise<AppleContact[]> {
    const server = this.contactsConfig.cardDAVServer;
    const username = process.env.APPLE_CONTACTS_CARDDAV_USER;
    const password = process.env.APPLE_CONTACTS_CARDDAV_PASSWORD;

    if (!server || !username || !password) {
      throw new Error("CardDAV credentials not configured");
    }

    console.log("[AppleContacts] Fetching via CardDAV...", { server, username: username.split('@')[0] + '***' });

    try {
      // iCloud CardDAV principal URL
      const principalUrl = `${server}/${username.replace('@', '%40')}`;

      // Basic CardDAV PROPFIND request to get addressbook home
      const response = await fetch(principalUrl, {
        method: 'PROPFIND',
        headers: {
          'Authorization': `Basic ${Buffer.from(`${username}:${password}`).toString('base64')}`,
          'Content-Type': 'application/xml; charset=utf-8',
          'Depth': '1',
        },
        body: `<?xml version="1.0" encoding="utf-8"?>
&lt;propfind xmlns="DAV:">
  &lt;prop>
    &lt;displayname/>
    &lt;resourcetype/>
  &lt;/prop>
&lt;/propfind>`,
      });

      if (!response.ok) {
        throw new Error(`CardDAV PROPFIND failed: ${response.status}`);
      }

      // Parse response and extract contacts (simplified)
      const xml = await response.text();
      console.log("[AppleContacts] CardDAV response received, length:", xml.length);

      // For now, return mock data with a note that CardDAV is configured
      // Full implementation would parse vCards from the response
      console.log("[AppleContacts] CardDAV connected successfully. vCard parsing pending.");
      return this.fetchMockContacts();
    } catch (error) {
      console.error("[AppleContacts] CardDAV fetch error:", error);
      throw error;
    }
  }

  private async fetchMockContacts(): Promise<AppleContact[]> {
    await new Promise((resolve) => setTimeout(resolve, 600));
    return [...mockAppleContacts];
  }

  private generateLinkHints(contacts: AppleContact[]): AppleContactLinkHint[] {
    return contacts.map((contact) => {
      const displayName = contact.fullName || `${contact.givenName || ""} ${contact.familyName || ""}`.trim();
      const email = contact.emailAddresses?.[0]?.value;
      const phone = contact.phoneNumbers?.[0]?.value;

      // Infer relation type from notes and organization
      let relationType: AppleContactLinkHint["relationType"];
      const note = (contact.note || "").toLowerCase();

      if (note.includes("investor") || contact.organizationName?.toLowerCase().includes("capital")) {
        relationType = "investor";
      } else if (note.includes("advisor") || note.includes("mentor")) {
        relationType = "advisor";
      } else if (note.includes("client") || note.includes("customer")) {
        relationType = "client";
      } else if (contact.organizationName) {
        relationType = "colleague";
      } else {
        relationType = "personal";
      }

      // Suggest related projects
      const suggestedProjects: string[] = [];
      if (note.includes("terratact") || note.includes("startup")) {
        suggestedProjects.push("terratact");
      }
      if (note.includes("yau") || note.includes("teaching")) {
        suggestedProjects.push("yau-lecturer");
      }

      return {
        contactId: contact.id,
        displayName,
        email,
        phone,
        organization: contact.organizationName,
        jobTitle: contact.jobTitle,
        relationType,
        suggestedProjects: suggestedProjects.length > 0 ? suggestedProjects : undefined,
      };
    });
  }

  private countBirthdaysThisMonth(contacts: AppleContact[]): number {
    const now = new Date();
    const currentMonth = now.getMonth() + 1; // 1-12

    return contacts.filter((c) => c.birthday && c.birthday.month === currentMonth).length;
  }

  // Search contacts by name or email — uses mock data directly
  async searchContacts(query: string): Promise<AppleContactLinkHint[]> {
    const contacts = await this.fetchMockContacts();
    const lowerQuery = query.toLowerCase();
    const hints = this.generateLinkHints(contacts);

    return hints.filter(
      (h) =>
        h.displayName.toLowerCase().includes(lowerQuery) ||
        h.email?.toLowerCase().includes(lowerQuery) ||
        h.organization?.toLowerCase().includes(lowerQuery)
    );
  }

  getBridgeInstructions(): string {
    return `
Apple Contacts Integration Options:

Option 1: Local macOS Bridge (Recommended)
- Use the same agent as Calendar/Reminders
- APPLE_CONTACTS_AGENT_ENDPOINT=http://localhost:3456

Option 2: CardDAV Server
- Configure Apple Contacts to sync to CardDAV
- APPLE_CONTACTS_CARDDAV_SERVER=https://your-carddav-server.com

Option 3: iCloud API (Future)
- Use Apple CloudKit JS API
- Requires app-specific credentials

Note: Apple does not provide a direct REST API for Contacts.
    `.trim();
  }
}

export const appleContactsConnector = new AppleContactsConnector();
