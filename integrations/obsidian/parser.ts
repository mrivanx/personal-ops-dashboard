// Obsidian Markdown Parser
// Parses frontmatter, tasks, links, and content structure from Obsidian notes

import type {
  ObsidianNote,
  ObsidianFrontmatter,
  ObsidianTask,
  ObsidianLink,
  ParsedObsidianNote,
  ObsidianNoteCategory,
} from "./types";

// ============================================================================
// Frontmatter Parser
// ============================================================================

export function parseFrontmatter(content: string): {
  frontmatter: ObsidianFrontmatter;
  bodyStartLine: number;
} {
  const frontmatter: ObsidianFrontmatter = {};
  let bodyStartLine = 0;

  // YAML frontmatter pattern
  const frontmatterPattern = /^---\s*\n([\s\S]*?)\n---\s*\n/m;
  const match = frontmatterPattern.exec(content);

  if (match) {
    const yamlText = match[1];
    bodyStartLine = yamlText.split("\n").length + 2; // +2 for the --- lines

    // Simple YAML parsing (for production, use a proper YAML parser)
    const lines = yamlText.split("\n");
    for (const line of lines) {
      const colonIndex = line.indexOf(":");
      if (colonIndex > 0) {
        const key = line.substring(0, colonIndex).trim();
        const value = line.substring(colonIndex + 1).trim();
        frontmatter[key] = parseYamlValue(value);
      }
    }
  }

  return { frontmatter, bodyStartLine };
}

