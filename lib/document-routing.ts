// Personal Ops Dashboard - Document-to-Ops Bridge
// Routes Feishu Drive documents to appropriate dashboard components

import type { FeishuFile, FeishuDriveEvent } from "@/integrations/feishu/drive/mapper";
import type { FileRecord, ActionItem, Blocker } from "@/types/dashboard";

// ============================================================================
// Document Routing Types
// ============================================================================

export type DocumentSource = "feishu-drive";

export type DocumentType =
  | "doc"          // Word-style document
  | "sheet"        // Spreadsheet
  | "slide"        // Presentation
  | "mindnote"     // Mind map
  | "bitable"      // Database table
  | "file";        // Generic file

export type DocumentActionType =
  | "review"           // Needs human review
  | "approve"          // Needs approval
  | "complete"         // Finalize and submit
  | "archive"          // Store only
  | "briefing-note";   // Include in daily briefing

export type DocumentDestination =
  | "briefing-panel"         // Daily briefing
  | "project-drawer"         // Project details
  | "next-best-actions"      // Action items
  | "needs-review"           // Manual review queue
  | "recent-docs"            // Recent documents panel
  | "archive";               // Cold storage

export interface DocumentRoutingDecision {
  file: FeishuFile;
  eventType?: FeishuDriveEvent["event_type"];
  destinations: DocumentDestination[];
  primaryDestination: DocumentDestination;
  actionType: DocumentActionType;
  autoApply: boolean;
  priority: 1 | 2 | 3;
  confidence: number;
  reason: string;
  suggestedFileRecord?: Partial<FileRecord>;
  suggestedActionItem?: Partial<ActionItem>;
  suggestedBlocker?: Partial<Blocker>;
}

// ============================================================================
// Routing Rules Engine
// ============================================================================

/**
 * Evaluate routing rules for a Feishu Drive file
 * Pure rule-based (no LLM)
 */
