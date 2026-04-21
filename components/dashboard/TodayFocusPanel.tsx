"use client";

import { ActionItem } from "@/types/dashboard";
import { useDashboard } from "@/lib/dashboard-context";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Checkbox } from "@/components/ui/checkbox";
import { getPriorityIndicator } from "@/lib/dashboard-status";
import { EmptyState, SourceBadge } from "./EmptyState";
import { isDemoMode } from "@/integrations/bootstrap";
import {
  Calendar,
  CheckCircle2,
  Circle,
  Clock,
  FileText,
  AlertCircle,
  BookOpen,
} from "lucide-react";

interface TodayFocusPanelProps {
  actionItems: ActionItem[];
}

const sourceIcons = {
  calendar: Calendar,
  task: CheckCircle2,
  project: Circle,
  trip: Clock,
  file: FileText,
  cubox: BookOpen,
  manual: AlertCircle,
};

const sourceLabels = {
  calendar: "Calendar",
  task: "Task",
  project: "Project",
  trip: "Trip",
  file: "File",
  cubox: "Reading",
  manual: "Manual",
};

export function TodayFocusPanel({ actionItems }: TodayFocusPanelProps) {
  const { toggleActionItemStatus } = useDashboard();

  const sortedItems = [...actionItems].sort((a, b) => a.priority - b.priority);

  const isDemo = isDemoMode();
  const hasRealData = actionItems.length > 0 && !isDemo;

  return (
    <Card className="border-0 shadow-sm h-full">
      <CardHeader className="pb-3">
        <div className="flex items-center justify-between">
          <CardTitle className="text-base font-semibold flex items-center gap-2">
            <div className="w-2 h-2 rounded-full bg-blue-500" />
            Today Focus
          </CardTitle>
          <SourceBadge source={isDemo ? "mock" : hasRealData ? "real" : "empty"} />
        </div>
      </CardHeader>
      <CardContent className="pt-0">
        <ScrollArea className="h-[300px] pr-4">
          <div className="space-y-3">
            {sortedItems.length === 0 ? (
              <EmptyState
                type={isDemo ? "no-data" : "not-synced"}
                panelName="Today Focus"
              />
            ) : (
              sortedItems.map((item) => {
                const Icon = sourceIcons[item.source as keyof typeof sourceIcons] || Circle;
                const isBlocked = item.status === "blocked";
                const isDone = item.status === "done";

                return (
                  <div
                    key={item.id}
                    className={`p-3 rounded-lg border transition-all ${
                      isDone
                        ? "border-slate-200 bg-slate-50/50"
                        : isBlocked
                        ? "border-rose-200 bg-rose-50/50"
                        : "border-slate-200 bg-white hover:border-slate-300"
                    }`}
                  >
                    <div className="flex items-start gap-3">
                      <div className="pt-0.5">
                        <Checkbox
                          id={`action-${item.id}`}
                          checked={isDone}
                          onCheckedChange={() => toggleActionItemStatus(item.id)}
                          disabled={isBlocked}
                          className={isBlocked ? "opacity-50" : ""}
                        />
                      </div>

                      <div className="flex-1 min-w-0">
                        <div className="flex items-start justify-between gap-2">
                          <label
                            htmlFor={`action-${item.id}`}
                            className={`text-sm font-medium cursor-pointer ${
                              isDone
                                ? "text-slate-400 line-through"
                                : isBlocked
                                ? "text-rose-900"
                                : "text-slate-900"
                            }`}
                          >
                            {item.title}
                          </label>
                          {isBlocked && (
                            <Badge
                              variant="outline"
                              className="text-xs border-rose-200 text-rose-600 shrink-0"
                            >
                              Blocked
                            </Badge>
                          )}
                        </div>

                        {item.note && !isDone && (
                          <p className="text-xs text-slate-500 mt-1">
                            {item.note}
                          </p>
                        )}

                        <div className="flex items-center gap-2 mt-2">
                          {!isDone && (
                            <>
                              <Badge
                                variant="secondary"
                                className="text-xs font-normal"
                              >
                                {sourceLabels[item.source as keyof typeof sourceLabels] || item.source}
                              </Badge>
                              <div
                                className={`text-xs ${getPriorityIndicator(
                                  item.priority
                                )}`}
                              >
                                P{item.priority}
                              </div>
                            </>
                          )}
                          {isDone && (
                            <span className="text-xs text-slate-400">Completed</span>
                          )}
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </ScrollArea>
      </CardContent>
    </Card>
  );
}
