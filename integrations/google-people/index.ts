// Google People Connector
// Maps Google Contacts to contact metadata and linking hints
// API: https://developers.google.com/people/api/rest

import { BaseConnector } from "../base-connector";
import { FetchOptions, SyncResult } from "../types";

const GOOGLE_PEOPLE_API_BASE = "https://people.googleapis.com/v1";

interface GooglePerson {
  resourceName?: string;
  etag?: string;
  names?: Array<{
    displayName?: string;
    familyName?: string;
    givenName?: string;
    unstructuredName?: string;
  }>;
  emailAddresses?: Array<{
    value?: string;
    type?: string;
  }>;
  phoneNumbers?: Array<{
    value?: string;
    type?: string;
  }>;
  organizations?: Array<{
    name?: string;
    title?: string;
  }>;
  notes?: Array<{
    value?: string;
  }>;
  photos?: Array<{
    url?: string;
  }>;
  urls?: Array<{
    value?: string;
  }>;
}

export interface ContactLinkHint {
  personId: string;
  displayName: string;
  email?: string;
  organization?: string;
  title?: string;
  // Linking hints based on context
  relatedProjects?: string[];
  lastContacted?: string;
  interactionCount?: number;
}

export interface PeopleSyncResult {
  contacts: GooglePerson[];
  linkHints: ContactLinkHint[];
  summary: {
    total: number;
    withEmail: number;
    withOrganization: number;
    recentlyUpdated: number;
  };
}

// Mock data
const mockGooglePeople: GooglePerson[] = [
  {
    resourceName: "people/person-001",
    names: [{ displayName: "Chen Investor" }],
    emailAddresses: [{ value: "chen@investor.com", type: "work" }],
    organizations: [{ name: "Sequoia Capital", title: "Partner" }],
    notes: [{ value: "Lead investor for TerraTact seed round" }],
  },
  {
    resourceName: "people/person-002",
    names: [{ displayName: "Dr. Sarah Kim" }],
    emailAddresses: [{ value: "sarah.kim@yau.edu", type: "work" }],
    organizations: [{ name: "YAU", title: "Department Chair" }],
    notes: [{ value: "Lecturer application contact" }],
  },
  {
    resourceName: "people/person-003",
    names: [{ displayName: "Tax Accountant" }],
    emailAddresses: [{ value: "accountant@taxpro.com", type: "work" }],
    organizations: [{ name: "TaxPro Services" }],
  },
  {
    resourceName: "people/person-004",
    names: [{ displayName: "Alex Developer" }],
    emailAddresses: [{ value: "alex@dev.com", type: "work" }],
    organizations: [{ name: "Freelance", title: "Full Stack Developer" }],
    notes: [{ value: "Potential CTO candidate" }],
  },
];

export class GooglePeopleConnector extends BaseConnector {
  id = "google-people" as const;

  constructor() {
    super({
      id: "google-people",
      name: "Google Contacts",
      description: "Sync contacts for linking hints and relationship context",
      entityTypesSupported: ["contact"],
      authMode: "oauth2",
      syncMode: "polling",
      pollInterval: 60 * 60 * 1000, // 1 hour
      mockEnabled: false,
    });
  }

  protected async validateCredentials(): Promise<boolean> {
    if (this.mockMode) return true;
    return !!this.credentials.accessToken || !!process.env.GOOGLE_PEOPLE_ACCESS_TOKEN;
  }

  async sync(): Promise<SyncResult> {
    const start = Date.now();
    let errors: string[] = [];

    let contacts: GooglePerson[] = [];
    try {
      contacts = await this.fetchContacts();
    } catch (err) {
      errors.push(err instanceof Error ? err.message : String(err));
    }

    const linkHints = this.generateLinkHints(contacts);

    return {
      success: errors.length === 0,
      itemsFetched: contacts.length,
      itemsCreated: contacts.length,
      itemsUpdated: 0,
      itemsSkipped: 0,
      errors,
      duration: Date.now() - start,
    };
  }

  private async fetchContacts(): Promise<GooglePerson[]> {
    const accessToken = this.credentials.accessToken || process.env.GOOGLE_PEOPLE_ACCESS_TOKEN;

    if (!accessToken || this.shouldUseMock()) {
      return this.fetchMockContacts();
    }

    try {
      // Fetch contacts with specific fields
      const params = new URLSearchParams({
        personFields: "names,emailAddresses,phoneNumbers,organizations,notes,photos,urls",
        pageSize: "100",
        sortOrder: "LAST_MODIFIED_DESCENDING",
      });

      const response = await fetch(`${GOOGLE_PEOPLE_API_BASE}/people/me/connections?${params}`, {
        headers: { Authorization: `Bearer ${accessToken}` },
      });

      if (!response.ok) {
        throw new Error(`Google People API error: ${response.status}`);
      }

      const data = await response.json();
      return (data.connections || []) as GooglePerson[];
    } catch (error) {
      console.error("Google People fetch error:", error);
      throw error;
    }
  }

  private async fetchMockContacts(): Promise<GooglePerson[]> {
    await new Promise((resolve) => setTimeout(resolve, 400));
    return [...mockGooglePeople];
  }

  private generateLinkHints(contacts: GooglePerson[]): ContactLinkHint[] {
    return contacts.map((person) => {
      const name = person.names?.[0]?.displayName || "Unknown";
      const email = person.emailAddresses?.[0]?.value;
      const org = person.organizations?.[0]?.name;
      const title = person.organizations?.[0]?.title;
      const notes = person.notes?.[0]?.value || "";

      // Infer related projects from context
      const relatedProjects: string[] = [];

      if (notes.toLowerCase().includes("terratact") || name.toLowerCase().includes("investor")) {
        relatedProjects.push("terratact");
      }
      if (notes.toLowerCase().includes("yau") || email?.includes("yau")) {
        relatedProjects.push("yau-lecturer");
      }
      if (notes.toLowerCase().includes("tax") || name.toLowerCase().includes("accountant")) {
        relatedProjects.push("personal-admin");
      }

      return {
        personId: person.resourceName?.replace("people/", "") || "",
        displayName: name,
        email,
        organization: org,
        title,
        relatedProjects: relatedProjects.length > 0 ? relatedProjects : undefined,
        lastContacted: undefined, // Would require additional API call
        interactionCount: undefined, // Would require Gmail integration
      };
    });
  }

  // Get contact by email (useful for linking) — uses mock data directly
  async getContactByEmail(email: string): Promise<ContactLinkHint | null> {
    const contacts = await this.fetchMockContacts();
    const hints = this.generateLinkHints(contacts);
    return hints.find((h) => h.email?.toLowerCase() === email.toLowerCase()) || null;
  }

  // Get contacts by project hint — uses mock data directly
  async getContactsByProject(projectHint: string): Promise<ContactLinkHint[]> {
    const contacts = await this.fetchMockContacts();
    const hints = this.generateLinkHints(contacts);
    return hints.filter((h) =>
      h.relatedProjects?.some((p) => p.toLowerCase().includes(projectHint.toLowerCase()))
    );
  }
}

export const googlePeopleConnector = new GooglePeopleConnector();
