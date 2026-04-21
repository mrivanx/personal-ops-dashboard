"use client";

import { useDashboard } from "@/lib/dashboard-context";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import {
  FileText,
  Image,
  FileSpreadsheet,
  File,
  FileImage,
  ArrowRight,
  Clock,
} from "lucide-react";

const fileTypeIcons = {
  pdf: FileText,
  image: Image,
  doc: FileText,
  sheet: FileSpreadsheet,
  slide: FileImage,
  other: File,
};

const fileTypeColors = {
  pdf: "text-rose-500 bg-rose-50",
  image: "text-purple-500 bg-purple-50",
  doc: "text-blue-500 bg-blue-50",
  sheet: "text-emerald-500 bg-emerald-50",
  slide: "text-orange-500 bg-orange-50",
  other: "text-slate-500 bg-slate-50",
};

export function RecentFilesPanel() {
  const { files, projects } = useDashboard();

  const getProjectName = (projectId?: string) => {
    if (!projectId) return "Unassigned";
    const project = projects.find((p) => p.id === projectId);
    return project?.name || "Unknown";
  };

  const formatUploadTime = (dateStr: string) => {
    const date = new Date(dateStr);
    const now = new Date();
    const hoursDiff = (now.getTime() - date.getTime()) / (1000 * 60 * 60);

    if (hoursDiff < 1) return "Just now";
    if (hoursDiff < 24) return `${Math.floor(hoursDiff)}h ago`;
    const daysDiff = Math.floor(hoursDiff / 24);
    if (daysDiff === 1) return "Yesterday";
    return `${daysDiff} days ago`;
  };

  // Sort by upload date (newest first)
  const sortedFiles = [...files].sort(
    (a, b) => new Date(b.uploadedAt).getTime() - new Date(a.uploadedAt).getTime()
  );

  return (
    <Card className="border-0 shadow-sm h-full">
      <CardHeader className="pb-3">
        <CardTitle className="text-base font-semibold flex items-center gap-2">
          <div className="w-2 h-2 rounded-full bg-blue-500" />
          Recent Files ({files.length})
        </CardTitle>
      </CardHeader>
      <CardContent className="pt-0">
        <ScrollArea className="h-[300px] pr-4">
          <div className="space-y-3">
            {sortedFiles.map((file) => {
              const Icon = fileTypeIcons[file.type];

              return (
                <div
                  key={file.id}
                  className="flex items-start gap-3 p-3 rounded-lg border border-slate-200 hover:border-slate-300 hover:bg-slate-50/50 transition-colors cursor-pointer"
                >
                  <div
                    className={`w-10 h-10 rounded-lg flex items-center justify-center shrink-0 ${
                      fileTypeColors[file.type].split(" ")[1]
                    }`}
                  >
                    <Icon
                      className={`w-5 h-5 ${
                        fileTypeColors[file.type].split(" ")[0]
                      }`}
                    />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium text-slate-900 truncate">
                      {file.name}
                    </p>
                    <div className="flex items-center gap-2 mt-1">
                      <span className="text-xs text-slate-500 flex items-center gap-1">
                        <Clock className="w-3 h-3" />
                        {formatUploadTime(file.uploadedAt)}
                      </span>
                      <span className="text-slate-300">•</span>
                      <Badge
                        variant="outline"
                        className="text-xs font-normal text-slate-500"
                      >
                        {getProjectName(file.linkedProjectId)}
                      </Badge>
                    </div>
                    {file.suggestedAction && (
                      <div className="mt-2 flex items-center gap-1 text-xs text-blue-600">
                        <ArrowRight className="w-3 h-3" />
                        <span>{file.suggestedAction}</span>
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </ScrollArea>
      </CardContent>
    </Card>
  );
}