export function evaluateDocumentRouting(
  file: FeishuFile,
  eventType?: FeishuDriveEvent["event_type"]
): DocumentRoutingDecision {
  const destinations: DocumentDestination[] = ["recent-docs"];
  let primaryDestination: DocumentDestination = "recent-docs";
  let actionType: DocumentActionType = "review";
  let autoApply = false;
  let priority: 1 | 2 | 3 = 3;
  let confidence = 0.5;
  let reason = "";

  const fileName = file.name.toLowerCase();
  const docType = file.doc_type || "file";

  // Rule 1: Critical business documents (pitch deck, term sheet) → Next Best Actions
  if (
    fileName.includes("pitch deck") ||
    fileName.includes("term sheet") ||
    fileName.includes("investor update")
  ) {
    destinations.push("next-best-actions", "project-drawer");
    primaryDestination = "next-best-actions";
    actionType = "complete";
    priority = 1;
    confidence = 0.95;
    autoApply = true;
    reason = `Critical business document: ${file.name}`;

    return {
      file,
      eventType,
      destinations,
      primaryDestination,
      actionType,
      autoApply,
      priority,
      confidence,
      reason,
      suggestedActionItem: {
        title: `Review and finalize: ${file.name}`,
        priority: 1,
        status: "todo",
        note: `From Feishu Drive. Modified ${new Date(file.modify_time).toLocaleDateString()}`,
      },
    };
  }

  // Rule 2: Application materials → Next Best Actions
  if (
    fileName.includes("application") ||
    fileName.includes("portfolio") ||
    fileName.includes("cv") ||
    fileName.includes("resume")
  ) {
    destinations.push("next-best-actions", "project-drawer");
    primaryDestination = "next-best-actions";
    actionType = "complete";
    priority = 1;
    confidence = 0.9;
    autoApply = true;
    reason = `Application document requiring completion: ${file.name}`;

    return {
      file,
      eventType,
      destinations,
      primaryDestination,
      actionType,
      autoApply,
      priority,
      confidence,
      reason,
      suggestedActionItem: {
        title: `Complete application: ${file.name}`,
        priority: 1,
        status: "todo",
        note: `Submission deadline approaching. Last modified ${new Date(file.modify_time).toLocaleDateString()}`,
      },
    };
  }

  // Rule 3: Teaching syllabus/course materials → Project Drawer
  if (
    fileName.includes("syllabus") ||
    fileName.includes("course plan") ||
    fileName.includes("curriculum")
  ) {
    destinations.push("project-drawer");
    primaryDestination = "project-drawer";
    actionType = "approve";
    priority = 2;
    confidence = 0.85;
    autoApply = false; // Needs approval
    reason = `Teaching material requiring approval: ${file.name}`;

    return {
      file,
      eventType,
      destinations,
      primaryDestination,
      actionType,
      autoApply,
      priority,
      confidence,
      reason,
    };
  }

  // Rule 4: Contracts/Agreements → Needs Review
  if (
    fileName.includes("contract") ||
    fileName.includes("agreement") ||
    fileName.includes("legal")
  ) {
    destinations.push("needs-review", "project-drawer");
    primaryDestination = "needs-review";
    actionType = "review";
    priority = 1;
    confidence = 0.9;
    autoApply = false;
    reason = `Legal document requiring review: ${file.name}`;

    return {
      file,
      eventType,
      destinations,
      primaryDestination,
      actionType,
      autoApply,
      priority,
      confidence,
      reason,
      suggestedBlocker: {
        title: `Review legal document: ${file.name}`,
        severity: "high",
        suggestedNextAction: "Review and sign document",
        resolved: false,
      },
    };
  }

  // Rule 5: Recently updated (within 24h) important docs → Briefing Panel
  const hoursSinceUpdate = (Date.now() - new Date(file.modify_time).getTime()) / (1000 * 60 * 60);
  if (hoursSinceUpdate < 24) {
    const isImportant =
      docType === "doc" ||
      docType === "slide" ||
      fileName.includes("important") ||
      fileName.includes("urgent");

    if (isImportant) {
      destinations.push("briefing-panel", "project-drawer");
      primaryDestination = "briefing-panel";
      actionType = "briefing-note";
      priority = 2;
      confidence = 0.8;
      autoApply = true;
      reason = `Recently updated document for briefing: ${file.name} (updated ${Math.round(hoursSinceUpdate)}h ago)`;

      return {
        file,
        eventType,
        destinations,
        primaryDestination,
        actionType,
        autoApply,
        priority,
        confidence,
        reason,
        suggestedFileRecord: {
          name: file.name,
          inferredCategory: "updated",
          suggestedAction: "Document updated recently",
        },
      };
    }
  }

  // Rule 6: High revision count → Needs Review (potential version chaos)
  if (file.revision && file.revision > 10) {
    destinations.push("needs-review");
    primaryDestination = "needs-review";
    actionType = "review";
    priority = 2;
    confidence = 0.7;
    autoApply = false;
    reason = `Document has ${file.revision} versions - review for finalization`;

    return {
      file,
      eventType,
      destinations,
      primaryDestination,
      actionType,
      autoApply,
      priority,
      confidence,
      reason,
      suggestedActionItem: {
        title: `Finalize document versions: ${file.name}`,
        priority: 2,
        status: "todo",
        note: `High version count (${file.revision}) suggests version chaos`,
      },
    };
  }

  // Rule 7: File creation events for actionable docs
  if (eventType === "file.created") {
    const isActionable =
      fileName.includes("draft") ||
      fileName.includes("todo") ||
      fileName.includes("action");

    if (isActionable) {
      destinations.push("next-best-actions", "project-drawer");
      primaryDestination = "next-best-actions";
      actionType = "complete";
      priority = 2;
      confidence = 0.75;
      autoApply = false;
      reason = `New actionable document created: ${file.name}`;

      return {
        file,
        eventType,
        destinations,
        primaryDestination,
        actionType,
        autoApply,
        priority,
        confidence,
        reason,
        suggestedActionItem: {
          title: `Work on new document: ${file.name}`,
          priority: 2,
          status: "todo",
        },
      };
    }
  }

  // Rule 8: File moved events → Project Drawer (may indicate reorganization)
  if (eventType === "file.moved") {
    destinations.push("project-drawer", "needs-review");
    primaryDestination = "project-drawer";
    actionType = "review";
    priority = 3;
    confidence = 0.6;
    autoApply = false;
    reason = `Document moved to new location: ${file.name}`;

    return {
      file,
      eventType,
      destinations,
      primaryDestination,
      actionType,
      autoApply,
      priority,
      confidence,
      reason,
    };
  }

  // Default: Archive
  destinations.push("archive");
  primaryDestination = "archive";
  actionType = "archive";
  priority = 3;
  confidence = 0.5;
  autoApply = true;
  reason = `Standard document - archived for reference: ${file.name}`;

  return {
    file,
    eventType,
    destinations,
    primaryDestination,
    actionType,
    autoApply,
    priority,
    confidence,
    reason,
  };
}

