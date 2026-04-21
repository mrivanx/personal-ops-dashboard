"use client";

import { useDashboard } from "@/lib/dashboard-context";
import { Project } from "@/types/dashboard";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Checkbox } from "@/components/ui/checkbox";
import { getSeverityColor } from "@/lib/dashboard-status";
import { EmptyState, SourceBadge } from "./EmptyState";
import { isDemoMode } from "@/integrations/bootstrap";
import {
  AlertCircle,
  AlertTriangle,
  ArrowRight,
  Clock,
  RotateCcw,
} from "lucide-react";

const severityIcons = {
  low: Clock,
  medium: AlertTriangle,
  high: AlertCircle,
};

const severityLabels = {
  low: "Low",
  medium: "Medium",
  high: "High",
};

export function BlockersPanel() {
  const {
    projects,
    blockers,
    resolveBlocker,
    unresolveBlocker,
  } = useDashboard();

  const isDemo = isDemoMode();
  const activeBlockers = blockers.filter((b) => !b.resolved);
  const hasRealData = activeBlockers.length > 0 && !isDemo;

  const getProjectName = (projectId: string) => {
    const project = projects.find((p) => p.id === projectId);
    return project?.name || "Unknown Project";
  };

  const formatDueDate = (dateStr?: string) => {
    if (!dateStr) return "No due date";
    const date = new Date(dateStr);
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const dueDate = new Date(date);
    dueDate.setHours(0, 0, 0, 0);

    const daysDiff = Math.floor(
      (dueDate.getTime() - today.getTime()) / (1000 * 60 * 60 * 24)
    );

    if (daysDiff < 0) return `${Math.abs(daysDiff)} days overdue`;
    if (daysDiff === 0) return "Due today";
    if (daysDiff === 1) return "Due tomorrow";
    return `Due in ${daysDiff} days`;
  };

  const resolvedBlockers = blockers.filter((b) => b.resolved);

  // Sort by severity (high first), then by due date
  const sortedBlockers = [...activeBlockers].sort((a, b) => {
    const severityOrder = { high: 0, medium: 1, low: 2 };
    if (severityOrder[a.severity] !== severityOrder[b.severity]) {
      return severityOrder[a.severity] - severityOrder[b.severity];
    }
    if (!a.dueAt) return 1;
    if (!b.dueAt) return -1;
    return new Date(a.dueAt).getTime() - new Date(b.dueAt).getTime();
  });

  return (
    <Card className="border-0 shadow-sm h-full">
      <CardHeader className="pb-3">
        <div className="flex items-center justify-between">
          <CardTitle className="text-base font-semibold flex items-center gap-2">
            <div className="w-2 h-2 rounded-full bg-rose-500" />
            Blockers ({activeBlockers.length})
          </CardTitle>
          <SourceBadge source={isDemo ? "mock" : hasRealData ? "real" : "empty"} />
        </div>
      </CardHeader>
      <CardContent className="pt-0">
        <ScrollArea className="h-[300px] pr-4">
          <div className="space-y-3">
            {sortedBlockers.length === 0 ? (
              <EmptyState
                type={isDemo ? "no-data" : "not-synced"}
                panelName="Blockers"
              />
            ) : (
              sortedBlockers.map((blocker) => {
                const Icon = severityIcons[blocker.severity];

                return (
                  <div
                    key={blocker.id}
                    className="p-3 rounded-lg border border-rose-100 bg-rose-50/30"
                  >
                    <div className="flex items-start gap-3">
                      <div className="pt-0.5">
                        <Checkbox
                          id={`panel-blocker-${blocker.id}`}
                          checked={false}
                          onCheckedChange={() => resolveBlocker(blocker.id)}
                          className="border-rose-300"
                        />
                      </div>

                      <div className="flex-1 min-w-0">
                        <div className="flex items-center justify-between gap-2">
                          <label
                            htmlFor={`panel-blocker-${blocker.id}`}
                            className="text-sm font-medium text-slate-900 cursor-pointer"
                          >
                            {blocker.title}
                          </label>
                          <Badge
                            variant="outline"
                            className={`text-xs shrink-0 ${getSeverityColor(
                              blocker.severity
                            )}`}
                          >
                            {severityLabels[blocker.severity]}
                          </Badge>
                        </div>

                        <div className="flex items-center gap-2 mt-1">
                          <Badge
                            variant="outline"
                            className="text-xs font-normal text-slate-500"
                          >
                            {getProjectName(blocker.projectId)}
                          </Badge>
                          {blocker.dueAt && (
                            <span
                              className={`text-xs ${
                                new Date(blocker.dueAt) < new Date()
                                  ? "text-rose-600 font-medium"
                                  : "text-slate-500"
                              }`}
                            >
                              {formatDueDate(blocker.dueAt)}
                            </span>
                          )}
                        </div>

                        {blocker.suggestedNextAction && (
                          <div className="mt-2 p-2 bg-white/70 rounded border border-rose-100">
                            <div className="flex items-start gap-1">
                              <ArrowRight className="w-3 h-3 text-blue-500 mt-0.5 shrink-0" />
                              <p className="text-xs text-slate-700">
                                {blocker.suggestedNextAction}
                              </p>
                            </div>
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })
            )}

            {/* Resolved Blockers */}
            {resolvedBlockers.length > 0 && (
              <>
                <div className="pt-4 border-t border-slate-200 mt-4">
                  <p className="text-xs font-medium text-slate-400 mb-3 flex items-center gap-1">
                    <RotateCcw className="w-3 h-3" />
                    Resolved ({resolvedBlockers.length})
                  </p>

                  <div className="space-y-2">
                    {resolvedBlockers.slice(0, 3).map((blocker) => (
                      <div
                        key={blocker.id}
                        className="p-2 bg-slate-50 rounded border border-slate-200 opacity-60"
                      >
                        <div className="flex items-start gap-2">
                          <Checkbox
                            id={`resolved-${blocker.id}`}
                            checked={true}
                            onCheckedChange={() => unresolveBlocker(blocker.id)}
                            className="mt-0.5"
                          />
                          <div className="flex-1">
                            <label
                              htmlFor={`resolved-${blocker.id}`}
                              className="text-sm text-slate-500 line-through cursor-pointer"
                            >
                              {blocker.title}
                            </label>
                            <p className="text-xs text-slate-400 mt-0.5">
                              {getProjectName(blocker.projectId)}
                            </p>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </>
            )}
          </div>
        </ScrollArea>
      </CardContent>
    </Card>
  );
}
