"use client";

import { useState, useMemo } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Button } from "@/components/ui/button";
import {
  FileText,
  Calendar,
  CheckCircle2,
  Circle,
  ExternalLink,
  Clock,
  Folder,
  Tag,
  AlertCircle,
  RefreshCw,
} from "lucide-react";
import { cn } from "@/lib/utils";
import type { EnrichedObsidianNote, ObsidianTask } from "@/integrations/obsidian";
import { openNoteInObsidian, createNoteInObsidian, obsidianConnector } from "@/integrations/obsidian";
import { requestVaultAccess, scanVaultWithHandle } from "@/integrations/obsidian/scanner";
import { EmptyState, SourceBadge } from "./EmptyState";
import { isDemoMode } from "@/integrations/bootstrap";
import { useEffect } from "react";

// ============================================================================
// Mock Data
// ============================================================================

const mockNotes: EnrichedObsidianNote[] = [
  {
    note: {
      path: "Daily/2024-01-20.md",
      name: "2024-01-20",
      content: "Daily note content",
      stat: { ctime: Date.now(), mtime: Date.now() - 6 * 60 * 60 * 1000, size: 1024 },
    },
    frontmatter: {},
    tasks: [
      { id: "t1", text: "Submit YAU application", completed: false, lineNumber: 10, filePath: "Daily/2024-01-20.md", tags: ["project/yau"], dueDate: "2024-01-25" },
      { id: "t2", text: "Review TerraTact pitch deck", completed: true, lineNumber: 11, filePath: "Daily/2024-01-20.md", tags: ["project/terratct"] },
    ],
    links: [],
    tags: ["daily", "project/yau", "project/terratct"],
    headings: ["2024-01-20 Saturday", "Tasks", "Highlights"],
    isDailyNote: true,
    isProjectNote: false,
    isClipping: false,
    category: "daily",
    projectLink: { projectId: undefined, confidence: 0 },
    suggestedActions: ["📋 Review 1 incomplete tasks from daily note"],
    briefingContent: "Tasks: Submit YAU application (due 2024-01-25) | Highlights: Great feedback on pitch",
    shouldCreateAction: true,
    shouldIncludeInBriefing: true,
  },
  {
    note: {
      path: "Projects/TerraTact Business Plan.md",
      name: "TerraTact Business Plan",
      content: "Business plan content",
      stat: { ctime: Date.now() - 30 * 24 * 60 * 60 * 1000, mtime: Date.now() - 2 * 60 * 60 * 1000, size: 2048 },
    },
    frontmatter: { project: "terratct", status: "todo" },
    tasks: [
      { id: "t3", text: "Finalize revenue model", completed: false, lineNumber: 5, filePath: "Projects/TerraTact Business Plan.md", tags: ["project/terratct"], priority: "high" },
      { id: "t4", text: "Review with advisor", completed: false, lineNumber: 6, filePath: "Projects/TerraTact Business Plan.md", tags: [] },
    ],
    links: [],
    tags: ["project", "terratct", "business"],
    headings: ["TerraTact Business Plan", "Status: Draft"],
    isDailyNote: false,
    isProjectNote: true,
    isClipping: false,
    category: "project",
    projectLink: { projectId: "proj-002", confidence: 0.95, matchedBy: "frontmatter" },
    suggestedActions: ["🎯 2 tasks pending in TerraTact Business Plan"],
    briefingContent: "Business plan draft | 2 pending tasks",
    shouldCreateAction: true,
    shouldIncludeInBriefing: false,
  },
  {
    note: {
      path: "Academic/YAU Lecturer Application.md",
      name: "YAU Lecturer Application",
      content: "Application content",
      stat: { ctime: Date.now() - 45 * 24 * 60 * 60 * 1000, mtime: Date.now() - 1 * 24 * 60 * 60 * 1000, size: 3072 },
    },
    frontmatter: { due: "2024-01-25", priority: "high", project: "yau", status: "doing" },
    tasks: [
      { id: "t5", text: "CV", completed: true, lineNumber: 10, filePath: "Academic/YAU Lecturer Application.md", tags: [] },
      { id: "t6", text: "Research statement", completed: false, lineNumber: 11, filePath: "Academic/YAU Lecturer Application.md", tags: [] },
      { id: "t7", text: "Recommendation letters", completed: false, lineNumber: 12, filePath: "Academic/YAU Lecturer Application.md", tags: [] },
    ],
    links: [],
    tags: ["academic", "yau", "application"],
    headings: ["YAU Lecturer Application", "Requirements", "Timeline"],
    isDailyNote: false,
    isProjectNote: true,
    isClipping: false,
    category: "academic",
    projectLink: { projectId: "proj-003", confidence: 0.9, matchedBy: "frontmatter" },
    suggestedActions: ["📋 Complete application: YAU Lecturer Application"],
    briefingContent: "Application due 2024-01-25 | 2 tasks remaining",
    shouldCreateAction: true,
    shouldIncludeInBriefing: true,
  },
  {
    note: {
      path: "Clippings/Climate Tech Investment Trends 2025.md",
      name: "Climate Tech Investment Trends 2025",
      content: "Clipping content",
      stat: { ctime: Date.now() - 10 * 24 * 60 * 60 * 1000, mtime: Date.now() - 5 * 24 * 60 * 60 * 1000, size: 4096 },
    },
    frontmatter: { source: "https://example.com/climate-tech", author: "Investment Weekly", date: "2024-01-15", tags: ["climtech", "investment"] },
    tasks: [
      { id: "t8", text: "Share with cofounder", completed: false, lineNumber: 15, filePath: "Clippings/Climate Tech Investment Trends 2025.md", tags: ["action/terratct"] },
    ],
    links: [],
    tags: ["climtech", "investment", "clipping"],
    headings: ["Climate Tech Investment Trends 2025", "Key Points", "Highlights", "Tasks"],
    isDailyNote: false,
    isProjectNote: false,
    isClipping: true,
    category: "clipping",
    projectLink: { projectId: "proj-002", confidence: 0.7, matchedBy: "tags" },
    suggestedActions: ["📖 Review clipping from Investment Weekly"],
    briefingContent: "Seed rounds averaging $2-5M | Climate data integration key",
    shouldCreateAction: true,
    shouldIncludeInBriefing: true,
  },
  {
    note: {
      path: "Inbox/Untitled Note.md",
      name: "Untitled Note",
      content: "Random thoughts",
      stat: { ctime: Date.now() - 7 * 24 * 60 * 60 * 1000, mtime: Date.now() - 7 * 24 * 60 * 60 * 1000, size: 256 },
    },
    frontmatter: {},
    tasks: [{ id: "t9", text: "Process this note later", completed: false, lineNumber: 3, filePath: "Inbox/Untitled Note.md", tags: [] }],
    links: [],
    tags: ["inbox"],
    headings: ["Untitled Note"],
    isDailyNote: false,
    isProjectNote: false,
    isClipping: false,
    category: "inbox",
    projectLink: { confidence: 0.1 },
    suggestedActions: ["📥 Process inbox note: Untitled Note"],
    briefingContent: "Inbox item needing processing",
    shouldCreateAction: true,
    shouldIncludeInBriefing: false,
  },
];

