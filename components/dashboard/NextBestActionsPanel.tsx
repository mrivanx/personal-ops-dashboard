"use client";

import { useDashboard } from "@/lib/dashboard-context";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import {
  ArrowRight,
  AlertCircle,
  Zap,
  Target,
  Clock,
  Flame,
} from "lucide-react";

interface SuggestedAction {
  id: string;
  title: string;
  projectName: string;
  projectId: string;
  priority: "critical" | "high" | "medium";
  reason: string;
  estimatedTime?: string;
  actionItemId?: string;
}

export function NextBestActionsPanel() {
  const {
    projects,
    blockers,
    actionItems,
    timelineEvents,
    toggleActionItemStatus,
  } = useDashboard();

  // Generate next best actions based on current state
  const generateNextBestActions = (): SuggestedAction[] => {
    const actions: SuggestedAction[] = [];
    const now = new Date();

    // 1. Critical: High severity blockers
    const criticalBlockers = blockers.filter(
      (b) => !b.resolved && b.severity === "high"
    );
    criticalBlockers.forEach((blocker) => {
      const project = projects.find((p) => p.id === blocker.projectId);
      if (project) {
        actions.push({
          id: `blk-${blocker.id}`,
          title: `Resolve: ${blocker.title}`,
          projectName: project.name,
          projectId: project.id,
          priority: "critical",
          reason: blocker.suggestedNextAction || "Blocking project progress",
          estimatedTime: "30 min",
        });
      }
    });

    // 2. High priority: Due within 48 hours
    const urgentItems = actionItems.filter((item) => {
      if (item.status === "done" || !item.dueAt) return false;
      const due = new Date(item.dueAt);
      const hoursUntil = (due.getTime() - now.getTime()) / (1000 * 60 * 60);
      return hoursUntil <= 48 && hoursUntil >= 0;
    });

    urgentItems.forEach((item) => {
      const project = projects.find((p) => p.id === item.linkedProjectId);
      const due = item.dueAt ? new Date(item.dueAt) : null;
      const hoursUntil = due
        ? Math.floor((due.getTime() - now.getTime()) / (1000 * 60 * 60))
        : null;

      actions.push({
        id: `act-${item.id}`,
        title: item.title,
        projectName: project?.name || "General",
        projectId: project?.id || "",
        priority: hoursUntil && hoursUntil <= 24 ? "critical" : "high",
        reason: hoursUntil
          ? `Due in ${hoursUntil} hours`
          : "Upcoming deadline",
        estimatedTime: "15-30 min",
        actionItemId: item.id,
      });
    });

    // 3. Medium: Red projects without immediate deadlines
    const redProjects = projects.filter((p) => p.status === "red");
    redProjects.forEach((project) => {
      // Skip if already added due to blocker
      const alreadyAdded = actions.some(
        (a) => a.projectId === project.id && a.priority === "critical"
      );
      if (!alreadyAdded && project.nextAction) {
        actions.push({
          id: `proj-${project.id}`,
          title: project.nextAction,
          projectName: project.name,
          projectId: project.id,
          priority: "medium",
          reason: "Project needs attention to get back on track",
          estimatedTime: "1 hour",
        });
      }
    });

    // Sort by priority
    const priorityOrder = { critical: 0, high: 1, medium: 2 };
    return actions.sort(
      (a, b) => priorityOrder[a.priority] - priorityOrder[b.priority]
    );
  };

  const nextActions = generateNextBestActions();

  const getPriorityColor = (priority: string) => {
    switch (priority) {
      case "critical":
        return "text-rose-600 bg-rose-50 border-rose-200";
      case "high":
        return "text-amber-600 bg-amber-50 border-amber-200";
      case "medium":
        return "text-blue-600 bg-blue-50 border-blue-200";
      default:
        return "text-slate-600 bg-slate-50 border-slate-200";
    }
  };

  const getPriorityIcon = (priority: string) => {
    switch (priority) {
      case "critical":
        return Flame;
      case "high":
        return Target;
      case "medium":
        return Zap;
      default:
        return ArrowRight;
    }
  };

  const handleActionComplete = (action: SuggestedAction) => {
    if (action.actionItemId) {
      toggleActionItemStatus(action.actionItemId);
    }
  };

  return (
    <Card className="border-0 shadow-sm h-full">
      <CardHeader className="pb-3">
        <CardTitle className="text-base font-semibold flex items-center gap-2">
          <div className="w-2 h-2 rounded-full bg-emerald-500" />
          Next Best Actions
        </CardTitle>
      </CardHeader>
      <CardContent className="pt-0">
        <ScrollArea className="h-[300px] pr-4">
          <div className="space-y-3">
            {nextActions.length === 0 ? (
              <div className="text-center py-8 text-slate-400">
                <Zap className="w-12 h-12 mx-auto mb-3 opacity-50" />
                <p>No urgent actions right now</p>
                <p className="text-sm mt-1">Take a breather or plan ahead</p>
              </div>
            ) : (
              nextActions.slice(0, 6).map((action) => {
                const Icon = getPriorityIcon(action.priority);

                return (
                  <div
                    key={action.id}
                    className={`p-4 rounded-lg border ${getPriorityColor(
                      action.priority
                    )}`}
                  >
                    <div className="flex items-start gap-3">
                      {action.actionItemId && (
                        <div className="pt-0.5">
                          <Checkbox
                            id={`nba-${action.id}`}
                            onCheckedChange={() => handleActionComplete(action)}
                          />
                        </div>
                      )}
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2 mb-1">
                          <Icon className="w-4 h-4" />
                          <span className="text-xs font-medium uppercase tracking-wide opacity-70">
                            {action.priority}
                          </span>
                        </div>

                        <label
                          htmlFor={action.actionItemId ? `nba-${action.id}` : undefined}
                          className="text-sm font-medium cursor-pointer"
                        >
                          {action.title}
                        </label>

                        <p className="text-xs opacity-70 mt-1">{action.reason}</p>

                        <div className="flex items-center gap-2 mt-3">
                          <Badge variant="outline" className="text-xs font-normal">
                            {action.projectName}
                          </Badge>
                          {action.estimatedTime && (
                            <span className="text-xs opacity-60 flex items-center gap-1">
                              <Clock className="w-3 h-3" />
                              {action.estimatedTime}
                            </span>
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
