// Personal Ops Dashboard - Source of Truth Rules
// Defines field ownership and conflict resolution between external sources and local state

// ============================================================================
// Field Ownership Types
// ============================================================================

export type FieldOwnership =
  | "source"     // External source owns this field - local changes are overwritten
  | "local"      // Local dashboard owns this field - external changes are ignored
  | "merge"      // Attempt to merge (e.g., tags, notes)
  | "newer"      // Timestamp-based: newer value wins
  | "priority";  // Based on priority rules

// ============================================================================
// Field Rule Definition
// ============================================================================

export interface FieldRule {
  field: string;
  ownership: FieldOwnership;
  description: string;
  fallback?: "source" | "local" | "keep-existing";
  transform?: (sourceValue: unknown, localValue: unknown) => unknown;
}

// ============================================================================
// Entity Source Rules
// ============================================================================

export interface EntitySourceRules {
  entityType: "action-item" | "blocker" | "timeline-event" | "file-record" | "note";
  source: string; // connector ID
  fields: FieldRule[];
  statusRules: {
    done: {
      priority: "source" | "local" | "newer";
      propagate: boolean; // Should status change propagate to other systems?
    };
    inProgress: {
      priority: "source" | "local" | "newer";
    };
  };
}

// ============================================================================
// Source of Truth Registry
// ============================================================================

export const SOURCE_OF_TRUTH_RULES: EntitySourceRules[] = [
  // TickTick Tasks → ActionItem
  {
    entityType: "action-item",
    source: "ticktick",
    fields: [
      {
        field: "title",
        ownership: "source",
        description: "Task title from TickTick is authoritative",
        fallback: "local",
      },
      {
        field: "description",
        ownership: "source",
        description: "Task content from TickTick",
        fallback: "keep-existing",
      },
      {
        field: "status",
        ownership: "priority",
        description: "Status resolved by priority rules",
      },
      {
        field: "priority",
        ownership: "source",
        description: "Priority (1=high, 3=medium, 5=high) from TickTick",
      },
      {
        field: "dueAt",
        ownership: "source",
        description: "Due date from TickTick",
        fallback: "local",
      },
      {
        field: "tags",
        ownership: "merge",
        description: "Merge tags from both sources",
        transform: (source, local) => {
          const s = Array.isArray(source) ? source : [];
          const l = Array.isArray(local) ? local : [];
          return [...new Set([...s, ...l])];
        },
      },
      {
        field: "projectName",
        ownership: "source",
        description: "Project from TickTick (can be overridden by local linking rules)",
        fallback: "local",
      },
      {
        field: "note",
        ownership: "local",
        description: "Local notes field - never overwritten by TickTick",
      },
    ],
    statusRules: {
      done: {
        priority: "newer",
        propagate: true, // If completed in TickTick, mark done locally
      },
      inProgress: {
        priority: "source",
      },
    },
  },

  // Google Calendar Events → TimelineEvent
  {
    entityType: "timeline-event",
    source: "google-calendar",
    fields: [
      {
        field: "title",
        ownership: "source",
        description: "Event title from Google Calendar",
        fallback: "local",
      },
      {
        field: "startAt",
        ownership: "source",
        description: "Event start time - authoritative from Calendar",
      },
      {
        field: "endAt",
        ownership: "source",
        description: "Event end time",
      },
      {
        field: "type",
        ownership: "source",
        description: "Event type (meeting, deadline, etc.)",
        fallback: "local",
      },
      {
        field: "description",
        ownership: "source",
        description: "Event description",
        fallback: "keep-existing",
      },
      {
        field: "location",
        ownership: "source",
        description: "Event location",
      },
      {
        field: "attendees",
        ownership: "source",
        description: "Attendee list from calendar invite",
      },
      {
        field: "critical",
        ownership: "merge",
        description: "Critical flag - merge local and inferred",
        transform: (source, local) => {
          // If either marks as critical, it's critical
          return source === true || local === true;
        },
      },
      {
        field: "linkedProjectId",
        ownership: "local",
        description: "Project linking is always local",
      },
    ],
    statusRules: {
      done: {
        priority: "local", // Past events don't need sync
        propagate: false,
      },
      inProgress: {
        priority: "source",
      },
    },
  },

  // Feishu Bot Derived Blockers → Blocker
  {
    entityType: "blocker",
    source: "feishu-bot",
    fields: [
      {
        field: "title",
        ownership: "source",
        description: "Blocker title from message",
        fallback: "local",
      },
      {
        field: "description",
        ownership: "source",
        description: "Full message content",
        fallback: "keep-existing",
      },
      {
        field: "severity",
        ownership: "source",
        description: "Inferred severity from message content",
        fallback: "local",
      },
      {
        field: "projectId",
        ownership: "merge",
        description: "Inferred project from chat/channel - can be overridden locally",
        fallback: "local",
      },
      {
        field: "suggestedNextAction",
        ownership: "source",
        description: "AI-suggested action from bot",
      },
      {
        field: "dueAt",
        ownership: "source",
        description: "Deadline extracted from message",
        fallback: "local",
      },
      {
        field: "resolved",
        ownership: "local",
        description: "Resolution status is always local",
      },
      {
        field: "owner",
        ownership: "local",
        description: "Assigned owner is local",
      },
    ],
    statusRules: {
      done: {
        priority: "local",
        propagate: false, // Don't resolve in Feishu
      },
      inProgress: {
        priority: "local",
      },
    },
  },

  // Feishu Bot Derived Action Items → ActionItem
  {
    entityType: "action-item",
    source: "feishu-bot",
    fields: [
      {
        field: "title",
        ownership: "source",
        description: "Action item title from message",
      },
      {
        field: "priority",
        ownership: "source",
        description: "Inferred priority from message urgency keywords",
        fallback: "local",
      },
      {
        field: "dueAt",
        ownership: "source",
        description: "Deadline extracted from message (e.g., 'by Friday')",
        fallback: "local",
      },
      {
        field: "status",
        ownership: "local",
        description: "Status is local - bot messages are always new items",
      },
      {
        field: "note",
        ownership: "merge",
        description: "Merge bot context with local notes",
        transform: (source, local) => {
          const s = typeof source === "string" ? source : "";
          const l = typeof local === "string" ? local : "";
          return l ? `${l}\n\n[From Feishu] ${s}` : s;
        },
      },
    ],
    statusRules: {
      done: {
        priority: "local",
        propagate: false,
      },
      inProgress: {
        priority: "local",
      },
    },
  },

  // Feishu Calendar Events → TimelineEvent
  {
    entityType: "timeline-event",
    source: "feishu-calendar",
    fields: [
      {
        field: "title",
        ownership: "source",
        description: "Event title from Feishu Calendar",
        fallback: "local",
      },
      {
        field: "startAt",
        ownership: "source",
        description: "Event start time with timezone",
      },
      {
        field: "endAt",
        ownership: "source",
        description: "Event end time with timezone",
      },
      {
        field: "location",
        ownership: "source",
        description: "Location from Feishu",
      },
      {
        field: "attendees",
        ownership: "source",
        description: "Attendees from Feishu meeting",
      },
      {
        field: "description",
        ownership: "source",
        description: "Meeting agenda/description",
        fallback: "keep-existing",
      },
      {
        field: "type",
        ownership: "source",
        description: "Event type (meeting, deadline, etc.)",
        fallback: "local",
      },
      {
        field: "critical",
        ownership: "merge",
        description: "Merge inferred critical flags",
      },
    ],
    statusRules: {
      done: {
        priority: "local",
        propagate: false,
      },
      inProgress: {
        priority: "source",
      },
    },
  },
];