// ============================================================================
// Types
// ============================================================================

type ObsidianFilter = "all" | "daily" | "project" | "inbox" | "clipping" | "actionable";

interface ObsidianPanelProps {
  maxItems?: number;
}

// ============================================================================
// Helpers
// ============================================================================

function formatTimeAgo(timestamp: number): string {
  const diff = Date.now() - timestamp;
  const hours = Math.floor(diff / (1000 * 60 * 60));
  const days = Math.floor(hours / 24);

  if (hours < 1) return "just now";
  if (hours === 1) return "1h ago";
  if (hours < 24) return `${hours}h ago`;
  if (days === 1) return "1d ago";
  return `${days}d ago`;
}

function getProjectName(projectId?: string): string {
  const projects: Record<string, string> = {
    "proj-001": "Costa Rica",
    "proj-002": "TerraTact",
    "proj-003": "YAU",
    "proj-004": "Teaching",
    "proj-005": "Personal",
  };
  return projects[projectId || ""] || "";
}

function getCategoryIcon(category: string): React.ReactNode {
  switch (category) {
    case "daily":
      return <Calendar className="w-4 h-4" />;
    case "project":
      return <Folder className="w-4 h-4" />;
    case "inbox":
      return <AlertCircle className="w-4 h-4" />;
    case "clipping":
      return <FileText className="w-4 h-4" />;
    default:
      return <FileText className="w-4 h-4" />;
  }
}

