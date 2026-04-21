"use client";

import { useState, useMemo } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Button } from "@/components/ui/button";
import {
  FileText,
  Table,
  Presentation,
  Folder,
  Clock,
  Link,
  Link2,
  AlertCircle,
  File,
  Zap,
} from "lucide-react";
import { cn } from "@/lib/utils";
import type { EnrichedFeishuFile } from "@/integrations/feishu/drive/mapper";
import { enrichFeishuFile, filterFeishuFiles } from "@/integrations/feishu/drive/mapper";
import { EmptyState, SourceBadge } from "./EmptyState";
import { isDemoMode } from "@/integrations/bootstrap";

// ============================================================================
// Mock Data
// ============================================================================

const mockFeishuFiles: EnrichedFeishuFile[] = [
  {
    token: "feishu-doc-001",
    name: "TerraTact Business Plan v3",
    type: "file",
    doc_type: "doc",
    mime_type: "application/vnd.feishu.doc",
    size: 1024000,
    owner_name: "User",
    create_time: new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString(),
    modify_time: new Date(Date.now() - 2 * 60 * 60 * 1000).toISOString(), // 2 hours ago
    url: "https://www.feishu.cn/docx/feishu-doc-001",
    parent_path: "Business/TerraTact",
    revision: 8,
    inferredCategory: "business",
    suggestedAction: "🎯 Review pitch deck before investor meetings",
    projectLink: { projectId: "proj-002", confidence: 0.95, matchedBy: "name" },
    isActionable: true,
    isBriefingWorthy: true,
    updateFrequency: "high",
  },
  {
    token: "feishu-sheet-001",
    name: "Costa Rica Budget 2025",
    type: "file",
    doc_type: "sheet",
    mime_type: "application/vnd.feishu.sheet",
    size: 204800,
    owner_name: "User",
    create_time: new Date(Date.now() - 14 * 24 * 60 * 60 * 1000).toISOString(),
    modify_time: new Date(Date.now() - 1 * 24 * 60 * 60 * 1000).toISOString(),
    url: "https://www.feishu.cn/sheets/feishu-sheet-001",
    parent_path: "Travel/Costa Rica",
    revision: 5,
    inferredCategory: "travel",
    suggestedAction: "💰 Review budget planning",
    projectLink: { projectId: "proj-001", confidence: 0.92, matchedBy: "name" },
    isActionable: true,
    isBriefingWorthy: true,
    updateFrequency: "normal",
  },
  {
    token: "feishu-slide-001",
    name: "Teaching Portfolio Presentation",
    type: "file",
    doc_type: "slide",
    mime_type: "application/vnd.feishu.slide",
    size: 5120000,
    owner_name: "User",
    create_time: new Date(Date.now() - 21 * 24 * 60 * 60 * 1000).toISOString(),
    modify_time: new Date(Date.now() - 3 * 24 * 60 * 60 * 1000).toISOString(),
    url: "https://www.feishu.cn/slides/feishu-slide-001",
    parent_path: "Academic/YAU",
    revision: 12,
    inferredCategory: "academic",
    suggestedAction: "🎓 Update teaching portfolio",
    projectLink: { projectId: "proj-003", confidence: 0.88, matchedBy: "name" },
    isActionable: true,
    isBriefingWorthy: true,
    updateFrequency: "high",
  },
  {
    token: "feishu-doc-002",
    name: "Course Syllabus - Spring 2025",
    type: "file",
    doc_type: "doc",
    mime_type: "application/vnd.feishu.doc",
    size: 512000,
    owner_name: "User",
    create_time: new Date(Date.now() - 45 * 24 * 60 * 60 * 1000).toISOString(),
    modify_time: new Date(Date.now() - 6 * 60 * 60 * 1000).toISOString(), // 6 hours ago
    url: "https://www.feishu.cn/docx/feishu-doc-002",
    parent_path: "Teaching/Courses",
    revision: 15,
    inferredCategory: "teaching",
    suggestedAction: "📚 Finalize course syllabus for approval",
    projectLink: { projectId: "proj-004", confidence: 0.85, matchedBy: "name" },
    isActionable: true,
    isBriefingWorthy: true,
    updateFrequency: "high",
  },
  {
    token: "feishu-doc-003",
    name: "YAU Application Materials",
    type: "file",
    doc_type: "doc",
    mime_type: "application/vnd.feishu.doc",
    size: 1024000,
    owner_name: "User",
    create_time: new Date(Date.now() - 60 * 24 * 60 * 60 * 1000).toISOString(),
    modify_time: new Date(Date.now() - 5 * 60 * 60 * 1000).toISOString(), // 5 hours ago
    url: "https://www.feishu.cn/docx/feishu-doc-003",
    parent_path: "Academic/YAU",
    revision: 3,
    inferredCategory: "academic",
    suggestedAction: "📋 Complete application submission",
    projectLink: { projectId: "proj-003", confidence: 0.9, matchedBy: "name" },
    isActionable: true,
    isBriefingWorthy: true,
    updateFrequency: "normal",
  },
  {
    token: "feishu-doc-004",
    name: "Advisor Agreement Draft",
    type: "file",
    doc_type: "doc",
    mime_type: "application/vnd.feishu.doc",
    size: 256000,
    owner_name: "User",
    create_time: new Date(Date.now() - 10 * 24 * 60 * 60 * 1000).toISOString(),
    modify_time: new Date(Date.now() - 12 * 60 * 60 * 1000).toISOString(),
    url: "https://www.feishu.cn/docx/feishu-doc-004",
    parent_path: "Business/Contracts",
    revision: 6,
    inferredCategory: "business",
    suggestedAction: "📝 Review contract terms before signing",
    projectLink: { projectId: "proj-002", confidence: 0.7, matchedBy: "folder" },
    isActionable: true,
    isBriefingWorthy: false,
    updateFrequency: "normal",
  },
  {
    token: "feishu-sheet-002",
    name: "Personal Finance Tracker",
    type: "file",
    doc_type: "sheet",
    mime_type: "application/vnd.feishu.sheet",
    size: 102400,
    owner_name: "User",
    create_time: new Date(Date.now() - 90 * 24 * 60 * 60 * 1000).toISOString(),
    modify_time: new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString(), // 7 days ago
    url: "https://www.feishu.cn/sheets/feishu-sheet-002",
    parent_path: "Personal/Finance",
    revision: 45,
    inferredCategory: "personal",
    suggestedAction: "🔄 Document updated 45 times recently - review changes",
    projectLink: { confidence: 0.3 },
    isActionable: false,
    isBriefingWorthy: false,
    updateFrequency: "high",
  },
  {
    token: "feishu-doc-005",
    name: "Random Meeting Notes",
    type: "file",
    doc_type: "doc",
    mime_type: "application/vnd.feishu.doc",
    size: 128000,
    owner_name: "User",
    create_time: new Date(Date.now() - 5 * 24 * 60 * 60 * 1000).toISOString(),
    modify_time: new Date(Date.now() - 5 * 24 * 60 * 60 * 1000).toISOString(),
    url: "https://www.feishu.cn/docx/feishu-doc-005",
    parent_path: "Misc/Notes",
    revision: 1,
    inferredCategory: "other",
    projectLink: { confidence: 0.1 },
    isActionable: false,
    isBriefingWorthy: false,
    updateFrequency: "low",
  },
];