// ============================================================================
// Rule Resolution Functions
// ============================================================================

/**
 * Get source of truth rules for a specific entity type and connector
 */
export function getSourceRules(
  entityType: string,
  connectorId: string
): EntitySourceRules | undefined {
  return SOURCE_OF_TRUTH_RULES.find(
    (r) => r.entityType === entityType && r.source === connectorId
  );
}

/**
 * Get field rule for a specific field
 */
export function getFieldRule(
  rules: EntitySourceRules,
  fieldName: string
): FieldRule | undefined {
  return rules.fields.find((f) => f.field === fieldName);
}

/**
 * Resolve field value based on source of truth rules
 */
export function resolveFieldValue(
  rule: FieldRule,
  sourceValue: unknown,
  localValue: unknown,
  sourceTimestamp?: string,
  localTimestamp?: string
): { value: unknown; action: "source" | "local" | "merge" | "transform" } {
  switch (rule.ownership) {
    case "source":
      // Source wins, unless null/undefined and fallback is set
      if (sourceValue === null || sourceValue === undefined) {
        if (rule.fallback === "local") {
          return { value: localValue, action: "local" };
        } else if (rule.fallback === "keep-existing") {
          return { value: localValue, action: "local" };
        }
      }
      return { value: sourceValue, action: "source" };

    case "local":
      // Local always wins - external changes ignored
      return { value: localValue, action: "local" };

    case "merge":
      // Use transform if available
      if (rule.transform) {
        try {
          return { value: rule.transform(sourceValue, localValue), action: "transform" };
        } catch {
          // Fall back to source on transform error
          return { value: sourceValue, action: "source" };
        }
      }
      // Default merge: prefer source if not null, else local
      return { value: sourceValue ?? localValue, action: "merge" };

    case "newer":
      // Compare timestamps
      const sourceTime = sourceTimestamp ? new Date(sourceTimestamp).getTime() : 0;
      const localTime = localTimestamp ? new Date(localTimestamp).getTime() : 0;
      return sourceTime > localTime
        ? { value: sourceValue, action: "source" }
        : { value: localValue, action: "local" };

    case "priority":
      // Special handling for status/priority fields
      // Use source for now, but could add complex logic
      return { value: sourceValue, action: "source" };

    default:
      return { value: sourceValue, action: "source" };
  }
}