function getCategoryColor(category: string): string {
  switch (category) {
    case "daily":
      return "bg-blue-50 text-blue-600";
    case "project":
      return "bg-emerald-50 text-emerald-600";
    case "inbox":
      return "bg-amber-50 text-amber-600";
    case "clipping":
      return "bg-violet-50 text-violet-600";
    default:
      return "bg-slate-50 text-slate-600";
  }
}

// ============================================================================
// Component
// ============================================================================

export function ObsidianPanel({ maxItems = 8 }: ObsidianPanelProps) {
  const [filter, setFilter] = useState<ObsidianFilter>("all");
  const [selectedNote, setSelectedNote] = useState<string | null>(null);
  const [realNotes, setRealNotes] = useState<EnrichedObsidianNote[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [vaultHandle, setVaultHandle] = useState<FileSystemDirectoryHandle | null>(null);
  const [error, setError] = useState<string | null>(null);
  const isDemo = isDemoMode();
  const hasRealData = realNotes.length > 0 && !isDemo;

  // Load real data on mount
  useEffect(() => {
    if (!isDemo) {
      loadRealNotes();
    }
  }, [isDemo, vaultHandle]);

  const loadRealNotes = async () => {
    setIsLoading(true);
    setError(null);
    try {
      let result;
      if (vaultHandle) {
        // Use manual selected vault
        const { scanVaultWithHandle } = await import("@/integrations/obsidian/scanner");
        const notes = await scanVaultWithHandle(vaultHandle);
        // Convert to enriched notes
        const { enrichObsidianNote } = await import("@/integrations/obsidian/mapper");
        result = { notes: notes.map(enrichObsidianNote) };
      } else {
        result = await obsidianConnector.syncVault();
      }
      setRealNotes(result.notes);
    } catch (err) {
      const message = err instanceof Error ? err.message : "Failed to load notes";
      setError(message);
      console.error("Failed to load Obsidian notes:", err);
    } finally {
      setIsLoading(false);
    }
  };

  const handleSelectVault = async () => {
    setIsLoading(true);
    setError(null);
    try {
      const { requestVaultAccess } = await import("@/integrations/obsidian/scanner");
      const result = await requestVaultAccess();
      if (result.success && result.handle) {
        setVaultHandle(result.handle);
      } else if (result.error) {
        setError(result.error);
      }
    } catch (err) {
      setError("Failed to access vault. Make sure you're using Chrome/Edge.");
    } finally {
      setIsLoading(false);
    }
  };

  const notes = isDemo ? mockNotes : realNotes;

  const filteredNotes = useMemo(() => {
    let filtered = [...notes];

    switch (filter) {
      case "daily":
        filtered = filtered.filter((n) => n.isDailyNote);
        break;
      case "project":
        filtered = filtered.filter((n) => n.isProjectNote);
        break;
      case "inbox":
        filtered = filtered.filter((n) => n.category === "inbox");
        break;
      case "clipping":
        filtered = filtered.filter((n) => n.isClipping);
        break;
      case "actionable":
        filtered = filtered.filter((n) => n.shouldCreateAction);
        break;
    }

    // Sort by modified time (newest first)
    return filtered.sort((a, b) => b.note.stat.mtime - a.note.stat.mtime).slice(0, maxItems);
  }, [filter, maxItems, notes]);

  const stats = useMemo(() => {
    const total = notes.length;
    const daily = notes.filter((n) => n.isDailyNote).length;
    const withTasks = notes.filter((n) => n.tasks.length > 0).length;
    const linked = notes.filter((n) => n.projectLink.projectId).length;
    return { total, daily, withTasks, linked };
  }, [notes]);

  const filterButtons: { key: ObsidianFilter; label: string }[] = [
    { key: "all", label: "All" },
    { key: "daily", label: "Daily" },
    { key: "project", label: "Project" },
    { key: "actionable", label: "Actionable" },
  ];

  const categoryButtons: { key: ObsidianFilter; label: string }[] = [
    { key: "inbox", label: "Inbox" },
    { key: "clipping", label: "Clippings" },
  ];

  const handleOpenInObsidian = (path: string) => {
    const uri = openNoteInObsidian(path);
    window.location.href = uri;
  };

  const handleCreateDaily = () => {
    const today = new Date().toISOString().split("T")[0];
    const uri = createNoteInObsidian(`Daily/${today}`, "# " + today);
    window.location.href = uri;
  };

  return (
    <Card className="border-0 shadow-sm">
      <CardHeader className="pb-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-lg bg-violet-500 flex items-center justify-center">
              <FileText className="w-4 h-4 text-white" />
            </div>
            <div>
              <CardTitle className="text-base font-semibold">Obsidian Vault</CardTitle>
              <p className="text-xs text-slate-500">
                {stats.daily} daily, {stats.withTasks} with tasks, {stats.linked} linked
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            {!isDemo && vaultHandle && (
              <Button variant="ghost" size="sm" className="h-8 text-xs" onClick={loadRealNotes} disabled={isLoading}>
                <RefreshCw className={cn("w-3 h-3 mr-1", isLoading && "animate-spin")} />
                {isLoading ? "Loading..." : "Sync"}
              </Button>
            )}
            {!isDemo && !vaultHandle && (
              <Button variant="outline" size="sm" className="h-8 text-xs" onClick={handleSelectVault} disabled={isLoading}>
                <Folder className="w-3 h-3 mr-1" />
                Select Vault
              </Button>
            )}
            <Button variant="ghost" size="sm" className="h-8 text-xs" onClick={handleCreateDaily}>
              <Calendar className="w-3 h-3 mr-1" />
              Daily
            </Button>
            <SourceBadge source={isDemo ? "mock" : hasRealData ? "real" : "empty"} />
          </div>
        </div>
        {error && (
          <div className="mt-2 p-2 bg-rose-50 border border-rose-200 rounded text-xs text-rose-600">
            {error}
          </div>
        )}
      </CardHeader>

      <CardContent className="pt-0">
        {/* Filter Tabs */}
        <div className="flex flex-wrap gap-1 mb-4">
          {filterButtons.map((btn) => (
            <Button
              key={btn.key}
              variant={filter === btn.key ? "secondary" : "ghost"}
              size="sm"
              className={cn("text-xs h-7", filter === btn.key && "bg-slate-100 text-slate-900")}
              onClick={() => setFilter(btn.key)}
            >
              {btn.label}
            </Button>
          ))}
        </div>

        {/* Category Pills */}
        <div className="flex flex-wrap gap-1 mb-4">
          {categoryButtons.map((btn) => (
            <Button
              key={btn.key}
              variant={filter === btn.key ? "secondary" : "ghost"}
              size="sm"
              className={cn("text-xs h-7", filter === btn.key && "bg-slate-100 text-slate-900")}
              onClick={() => setFilter(btn.key)}
            >
              {btn.label}
            </Button>
          ))}
        </div>

        {/* Notes List */}
        <ScrollArea className="h-[320px] pr-4">
          <div className="space-y-3">
            {filteredNotes.length === 0 ? (
              <EmptyState
                type={isDemo ? "no-data" : "not-synced"}
                panelName="Obsidian Vault"
              />
            ) : (
              filteredNotes.map((note) => {
                const incompleteTasks = note.tasks.filter((t) => !t.completed);
                const hasProject = !!note.projectLink.projectId;

                return (
                  <div
                    key={note.note.path}
                    className={cn(
                      "p-3 rounded-lg border transition-all cursor-pointer",
                      "hover:border-slate-300 hover:shadow-sm",
                      note.shouldCreateAction ? "border-amber-200 bg-amber-50/20" : "border-slate-200 bg-white"
                    )}
                    onClick={() => setSelectedNote(note.note.path)}
                  >
                    {/* Header Row */}
                    <div className="flex items-start justify-between gap-2 mb-2">
                      <div className="flex items-center gap-2 flex-1 min-w-0">
                        <div className={cn("w-6 h-6 rounded flex items-center justify-center shrink-0", getCategoryColor(note.category))}>
                          {getCategoryIcon(note.category)}
                        </div>
                        <div className="min-w-0">
                          <span className="text-sm font-medium text-slate-900 truncate block">{note.note.name}</span>
                          <span className="text-xs text-slate-400">{note.note.path}</span>
                        </div>
                      </div>
                      <Button
                        variant="ghost"
                        size="sm"
                        className="h-6 w-6 p-0 shrink-0"
                        onClick={(e) => {
                          e.stopPropagation();
                          handleOpenInObsidian(note.note.path);
                        }}
                      >
                        <ExternalLink className="w-3 h-3" />
                      </Button>
                    </div>

                    {/* Metadata Row */}
                    <div className="flex items-center gap-2 pl-8 flex-wrap">
                      {/* Category */}
                      <Badge variant="secondary" className="text-xs font-normal capitalize">
                        {note.category}
                      </Badge>

                      {/* Project Link */}
                      {hasProject && (
                        <Badge
                          variant="outline"
                          className="text-xs font-normal border-emerald-200 text-emerald-700 bg-emerald-50"
                        >
                          {getProjectName(note.projectLink.projectId)}
                        </Badge>
                      )}

                      {/* Tasks */}
                      {incompleteTasks.length > 0 && (
                        <Badge variant="outline" className="text-xs font-normal border-amber-200 text-amber-600">
                          <Circle className="w-3 h-3 mr-1" />
                          {incompleteTasks.length} tasks
                        </Badge>
                      )}

                      {/* Modified time */}
                      <span className="text-xs text-slate-400">{formatTimeAgo(note.note.stat.mtime)}</span>
                    </div>

                    {/* Pending Tasks Preview */}
                    {incompleteTasks.length > 0 && (
                      <div className="mt-2 pl-8 space-y-1">
                        {incompleteTasks.slice(0, 2).map((task) => (
                          <div key={task.id} className="flex items-center gap-2 text-xs text-slate-600">
                            <Circle className="w-3 h-3 text-amber-500" />
                            <span className="truncate">{task.text}</span>
                            {task.dueDate && (
                              <span className="text-amber-500 shrink-0">due {task.dueDate}</span>
                            )}
                          </div>
                        ))}
                        {incompleteTasks.length > 2 && (
                          <div className="text-xs text-slate-400 pl-5">+{incompleteTasks.length - 2} more tasks</div>
                        )}
                      </div>
                    )}

                    {/* Briefing Content */}
                    {note.shouldIncludeInBriefing && note.briefingContent && (
                      <div className="mt-2 pl-8 text-xs text-slate-500 line-clamp-2">{note.briefingContent}</div>
                    )}
                  </div>
                );
              })
            )}
          </div>
        </ScrollArea>

        {/* Footer Stats */}
        <div className="mt-4 pt-3 border-t border-slate-100">
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span>
              Showing {filteredNotes.length} of {stats.total} notes
            </span>
            <div className="flex items-center gap-3">
              <span className="flex items-center gap-1">
                <span className="w-2 h-2 rounded-full bg-emerald-500" />
                Linked
              </span>
              <span className="flex items-center gap-1">
                <span className="w-2 h-2 rounded-full bg-amber-500" />
                Actionable
              </span>
            </div>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
