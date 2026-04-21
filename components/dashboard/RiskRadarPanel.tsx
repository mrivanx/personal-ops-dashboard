"use client";

import { useDashboard } from "@/lib/dashboard-context";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import { getStatusColor, getSeverityColor } from "@/lib/dashboard-status";
import {
  AlertCircle,
  AlertTriangle,
  Clock,
  Calendar,
  Flame,
  Target,
  ChevronRight,
} from "lucide-react";

interface RiskItem {
  id: string;
  type: "project" | "blocker" | "event";
  title: string;
  projectName: string;
  severity: "critical" | "high" | "medium";
  description: string;
  dueAt?: string;
  action?: string;
}

export function RiskRadarPanel() {
  const { projects, blockers, timelineEvents } = useDashboard();

  // Generate risk radar items
  const generateRiskItems = (): RiskItem[] => {
    const risks: RiskItem[] = [];
    const now = new Date();
    const cutoffHours = 72; // 3 days

    // 1. Red projects
    const redProjects = projects.filter((p) => p.status === "red");
    redProjects.forEach((project) => {
      risks.push({
        id: `proj-${project.id}`,
        type: "project",
        title: project.name,
        projectName: project.name,
        severity: "critical",
        description: project.summary,
        action: project.nextAction,
      });
    });

    // 2. High severity blockers
    const highSeverityBlockers = blockers.filter(
      (b) => !b.resolved && b.severity === "high"
    );
    highSeverityBlockers.forEach((blocker) => {
      const project = projects.find((p) => p.id === blocker.projectId);
      risks.push({
        id: `blk-${blocker.id}`,
        type: "blocker",
        title: blocker.title,
        projectName: project?.name || "Unknown",
        severity: "critical",
        description: blocker.suggestedNextAction || "Needs immediate attention",
        dueAt: blocker.dueAt,
      });
    });

    // 3. Events due within 72 hours
    const upcomingCriticalEvents = timelineEvents.filter((event) => {
      const eventTime = new Date(event.startAt).getTime();
      const hoursUntil = (eventTime - now.getTime()) / (1000 * 60 * 60);
      return hoursUntil >= 0 && hoursUntil <= cutoffHours;
    });

    upcomingCriticalEvents.forEach((event) => {
      const project = event.linkedProjectId
        ? projects.find((p) => p.id === event.linkedProjectId)
        : null;
      const hoursUntil = Math.floor(
        (new Date(event.startAt).getTime() - now.getTime()) / (1000 * 60 * 60)
      );

      risks.push({
        id: `evt-${event.id}`,
        type: "event",
        title: event.title,
        projectName: project?.name || "General",
        severity: event.critical ? "critical" : hoursUntil <= 24 ? "high" : "medium",
        description:
          hoursUntil < 24
            ? `Due in ${hoursUntil} hours`
            : `Due in ${Math.floor(hoursUntil / 24)} days`,
        dueAt: event.startAt,
      });
    });

    // Sort by severity
    const severityOrder = { critical: 0, high: 1, medium: 2 };
    return risks.sort((a, b) => severityOrder[a.severity] - severityOrder[b.severity]);
  };

  const riskItems = generateRiskItems();

  const getRiskIcon = (type: string, severity: string) => {
    if (severity === "critical") return Flame;
    if (type === "blocker") return AlertCircle;
    if (type === "project") return Target;
    return Clock;
  };

  const getRiskColor = (severity: string) => {
    switch (severity) {
      case "critical":
        return "bg-rose-500 text-white border-rose-600";
      case "high":
        return "bg-amber-500 text-white border-amber-600";
      case "medium":
        return "bg-orange-400 text-white border-orange-500";
      default:
        return "bg-slate-400 text-white border-slate-500";
    }
  };

  const formatDueTime = (dateStr?: string) => {
    if (!dateStr) return null;
    const date = new Date(dateStr);
    const now = new Date();
    const hoursUntil = (date.getTime() - now.getTime()) / (1000 * 60 * 60);

    if (hoursUntil < 0) return "Overdue";
    if (hoursUntil < 1) return "Due now";
    if (hoursUntil < 24) return `Due in ${Math.floor(hoursUntil)}h`;
    return `Due in ${Math.floor(hoursUntil / 24)}d`;
  };

  return (
    <Card className="border-0 shadow-sm h-full bg-gradient-to-br from-slate-50 to-white">
      <CardHeader className="pb-3">
        <CardTitle className="text-base font-semibold flex items-center gap-2">
          <div className="w-2 h-2 rounded-full bg-rose-500" />
          Risk Radar
          <span className="text-slate-400 font-normal">({riskItems.length} items)</span>
        </CardTitle>
      </CardHeader>
      <CardContent className="pt-0">
        <ScrollArea className="h-[300px] pr-4">
          <div className="space-y-2">
            {riskItems.length === 0 ? (
              <div className="text-center py-8 text-slate-400">
                <Target className="w-12 h-12 mx-auto mb-3 opacity-50" />
                <p>No immediate risks detected</p>
                <p className="text-sm mt-1">72-hour window is clear</p>
              </div>
            ) : (
              riskItems.map((risk) => {
                const Icon = getRiskIcon(risk.type, risk.severity);
                const dueText = formatDueTime(risk.dueAt);

                return (
                  <div
                    key={risk.id}
                    className={`p-3 rounded-lg border-l-4 ${getRiskColor(
                      risk.severity
                    ).replace("text-white", "border-current")} bg-white shadow-sm hover:shadow-md transition-shadow`}
                  >
                    <div className="flex items-start gap-3">
                      <div
                        className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 ${getRiskColor(
                          risk.severity
                        )}`}
                      >
                        <Icon className="w-4 h-4" />
                      </div>

                      <div className="flex-1 min-w-0">
                        <div className="flex items-center justify-between gap-2">
                          <p className="text-sm font-semibold text-slate-900 truncate">
                            {risk.title}
                          </p>
                          {dueText && (
                            <Badge
                              variant="outline"
                              className={`text-xs shrink-0 ${
                                risk.severity === "critical"
                                  ? "border-rose-200 text-rose-600"
                                  : "border-slate-200 text-slate-500"
                              }`}
                            >
                              {dueText}
                            </Badge>
                          )}
                        </div>

                        <p className="text-xs text-slate-500 mt-1">
                          {risk.description}
                        </p>

                        <div className="flex items-center gap-2 mt-2">
                          <Badge
                            variant="secondary"
                            className="text-xs font-normal"
                          >
                            {risk.projectName}
                          </Badge>
                          <span className="text-xs text-slate-400 uppercase">
                            {risk.type}
                          </span>
                        </div>

                        {risk.action && (
                          <div className="mt-2 p-2 bg-slate-50 rounded text-xs text-slate-600 flex items-center gap-1">
                            <ChevronRight className="w-3 h-3" />
                            {risk.action}
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </ScrollArea>

        {/* Legend */}
        {riskItems.length > 0 && (
          <div className="mt-4 pt-3 border-t border-slate-200 flex items-center gap-4 text-xs">
            <div className="flex items-center gap-1">
              <div className="w-2 h-2 rounded-full bg-rose-500" />
              <span className="text-slate-500">Critical</span>
            </div>
            <div className="flex items-center gap-1">
              <div className="w-2 h-2 rounded-full bg-amber-500" />
              <span className="text-slate-500">High</span>
            </div>
            <div className="flex items-center gap-1">
              <div className="w-2 h-2 rounded-full bg-orange-400" />
              <span className="text-slate-500">Medium</span>
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