// ============================================================================
// Type Definitions
// ============================================================================

type DocFilter =
  | "all"
  | "recently-updated"
  | "unlinked"
  | "business"
  | "teaching"
  | "academic"
  | "ops"
  | "actionable";

interface DocumentsPanelProps {
  maxItems?: number;
}

// ============================================================================
// Helper Functions
// ============================================================================

const docTypeIcons: Record<string, React.ReactNode> = {
  doc: <FileText className="w-4 h-4" />,
  sheet: <Table className="w-4 h-4" />,
  slide: <Presentation className="w-4 h-4" />,
  mindnote: <File className="w-4 h-4" />,
  bitable: <Table className="w-4 h-4" />,
  file: <File className="w-4 h-4" />,
};

const docTypeColors: Record<string, string> = {
  doc: "bg-blue-50 text-blue-600",
  sheet: "bg-green-50 text-green-600",
  slide: "bg-amber-50 text-amber-600",
  mindnote: "bg-purple-50 text-purple-600",
  bitable: "bg-teal-50 text-teal-600",
  file: "bg-slate-50 text-slate-600",
};

const categoryColors: Record<string, string> = {
  business: "bg-emerald-50 text-emerald-600",
  travel: "bg-sky-50 text-sky-600",
  academic: "bg-violet-50 text-violet-600",
  teaching: "bg-orange-50 text-orange-600",
  ops: "bg-slate-50 text-slate-600",
  personal: "bg-pink-50 text-pink-600",
  other: "bg-gray-50 text-gray-600",
};