function parseYamlValue(value: string): unknown {
  // Remove quotes if present
  const unquoted = value.replace(/^["'](.*)["']$/, "$1");

  // Try array
  if (unquoted.startsWith("[") && unquoted.endsWith("]")) {
    return unquoted
      .slice(1, -1)
      .split(",")
      .map((v) => v.trim().replace(/^["']|["']$/g, ""));
  }

  // Try number
  if (/^-?\d+$/.test(unquoted)) {
    return parseInt(unquoted, 10);
  }

  if (/^-?\d+\.\d+$/.test(unquoted)) {
    return parseFloat(unquoted);
  }

  // Try boolean
  if (unquoted === "true") return true;
  if (unquoted === "false") return false;

  return unquoted;
}

// ============================================================================
// Task Parser
// ============================================================================

export function parseTasks(note: ObsidianNote): ObsidianTask[] {
  const tasks: ObsidianTask[] = [];
  const lines = note.content.split("\n");

  const taskPattern = /^\s*- \[([ xX])\] (.+)$/;
  const priorityPattern = /#priority\/(\w+)/;
  const duePattern = /#due\/(\d{4}-\d{2}-\d{2})/;
  const projectPattern = /#project\/(\S+)/;
  const tagPattern = /#([\w/\-_]+)/g;

  lines.forEach((line, index) => {
    const match = taskPattern.exec(line);
    if (match) {
      const checkbox = match[1];
      const text = match[2];

      // Extract tags
      const tags: string[] = [];
      let tagMatch;
      while ((tagMatch = tagPattern.exec(text)) !== null) {
        tags.push(tagMatch[1]);
      }

      // Extract priority
      const priorityMatch = priorityPattern.exec(text);
      const priority = priorityMatch
        ? (priorityMatch[1] as ObsidianTask["priority"])
        : undefined;

      // Extract due date
      const dueMatch = duePattern.exec(text);
      const dueDate = dueMatch ? dueMatch[1] : undefined;

      // Extract project hint
      const projectMatch = projectPattern.exec(text);
      const projectHint = projectMatch ? projectMatch[1] : undefined;

      tasks.push({
        id: `${note.path}-${index}`,
        text: text.replace(/#[\w\/-]+\s*/g, "").trim(),
        completed: checkbox.toLowerCase() === "x",
        lineNumber: index + 1,
        filePath: note.path,
        tags,
        priority,
        dueDate,
        projectHint,
        createdDate: extractCreatedDate(text),
      });
    }
  });

  return tasks;
}

function extractCreatedDate(text: string): string | undefined {
  const createdPattern = /#created\/(\d{4}-\d{2}-\d{2})/;
  const match = createdPattern.exec(text);
  return match ? match[1] : undefined;
}

// ============================================================================
// Link Parser
// ============================================================================

export function parseLinks(content: string): ObsidianLink[] {
  const links: ObsidianLink[] = [];
  const lines = content.split("\n");

  // WikiLink patterns
  const wikiLinkPattern = /!?\[\[([^\]]+)\]\]/g;
  const aliasPattern = /([^|]+)\|(.+)/;

  lines.forEach((line, lineNumber) => {
    let match;
    while ((match = wikiLinkPattern.exec(line)) !== null) {
      const linkText = match[1].trim();
      const isEmbed = line.charAt(match.index) === "!";

      // Check for alias
      const aliasMatch = aliasPattern.exec(linkText);
      const displayText = aliasMatch ? aliasMatch[2].trim() : linkText;
      const targetPath = aliasMatch ? aliasMatch[1].trim() : linkText;

      links.push({
        displayText,
        linkText: targetPath,
        path: targetPath.endsWith(".md") ? targetPath : `${targetPath}.md`,
        exists: false, // Will be resolved by scanner
        lineNumber: lineNumber + 1,
        isEmbed,
      });
    }
  });

  return links;
}

// ============================================================================
// Tag Parser
// ============================================================================

export function parseTags(content: string): string[] {
  const tags = new Set<string>();

  // Inline tags (not in code blocks)
  const tagPattern = /#([\w\/-]+)/g;
  let match;

  while ((match = tagPattern.exec(content)) !== null) {
    // Skip tags inside code blocks
    const before = content.substring(0, match.index);
    const codeBlockCount = (before.match(/```/g) || []).length;
    if (codeBlockCount % 2 === 0) {
      tags.add(match[1]);
    }
  }

  return Array.from(tags);
}

// ============================================================================
// Heading Parser
// ============================================================================

export function parseHeadings(content: string): string[] {
  const headings: string[] = [];
  const lines = content.split("\n");

  const headingPattern = /^(#{1,6})\s+(.+)$/;

  for (const line of lines) {
    const match = headingPattern.exec(line);
    if (match) {
      headings.push(match[2].trim());
    }
  }

  return headings;
}

// ============================================================================
// Category Inference
// ============================================================================

export function inferCategory(
  note: ObsidianNote,
  frontmatter: ObsidianFrontmatter
): ObsidianNoteCategory {
  // Check path first
  const path = note.path.toLowerCase();
  if (path.includes("daily/")) return "daily";
  if (path.includes("projects/")) return "project";
  if (path.includes("inbox/")) return "inbox";
  if (path.includes("clippings/")) return "clipping";
  if (path.includes("meeting/")) return "meeting";
  if (path.includes("moc/")) return "moc";

  // Check frontmatter
  if (frontmatter.tags?.includes("daily")) return "daily";
  if (frontmatter.tags?.includes("meeting")) return "meeting";
  if (frontmatter.project) return "project";

  // Check name patterns
  const name = note.name.toLowerCase();
  if (/^\d{4}-\d{2}-\d{2}$/.test(name)) return "daily";
  if (name.includes("meeting")) return "meeting";
  if (name.includes("moc")) return "moc";

  return "other";
}

// ============================================================================
// Full Note Parser
// ============================================================================

export function parseNote(note: ObsidianNote): ParsedObsidianNote {
  const { frontmatter, bodyStartLine } = parseFrontmatter(note.content);
  const tasks = parseTasks(note);
  const links = parseLinks(note.content);
  const tags = parseTags(note.content);
  const headings = parseHeadings(note.content);
  const category = inferCategory(note, frontmatter);

  // Check special types
  const isDailyNote = category === "daily";
  const isProjectNote = category === "project" || frontmatter.project !== undefined;
  const isClipping = category === "clipping" || frontmatter.source !== undefined;

  return {
    note,
    frontmatter,
    tasks,
    links,
    tags,
    headings,
    isDailyNote,
    isProjectNote,
    isClipping,
    category,
  };
}

// ============================================================================
// Batch Processing
// ============================================================================

export function parseNotes(notes: ObsidianNote[]): ParsedObsidianNote[] {
  return notes.map((note) => parseNote(note));
}

// ============================================================================
// Content Extraction Helpers
// ============================================================================

export function extractBriefingContent(parsed: ParsedObsidianNote): string {
  const parts: string[] = [];

  // Use frontmatter description if available
  if (parsed.frontmatter.description) {
    parts.push(parsed.frontmatter.description);
  }

  // Add first heading as summary
  if (parsed.headings.length > 0 && parsed.headings[0] !== parsed.note.name) {
    parts.push(parsed.headings[0]);
  }

  // Add incomplete tasks
  const incompleteTasks = parsed.tasks.filter((t) => !t.completed);
  if (incompleteTasks.length > 0) {
    parts.push(`${incompleteTasks.length} pending tasks`);
  }

  return parts.join(" | ");
}

export function extractActionText(task: ObsidianTask): string {
  return task.text;
}