// ============================================================================
// Batch Processing
// ============================================================================

export interface DocumentRoutingBatchResult {
  files: FeishuFile[];
  decisions: DocumentRoutingDecision[];
  byDestination: Record<DocumentDestination, DocumentRoutingDecision[]>;
  summary: {
    total: number;
    toBriefing: number;
    toProjectDrawer: number;
    toNextBestActions: number;
    toNeedsReview: number;
    toArchive: number;
    autoApplied: number;
    actionItemsCreated: number;
    blockersCreated: number;
  };
}

export function routeDocumentBatch(files: FeishuFile[]): DocumentRoutingBatchResult {
  const decisions: DocumentRoutingDecision[] = [];
  const byDestination: Record<DocumentDestination, DocumentRoutingDecision[]> = {
    "briefing-panel": [],
    "project-drawer": [],
    "next-best-actions": [],
    "needs-review": [],
    "recent-docs": [],
    "archive": [],
  };

  let autoApplied = 0;
  let actionItemsCreated = 0;
  let blockersCreated = 0;

  for (const file of files) {
    const decision = evaluateDocumentRouting(file);
    decisions.push(decision);

    // Add to each destination
    for (const dest of decision.destinations) {
      byDestination[dest].push(decision);
    }

    if (decision.autoApply) autoApplied++;
    if (decision.suggestedActionItem) actionItemsCreated++;
    if (decision.suggestedBlocker) blockersCreated++;
  }

  return {
    files,
    decisions,
    byDestination,
    summary: {
      total: files.length,
      toBriefing: byDestination["briefing-panel"].length,
      toProjectDrawer: byDestination["project-drawer"].length,
      toNextBestActions: byDestination["next-best-actions"].length,
      toNeedsReview: byDestination["needs-review"].length,
      toArchive: byDestination["archive"].length,
      autoApplied,
      actionItemsCreated,
      blockersCreated,
    },
  };
}

// ============================================================================
// Filter Utilities
// ============================================================================

export function filterDocumentsByDestination(
  decisions: DocumentRoutingDecision[],
  destination: DocumentDestination
): DocumentRoutingDecision[] {
  return decisions.filter((d) => d.destinations.includes(destination));
}

export function filterDocumentsByCategory(
  files: FeishuFile[],
  category: "business" | "travel" | "academic" | "teaching" | "ops" | "personal"
): FeishuFile[] {
  const keywords: Record<string, string[]> = {
    business: ["business", "pitch", "investor", "fundraising", "coffactor", "terratact", "financial"],
    travel: ["costa rica", "travel", "visa", "flight", "booking", "trip"],
    academic: ["academic", "yau", "lecturer", "application", "portfolio", "cv", "resume"],
    teaching: ["teaching", "syllabus", "course", "student", "grading", "lecture"],
    ops: ["contract", "agreement", "legal", "document", "filing", "admin"],
    personal: ["personal", "health", "insurance", "passport"],
  };

  return files.filter((file) => {
    const text = file.name.toLowerCase();
    return keywords[category]?.some((kw) => text.includes(kw));
  });
}

// ============================================================================
// Export Summary
// ============================================================================

export function getDocumentRoutingSummary(): {
  ruleCount: number;
  destinations: DocumentDestination[];
  actionTypes: DocumentActionType[];
  autoRate: string;
} {
  return {
    ruleCount: 8,
    destinations: [
      "briefing-panel",
      "project-drawer",
      "next-best-actions",
      "needs-review",
      "recent-docs",
      "archive",
    ],
    actionTypes: ["review", "approve", "complete", "archive", "briefing-note"],
    autoRate: "~40%", // Based on high-confidence matches
  };
}