function formatTimeAgo(timestamp: string): string {
  const diff = Date.now() - new Date(timestamp).getTime();
  const hours = Math.floor(diff / (1000 * 60 * 60));
  const days = Math.floor(hours / 24);

  if (hours < 1) return "just now";
  if (hours === 1) return "1h ago";
  if (hours < 24) return `${hours}h ago`;
  if (days === 1) return "1d ago";
  return `${days}d ago`;
}

function formatFileSize(bytes?: number): string {
  if (!bytes) return "";
  const kb = bytes / 1024;
  if (kb < 1024) return `${Math.round(kb)}KB`;
  return `${(kb / 1024).toFixed(1)}MB`;
}

function getProjectName(projectId?: string): string {
  const projects: Record<string, string> = {
    "proj-001": "Costa Rica Trip",
    "proj-002": "TerraTact",
    "proj-003": "YAU Lecturer",
    "proj-004": "Teaching",
    "proj-005": "Personal",
  };
  return projects[projectId || ""] || "";
}

// ============================================================================
// Component
// ============================================================================

export function DocumentsPanel({ maxItems = 10 }: DocumentsPanelProps) {
  const [filter, setFilter] = useState<DocFilter>("all");
  const isDemo = isDemoMode();
  const hasRealData = !isDemo && mockFeishuFiles.length > 0;

  const filteredFiles = useMemo(() => {
    let files = [...mockFeishuFiles];

    switch (filter) {
      case "recently-updated":
        files = files.filter((f) => {
          const hours = (Date.now() - new Date(f.modify_time).getTime()) / (1000 * 60 * 60);
          return hours < 48;
        });
        break;
      case "unlinked":
        files = files.filter((f) => !f.projectLink.projectId);
        break;
      case "business":
        files = files.filter((f) => f.inferredCategory === "business");
        break;
      case "teaching":
        files = files.filter((f) => f.inferredCategory === "teaching");
        break;
      case "academic":
        files = files.filter((f) => f.inferredCategory === "academic");
        break;
      case "ops":
        files = files.filter((f) => f.inferredCategory === "ops");
        break;
      case "actionable":
        files = files.filter((f) => f.isActionable);
        break;
    }

    return files.slice(0, maxItems);
  }, [filter, maxItems]);

  const stats = useMemo(() => {
    const actionable = mockFeishuFiles.filter((f) => f.isActionable).length;
    const linked = mockFeishuFiles.filter((f) => f.projectLink.projectId).length;
    const recent = mockFeishuFiles.filter((f) => {
      const hours = (Date.now() - new Date(f.modify_time).getTime()) / (1000 * 60 * 60);
      return hours < 24;
    }).length;
    return { actionable, linked, recent };
  }, []);

  const filterButtons: { key: DocFilter; label: string }[] = [
    { key: "all", label: "All" },
    { key: "recently-updated", label: "Recent" },
    { key: "unlinked", label: "Unlinked" },
    { key: "actionable", label: "Actionable" },
  ];

  const categoryButtons: { key: DocFilter; label: string }[] = [
    { key: "business", label: "Business" },
    { key: "academic", label: "Academic" },
    { key: "teaching", label: "Teaching" },
    { key: "ops", label: "Ops" },
  ];

  return (
    <Card className="border-0 shadow-sm">
      <CardHeader className="pb-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-lg bg-emerald-500 flex items-center justify-center">
              <FileText className="w-4 h-4 text-white" />
            </div>
            <div>
              <CardTitle className="text-base font-semibold">Documents</CardTitle>
              <p className="text-xs text-slate-500">
                {stats.recent} recent, {stats.actionable} actionable, {stats.linked} linked
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <SourceBadge source={isDemo ? "mock" : hasRealData ? "real" : "empty"} />
            <Badge variant="outline" className="text-xs font-normal">
              Feishu Drive
            </Badge>
          </div>
        </div>
      </CardHeader>

      <CardContent className="pt-0">
        {/* Filter Tabs */}
        <div className="flex flex-wrap gap-1 mb-4">
          {filterButtons.map((btn) => (
            <Button
              key={btn.key}
              variant={filter === btn.key ? "secondary" : "ghost"}
              size="sm"
              className={cn(
                "text-xs h-7",
                filter === btn.key && "bg-slate-100 text-slate-900"
              )}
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
              className={cn(
                "text-xs h-7",
                filter === btn.key && "bg-slate-100 text-slate-900"
              )}
              onClick={() => setFilter(btn.key)}
            >
              {btn.label}
            </Button>
          ))}
        </div>

        {/* Documents List */}
        <ScrollArea className="h-[360px] pr-4">
          <div className="space-y-3">
            {filteredFiles.length === 0 ? (
              <EmptyState
                type={isDemo ? "no-data" : "not-synced"}
                panelName="Documents"
              />
            ) : (
              filteredFiles.map((file) => {
                const docType = file.doc_type || "file";
                const hasProject = !!file.projectLink.projectId;
                const isHighConfidence = file.projectLink.confidence >= 0.8;

                return (
                  <div
                    key={file.token}
                    className={cn(
                      "p-3 rounded-lg border transition-all cursor-pointer",
                      "hover:border-slate-300 hover:shadow-sm",
                      file.isActionable ? "border-amber-200 bg-amber-50/20" : "border-slate-200 bg-white",
                      file.revision && file.revision > 10 && "border-blue-200"
                    )}
                  >
                    {/* Header Row */}
                    <div className="flex items-start justify-between gap-2 mb-2">
                      <div className="flex items-center gap-2 flex-1 min-w-0">
                        <div
                          className={cn(
                            "w-8 h-8 rounded flex items-center justify-center shrink-0",
                            docTypeColors[docType] || "bg-slate-50 text-slate-600"
                          )}
                        >
                          {docTypeIcons[docType] || docTypeIcons.file}
                        </div>
                        <div className="min-w-0">
                          <span className="text-sm font-medium text-slate-900 truncate block">
                            {file.name}
                          </span>
                          <span className="text-xs text-slate-400">
                            {formatFileSize(file.size)}
                          </span>
                        </div>
                      </div>
                      <span className="text-xs text-slate-400 shrink-0">
                        {formatTimeAgo(file.modify_time)}
                      </span>
                    </div>

                    {/* Metadata Row */}
                    <div className="flex items-center gap-2 pl-10 flex-wrap">
                      {/* Doc Type */}
                      <Badge variant="secondary" className="text-xs font-normal capitalize">
                        {docType}
                      </Badge>

                      {/* Category */}
                      <Badge
                        variant="outline"
                        className={cn("text-xs font-normal", categoryColors[file.inferredCategory])}
                      >
                        <span className="capitalize">{file.inferredCategory}</span>
                      </Badge>

                      {/* Project Link */}
                      {hasProject ? (
                        <Badge
                          variant="outline"
                          className={cn(
                            "text-xs font-normal",
                            isHighConfidence
                              ? "border-emerald-200 text-emerald-700 bg-emerald-50"
                              : "border-amber-200 text-amber-700 bg-amber-50"
                          )}
                        >
                          <span className="flex items-center gap-1">
                            <Link2 className="w-3 h-3" />
                            {getProjectName(file.projectLink.projectId)}
                          </span>
                        </Badge>
                      ) : (
                        <Badge
                          variant="outline"
                          className="text-xs font-normal border-slate-200 text-slate-400"
                        >
                          <span className="flex items-center gap-1">
                            <Link className="w-3 h-3" />
                            Unlinked
                          </span>
                        </Badge>
                      )}

                      {/* Revision indicator */}
                      {file.revision && file.revision > 5 && (
                        <Badge
                          variant="outline"
                          className="text-xs font-normal border-blue-200 text-blue-600"
                        >
                          v{file.revision}
                        </Badge>
                      )}

                      {/* Actionable indicator */}
                      {file.isActionable && (
                        <Badge
                          className="text-xs font-normal bg-amber-100 text-amber-700"
                        >
                          <span className="flex items-center gap-1">
                            <Zap className="w-3 h-3" />
                            Action
                          </span>
                        </Badge>
                      )}
                    </div>

                    {/* Suggested Action */}
                    {file.suggestedAction && (
                      <div className="mt-2 pl-10 flex items-center gap-2">
                        <AlertCircle className="w-3 h-3 text-amber-500" />
                        <span className="text-xs text-amber-700">{file.suggestedAction}</span>
                      </div>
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
              Showing {filteredFiles.length} of {mockFeishuFiles.length} documents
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
              <span className="flex items-center gap-1">
                <span className="w-2 h-2 rounded-full bg-blue-500" />
                High Activity
              </span>
            </div>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