/**
 * Check if a field is read-only from external sources
 */
export function isFieldReadOnly(
  entityType: string,
  connectorId: string,
  fieldName: string
): boolean {
  const rules = getSourceRules(entityType, connectorId);
  if (!rules) return false;

  const field = getFieldRule(rules, fieldName);
  return field?.ownership === "local";
}

/**
 * Get all read-only fields for an entity type
 */
export function getReadOnlyFields(
  entityType: string,
  connectorId: string
): string[] {
  const rules = getSourceRules(entityType, connectorId);
  if (!rules) return [];

  return rules.fields
    .filter((f) => f.ownership === "local")
    .map((f) => f.field);
}

/**
 * Get all locally-editable fields for an entity type
 */
export function getEditableFields(
  entityType: string,
  connectorId: string
): string[] {
  const rules = getSourceRules(entityType, connectorId);
  if (!rules) return [];

  return rules.fields
    .filter((f) => f.ownership !== "local")
    .map((f) => f.field);
}

// ============================================================================
// Conflict Resolution
// ============================================================================

export interface Conflict {
  field: string;
  sourceValue: unknown;
  localValue: unknown;
  resolution: "source" | "local" | "manual";
  reason: string;
}

/**
 * Detect conflicts between source and local values
 */
export function detectConflicts(
  entityType: string,
  connectorId: string,
  sourceData: Record<string, unknown>,
  localData: Record<string, unknown>
): Conflict[] {
  const rules = getSourceRules(entityType, connectorId);
  if (!rules) return [];

  const conflicts: Conflict[] = [];

  for (const fieldRule of rules.fields) {
    const sourceValue = sourceData[fieldRule.field];
    const localValue = localData[fieldRule.field];

    // Skip if both are equal
    if (JSON.stringify(sourceValue) === JSON.stringify(localValue)) {
      continue;
    }

    // Skip if both are nullish
    if (!sourceValue && !localValue) {
      continue;
    }

    // Check ownership
    const isConflict = fieldRule.ownership !== "local" && sourceValue !== localValue;

    if (isConflict) {
      conflicts.push({
        field: fieldRule.field,
        sourceValue,
        localValue,
        resolution: fieldRule.ownership === "merge" ? "source" : "manual",
        reason: `${fieldRule.ownership} ownership: ${fieldRule.description}`,
      });
    }
  }

  return conflicts;
}

// ============================================================================
// Status Resolution
// ============================================================================

/**
 * Resolve status conflicts between source and local
 */
export function resolveStatus(
  entityType: string,
  connectorId: string,
  sourceStatus: string,
  localStatus: string,
  isDone: boolean,
  timestamps: { source?: string; local?: string }
): { status: string; propagate: boolean } {
  const rules = getSourceRules(entityType, connectorId);
  if (!rules) {
    return { status: localStatus, propagate: false };
  }

  const statusRule = isDone ? rules.statusRules.done : rules.statusRules.inProgress;

  switch (statusRule.priority) {
    case "source":
      return { status: sourceStatus, propagate: isDone ? rules.statusRules.done.propagate : false };
    case "local":
      return { status: localStatus, propagate: false };
    case "newer": {
      const sourceTime = timestamps.source ? new Date(timestamps.source).getTime() : 0;
      const localTime = timestamps.local ? new Date(timestamps.local).getTime() : 0;
      return sourceTime > localTime
        ? { status: sourceStatus, propagate: isDone ? rules.statusRules.done.propagate : false }
        : { status: localStatus, propagate: false };
    }
    default:
      return { status: localStatus, propagate: false };
  }
}

// ============================================================================
// Summary
// ============================================================================

export function getSourceOfTruthSummary(): {
  connectors: string[];
  entityTypes: string[];
  totalRules: number;
} {
  const connectors = [...new Set(SOURCE_OF_TRUTH_RULES.map((r) => r.source))];
  const entityTypes = [...new Set(SOURCE_OF_TRUTH_RULES.map((r) => r.entityType))];

  return {
    connectors,
    entityTypes,
    totalRules: SOURCE_OF_TRUTH_RULES.reduce((acc, r) => acc + r.fields.length, 0),
  };
}
