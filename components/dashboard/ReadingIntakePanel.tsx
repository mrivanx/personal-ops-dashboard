"use client";

import { useState, useEffect } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Separator } from "@/components/ui/separator";
import {
  BookOpen,
  Tag,
  Folder,
  Lightbulb,
  ExternalLink,
  CheckCircle2,
  Clock,
  AlertCircle,
  Filter,
  RefreshCw,
  MoreHorizontal,
  Save,
  Info,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { cuboxConnector, CUBOX_ERROR_CODES } from "@/integrations/cubox";
import type { EnrichedCuboxFile, CuboxSyncResult } from "@/integrations/cubox/types";
import {
  evaluateRoutingRules,
  filterCuboxItems,
} from "@/lib/knowledge-routing";
import { EmptyState, SourceBadge } from "./EmptyState";
import { isDemoMode } from "@/integrations/bootstrap";

// Filter types
type FilterType = "all" | "uncategorized" | "categorized" | "with-highlights" | "project-related";

export function ReadingIntakePanel() {
  const [items, setItems] = useState<EnrichedCuboxFile[]>([]);
  const [filter, setFilter] = useState<FilterType>("all");
  const [isLoading, setIsLoading] = useState(false);
  const [lastSync, setLastSync] = useState<Date | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [saveUrl, setSaveUrl] = useState<string | null>(null);
  const [saveStatus, setSaveStatus] = useState<{ success: boolean; message: string } | null>(null);
  const isDemo = isDemoMode();
  const hasRealData = items.length > 0 && !isDemo;

  // Check Cubox configuration on mount
  useEffect(() => {
    // Check for save URL
    const url = process.env.NEXT_PUBLIC_CUBOX_SAVE_URL || process.env.CUBOX_SAVE_URL;
    setSaveUrl(url || null);

    // Load mock items for display
    loadItems();
  }, []);

  const loadItems = async () => {
    setIsLoading(true);
    setError(null);
    try {
      // Always load mock/demo data since Cubox Save API is write-only
      const result = await cuboxConnector.syncCuboxItems();
      setItems(result.items);
      setLastSync(new Date());
    } catch (error) {
      const message = error instanceof Error ? error.message : "Failed to load items";
      console.error("[ReadingIntake] Failed to load Cubox items:", error);
      setError(message);
    } finally {
      setIsLoading(false);
    }
  };

  // Test Save to Cubox
  const handleTestSave = async () => {
    setSaveStatus(null);
    setIsLoading(true);

    try {
      const result = await cuboxConnector.saveToCubox({
        url: "https://example.com/test-save-from-dashboard",
        title: "Test Save from Personal Ops Dashboard",
        description: "Testing Cubox Save API integration",
        tags: ["test", "dashboard"],
        folder: "Dashboard/Tests",
      });

      if (result.success) {
        setSaveStatus({ success: true, message: "✓ Successfully saved to Cubox!" });
      } else if (result.error) {
        const errorMessage = CUBOX_ERROR_CODES[result.error.code] || result.error.message;
        setSaveStatus({
          success: false,
          message: `✗ Save failed: [${result.error.code}] ${errorMessage}`,
        });
      }
    } catch (err) {
      setSaveStatus({
        success: false,
        message: `✗ Error: ${err instanceof Error ? err.message : String(err)}`,
      });
    } finally {
      setIsLoading(false);
    }
  };

  // Apply filters
  const filteredItems = (() => {
    switch (filter) {
      case "uncategorized":
        return filterCuboxItems(items, { uncategorized: true });
      case "categorized":
        return filterCuboxItems(items, { categorized: true });
      case "with-highlights":
        return filterCuboxItems(items, { withHighlights: true });
      case "project-related":
        return filterCuboxItems(items, { projectRelated: true });
      default:
        return items;
    }
  })();

  // Stats
  const stats = {
    total: items.length,
    uncategorized: items.filter((i) => !i.projectId).length,
    withHighlights: items.filter((i) => i.highlightCount > 0).length,
    urgent: items.filter((i) => i.hasUrgentHighlights).length,
    actionCandidates: items.filter((i) => i.shouldCreateAction).length,
  };

  return (
    <Card className="border-0 shadow-sm">
      <CardHeader className="pb-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="p-2 bg-amber-50 rounded-lg">
              <BookOpen className="w-5 h-5 text-amber-600" />
            </div>
            <div>
              <CardTitle className="text-lg">Reading Intake</CardTitle>
              <p className="text-xs text-slate-500">
                {stats.total} items · {stats.withHighlights} with highlights · {stats.urgent} urgent
                {lastSync && ` · synced ${lastSync.toLocaleTimeString()}`}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            {!isDemo && saveUrl && (
              <Button
                variant="outline"
                size="sm"
                onClick={handleTestSave}
                disabled={isLoading}
                className="text-emerald-600 border-emerald-200 hover:bg-emerald-50"
              >
                <Save className={cn("w-4 h-4 mr-2", isLoading && "animate-spin")} />
                Test Save
              </Button>
            )}
            <SourceBadge source={isDemo ? "mock" : hasRealData ? "real" : "empty"} />
          </div>
        </div>

        {/* Configuration Status */}
        {!isDemo && (
          <div className="mt-2 flex items-center gap-2">
            <Badge
              variant="outline"
              className={cn(
                "text-xs",
                saveUrl
                  ? "bg-emerald-50 text-emerald-600 border-emerald-200"
                  : "bg-amber-50 text-amber-600 border-amber-200"
              )}
            >
              <Info className="w-3 h-3 mr-1" />
              {saveUrl ? "Save API configured" : "Save API not configured"}
            </Badge>
            <span className="text-xs text-slate-400">
              Cubox Save API is write-only. Read sync not supported.
            </span>
          </div>
        )}

        {/* Save Status Message */}
        {saveStatus && (
          <div
            className={cn(
              "mt-2 p-2 rounded text-xs",
              saveStatus.success
                ? "bg-emerald-50 text-emerald-600 border border-emerald-200"
                : "bg-rose-50 text-rose-600 border border-rose-200"
            )}
          >
            {saveStatus.message}
          </div>
        )}

        {/* Error Message */}
        {error && (
          <div className="mt-2 p-2 bg-rose-50 border border-rose-200 rounded text-xs text-rose-600">
            Error: {error}
          </div>
        )}

        {/* Filter Bar */}
        <div className="flex flex-wrap gap-2 mt-3">
          <FilterButton active={filter === "all"} onClick={() => setFilter("all")}>
            All ({stats.total})
          </FilterButton>
          <FilterButton active={filter === "uncategorized"} onClick={() => setFilter("uncategorized")}>
            Uncategorized ({stats.uncategorized})
          </FilterButton>
          <FilterButton active={filter === "with-highlights"} onClick={() => setFilter("with-highlights")}>
            With Highlights ({stats.withHighlights})
          </FilterButton>
          <FilterButton active={filter === "project-related"} onClick={() => setFilter("project-related")}>
            Project Related ({items.filter((i) => i.projectId).length})
          </FilterButton>
        </div>
      </CardHeader>

      <CardContent className="p-0">
        <ScrollArea className="h-[400px]">
          <div className="divide-y divide-slate-100">
            {filteredItems.length === 0 ? (
              <EmptyState type={isDemo ? "no-data" : "not-synced"} panelName="Reading Intake" />
            ) : (
              filteredItems.map((item) => <ReadingItemRow key={item.id} item={item} />)
            )}
          </div>
        </ScrollArea>
      </CardContent>
    </Card>
  );
}

function FilterButton({
  active,
  onClick,
  children,
}: {
  active: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <Button
      variant={active ? "secondary" : "ghost"}
      size="sm"
      className={cn("text-xs h-7", active && "bg-slate-100 text-slate-900 hover:bg-slate-200")}
      onClick={onClick}
    >
      {children}
    </Button>
  );
}

function ReadingItemRow({ item }: { item: EnrichedCuboxFile }) {
  const [expanded, setExpanded] = useState(false);
  const routing = evaluateRoutingRules(item);

  // Status icons
  const StatusIcon = item.hasUrgentHighlights
    ? AlertCircle
    : item.readingStatus === "completed"
    ? CheckCircle2
    : Clock;

  const statusColor = item.hasUrgentHighlights
    ? "text-rose-500"
    : item.readingStatus === "completed"
    ? "text-emerald-500"
    : "text-amber-500";

  return (
    <div className="p-4 hover:bg-slate-50/50 transition-colors">
      <div className="flex items-start gap-3">
        {/* Status Icon */}
        <div className="mt-0.5">
          <StatusIcon className={cn("w-4 h-4", statusColor)} />
        </div>

        {/* Content */}
        <div className="flex-1 min-w-0">
          {/* Title Row */}
          <div className="flex items-start justify-between gap-2">
            <h4 className="font-medium text-slate-900 text-sm line-clamp-2">{item.title}</h4>
            <a
              href={item.url}
              target="_blank"
              rel="noopener noreferrer"
              className="text-slate-400 hover:text-slate-600 shrink-0"
            >
              <ExternalLink className="w-4 h-4" />
            </a>
          </div>

          {/* Metadata Row */}
          <div className="flex flex-wrap items-center gap-2 mt-1.5">
            {/* Category */}
            {item.inferredCategory && (
              <Badge variant="secondary" className="text-xs bg-slate-100 text-slate-600">
                {item.inferredCategory}
              </Badge>
            )}

            {/* Folder */}
            {item.folder && (
              <span className="text-xs text-slate-500 flex items-center gap-1">
                <Folder className="w-3 h-3" />
                {item.folder}
              </span>
            )}

            {/* Highlights */}
            {item.highlightCount > 0 && (
              <span className="text-xs text-amber-600 flex items-center gap-1">
                <Lightbulb className="w-3 h-3" />
                {item.highlightCount} highlights
              </span>
            )}

            {/* Project Link */}
            {item.projectId && item.projectConfidence && item.projectConfidence >= 0.7 && (
              <Badge
                variant="outline"
                className="text-xs text-emerald-600 border-emerald-200 bg-emerald-50"
              >
                {Math.round(item.projectConfidence * 100)}% match
              </Badge>
            )}
          </div>

          {/* Suggested Action */}
          {item.suggestedAction && (
            <div className="mt-2 text-xs text-slate-600 bg-slate-50 p-2 rounded">
              💡 {item.suggestedAction}
            </div>
          )}

          {/* Routing Decision */}
          <div className="mt-2 flex items-center gap-2">
            <RoutingBadge action={routing.action} />
            {routing.autoApply ? (
              <span className="text-xs text-emerald-600">Auto-apply</span>
            ) : (
              <span className="text-xs text-amber-600">Needs review</span>
            )}
          </div>

          {/* Tags */}
          {item.tags.length > 0 && (
            <div className="flex flex-wrap gap-1 mt-2">
              {item.tags.slice(0, 3).map((tag) => (
                <span key={tag} className="text-xs text-slate-500 flex items-center gap-0.5">
                  <Tag className="w-3 h-3" />
                  {tag}
                </span>
              ))}
              {item.tags.length > 3 && (
                <span className="text-xs text-slate-400">+{item.tags.length - 3}</span>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

function RoutingBadge({ action }: { action: string }) {
  const configs: Record<string, { label: string; className: string }> = {
    "create-action": {
      label: "→ Action",
      className: "text-blue-600 bg-blue-50 border-blue-200",
    },
    "add-to-briefing": {
      label: "→ Briefing",
      className: "text-purple-600 bg-purple-50 border-purple-200",
    },
    "link-to-project": {
      label: "→ Project",
      className: "text-emerald-600 bg-emerald-50 border-emerald-200",
    },
    archive: {
      label: "Archive",
      className: "text-slate-500 bg-slate-100",
    },
    "needs-review": {
      label: "Review",
      className: "text-amber-600 bg-amber-50 border-amber-200",
    },
  };

  const config = configs[action] || configs.archive;

  return (
    <Badge variant="outline" className={cn("text-xs", config.className)}>
      {config.label}
    </Badge>
  );
}
