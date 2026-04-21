"use client";

import { useState } from "react";
import { useDashboard } from "@/lib/dashboard-context";
import { Project } from "@/types/dashboard";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetDescription,
} from "@/components/ui/sheet";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Checkbox } from "@/components/ui/checkbox";
import {
  getStatusColor,
  getStatusBgColor,
  statusLabels,
  getSeverityColor,
} from "@/lib/dashboard-status";
import {
  openNoteInObsidian,
  createNoteInObsidian,
} from "@/integrations/obsidian/uri";
import {
  generateProjectSummaryTemplate,
  generateProjectNoteTitle,
} from "@/integrations/obsidian/templates";
import {
  AlertCircle,
  AlertTriangle,
  ArrowRight,
  Calendar,
  Clock,
  FileText,
  Briefcase,
  GraduationCap,
  Plane,
  Settings,
  User,
  CheckCircle2,
  X,
  ExternalLink,
  FileText as FileTextIcon,
  Plus,
} from "lucide-react";

interface ProjectDetailsDrawerProps {
  project: Project | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

const projectTypeIcons = {
  travel: Plane,
  business: Briefcase,
  teaching: GraduationCap,
  application: GraduationCap,
  operations: Settings,
  personal: User,
};

const eventTypeLabels = {
  meeting: "Meeting",
  deadline: "Deadline",
  payment: "Payment",
  trip: "Travel",
  submission: "Submission",
  reminder: "Reminder",
};

export function ProjectDetailsDrawer({
  project,
  open,
  onOpenChange,
}: ProjectDetailsDrawerProps) {
  const {
    getProjectBlockers,
    getProjectTimelineEvents,
    getProjectFiles,
    getProjectActionItems,
    resolveBlocker,
    unresolveBlocker,
    projects,
  } = useDashboard();
  const [obsidianAction, setObsidianAction] = useState<string | null>(null);

  if (!project) return null;

  const Icon = projectTypeIcons[project.type];
  const blockers = getProjectBlockers(project.id);
  const timelineEvents = getProjectTimelineEvents(project.id);
  const files = getProjectFiles(project.id);
  const actionItems = getProjectActionItems(project.id);

  const activeBlockers = blockers.filter((b) => !b.resolved);
  const resolvedBlockers = blockers.filter((b) => b.resolved);

  // Obsidian Actions
  const handleOpenInObsidian = () => {
    // Try to open project note with same name
    const notePath = `Projects/${project.name.replace(/[^a-zA-Z0-9\s-]/g, "").trim()}`;
    const uri = openNoteInObsidian(notePath);
    window.location.href = uri;
    setObsidianAction("open");
    setTimeout(() => setObsidianAction(null), 2000);
  };

  const handleCreateProjectNote = () => {
    const content = generateProjectSummaryTemplate({
      projectName: project.name,
      projectType: project.type,
      status: project.status,
      stage: project.stage,
      summary: project.summary,
      nextAction: project.nextAction,
      activeBlockers: activeBlockers.map(b => ({ title: b.title, severity: b.severity, dueAt: b.dueAt })),
      upcomingEvents: timelineEvents.slice(0, 5).map(e => ({ title: e.title, type: e.type, startAt: e.startAt })),
      actionItems: actionItems.slice(0, 10).map(a => ({ title: a.title, priority: a.priority, dueAt: a.dueAt })),
    });

    const noteTitle = generateProjectNoteTitle(project.name, "summary");
    const uri = createNoteInObsidian(noteTitle, content);
    window.location.href = uri;
    setObsidianAction("create");
    setTimeout(() => setObsidianAction(null), 2000);
  };

  const formatDate = (dateStr: string) => {
    return new Date(dateStr).toLocaleDateString("en-US", {
      month: "short",
      day: "numeric",
      year: "numeric",
    });
  };

  const formatEventDate = (dateStr: string) => {
    const date = new Date(dateStr);
    const hasTime = dateStr.includes("T");
    if (hasTime) {
      return date.toLocaleString("en-US", {
        month: "short",
        day: "numeric",
        hour: "numeric",
        minute: "2-digit",
        hour12: true,
      });
    }
    return date.toLocaleDateString("en-US", {
      month: "short",
      day: "numeric",
    });
  };

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent className="w-full sm:max-w-xl overflow-hidden p-0">
        <div className="flex flex-col h-full">
          {/* Header */}
          <div className={`p-6 border-b ${getStatusBgColor(project.status)}`}>
            <SheetHeader>
              <div className="flex items-start gap-3">
                <div className="w-10 h-10 rounded-xl bg-white/80 flex items-center justify-center">
                  <Icon className="w-5 h-5 text-slate-700" />
                </div>
                <div className="flex-1">
                  <SheetTitle className="text-xl">{project.name}</SheetTitle>
                  <SheetDescription className="mt-1">
                    {project.type.charAt(0).toUpperCase() + project.type.slice(1)}
                  </SheetDescription>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2 mt-4">
                <Badge
                  className={`${getStatusColor(
                    project.status
                  )} text-white border-0`}
                >
                  {statusLabels[project.status]}
                </Badge>
                <Badge variant="outline">{project.stage}</Badge>
                {project.tags.map((tag) => (
                  <Badge
                    key={tag}
                    variant="secondary"
                    className="text-xs font-normal"
                  >
                    #{tag}
                  </Badge>
                ))}
              </div>
            </SheetHeader>
          </div>

          <ScrollArea className="flex-1 p-6">
            {/* Obsidian Actions */}
            <div className="flex gap-2 mb-4">
              <Button
                variant="outline"
                size="sm"
                className="flex-1 h-8 text-xs"
                onClick={handleOpenInObsidian}
              >
                <ExternalLink className="w-3 h-3 mr-1" />
                {obsidianAction === "open" ? "Opening..." : "Open Note"}
              </Button>
              <Button
                variant="outline"
                size="sm"
                className="flex-1 h-8 text-xs"
                onClick={handleCreateProjectNote}
              >
                <Plus className="w-3 h-3 mr-1" />
                {obsidianAction === "create" ? "Creating..." : "Create Note"}
              </Button>
            </div>

            {/* Summary Section */}
            <div className="mb-6">
              <h3 className="text-sm font-semibold text-slate-900 mb-2">
                Summary
              </h3>
              <p className="text-sm text-slate-600 leading-relaxed">
                {project.summary}
              </p>
            </div>

            {/* Next Action */}
            {project.nextAction && (
              <div className="mb-6 p-4 bg-blue-50 rounded-lg border border-blue-100">
                <h3 className="text-sm font-semibold text-blue-900 mb-2 flex items-center gap-2">
                  <ArrowRight className="w-4 h-4" />
                  Next Action
                </h3>
                <p className="text-sm text-blue-800">{project.nextAction}</p>
              </div>
            )}

            {/* Active Action Items */}
            {actionItems.length > 0 && (
              <>
                <Separator className="my-4" />
                <div className="mb-6">
                  <h3 className="text-sm font-semibold text-slate-900 mb-3 flex items-center gap-2">
                    <CheckCircle2 className="w-4 h-4" />
                    Active Tasks ({actionItems.length})
                  </h3>
                  <div className="space-y-2">
                    {actionItems.map((item) => (
                      <div
                        key={item.id}
                        className="p-3 bg-slate-50 rounded-lg text-sm"
                      >
                        <p className="font-medium text-slate-900">{item.title}</p>
                        {item.dueAt && (
                          <p className="text-xs text-slate-500 mt-1 flex items-center gap-1">
                            <Calendar className="w-3 h-3" />
                            Due {formatDate(item.dueAt)}
                          </p>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              </>
            )}

            {/* Blockers Section */}
            <Separator className="my-4" />
            <div className="mb-6">
              <h3 className="text-sm font-semibold text-slate-900 mb-3 flex items-center gap-2">
                <AlertCircle className="w-4 h-4 text-rose-500" />
                Blockers
                <span className="text-slate-500 font-normal">
                  ({activeBlockers.length} active, {resolvedBlockers.length}{" "}
                  resolved)
                </span>
              </h3>

              {activeBlockers.length === 0 && resolvedBlockers.length === 0 ? (
                <p className="text-sm text-slate-500">No blockers for this project.</p>
              ) : (
                <div className="space-y-2">
                  {activeBlockers.map((blocker) => (
                    <div
                      key={blocker.id}
                      className="p-3 bg-rose-50 rounded-lg border border-rose-100"
                    >
                      <div className="flex items-start gap-3">
                        <Checkbox
                          id={`blocker-${blocker.id}`}
                          checked={false}
                          onCheckedChange={() => resolveBlocker(blocker.id)}
                          className="mt-0.5"
                        />
                        <div className="flex-1">
                          <label
                            htmlFor={`blocker-${blocker.id}`}
                            className="text-sm font-medium text-slate-900 cursor-pointer"
                          >
                            {blocker.title}
                          </label>
                          {blocker.suggestedNextAction && (
                            <p className="text-xs text-rose-600 mt-1">
                              → {blocker.suggestedNextAction}
                            </p>
                          )}
                          <div className="flex items-center gap-2 mt-2">
                            <Badge
                              variant="outline"
                              className={`text-xs ${getSeverityColor(
                                blocker.severity
                              )}`}
                            >
                              {blocker.severity}
                            </Badge>
                            {blocker.dueAt && (
                              <span className="text-xs text-slate-500">
                                Due {formatDate(blocker.dueAt)}
                              </span>
                            )}
                          </div>
                        </div>
                      </div>
                    </div>
                  ))}

                  {resolvedBlockers.length > 0 && (
                    <>
                      <p className="text-xs text-slate-400 mt-4 mb-2">
                        Resolved
                      </p>
                      {resolvedBlockers.map((blocker) => (
                        <div
                          key={blocker.id}
                          className="p-3 bg-slate-100 rounded-lg opacity-60"
                        >
                          <div className="flex items-start gap-3">
                            <Checkbox
                              id={`blocker-resolved-${blocker.id}`}
                              checked={true}
                              onCheckedChange={() => unresolveBlocker(blocker.id)}
                              className="mt-0.5"
                            />
                            <p className="text-sm text-slate-500 line-through">
                              {blocker.title}
                            </p>
                          </div>
                        </div>
                      ))}
                    </>
                  )}
                </div>
              )}
            </div>

            {/* Timeline Events */}
            {timelineEvents.length > 0 && (
              <>
                <Separator className="my-4" />
                <div className="mb-6">
                  <h3 className="text-sm font-semibold text-slate-900 mb-3 flex items-center gap-2">
                    <Calendar className="w-4 h-4" />
                    Upcoming Events ({timelineEvents.length})
                  </h3>
                  <div className="space-y-2">
                    {timelineEvents
                      .sort(
                        (a, b) =>
                          new Date(a.startAt).getTime() -
                          new Date(b.startAt).getTime()
                      )
                      .map((event) => (
                        <div
                          key={event.id}
                          className={`p-3 rounded-lg border ${
                            event.critical
                              ? "bg-rose-50 border-rose-200"
                              : "bg-slate-50 border-slate-200"
                          }`}
                        >
                          <div className="flex items-center justify-between">
                            <p
                              className={`text-sm font-medium ${
                                event.critical
                                  ? "text-rose-900"
                                  : "text-slate-900"
                              }`}
                            >
                              {event.title}
                            </p>
                            {event.critical && (
                              <Badge
                                variant="outline"
                                className="text-xs border-rose-200 text-rose-600"
                              >
                                Critical
                              </Badge>
                            )}
                          </div>
                          <div className="flex items-center gap-2 mt-1">
                            <Badge variant="secondary" className="text-xs">
                              {eventTypeLabels[event.type]}
                            </Badge>
                            <span className="text-xs text-slate-500">
                              {formatEventDate(event.startAt)}
                            </span>
                          </div>
                        </div>
                      ))}
                  </div>
                </div>
              </>
            )}

            {/* Linked Files */}
            {files.length > 0 && (
              <>
                <Separator className="my-4" />
                <div className="mb-6">
                  <h3 className="text-sm font-semibold text-slate-900 mb-3 flex items-center gap-2">
                    <FileText className="w-4 h-4" />
                    Related Files ({files.length})
                  </h3>
                  <div className="space-y-2">
                    {files.map((file) => (
                      <div
                        key={file.id}
                        className="p-3 bg-slate-50 rounded-lg border border-slate-200 hover:border-slate-300 transition-colors cursor-pointer"
                      >
                        <p className="text-sm font-medium text-slate-900 truncate">
                          {file.name}
                        </p>
                        <div className="flex items-center gap-2 mt-1">
                          <Badge
                            variant="outline"
                            className="text-xs text-slate-500"
                          >
                            {file.type}
                          </Badge>
                          <span className="text-xs text-slate-400">
                            {formatDate(file.uploadedAt)}
                          </span>
                        </div>
                        {file.suggestedAction && (
                          <p className="text-xs text-blue-600 mt-2">
                            → {file.suggestedAction}
                          </p>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              </>
            )}

            {/* Footer Info */}
            <div className="mt-6 pt-4 border-t border-slate-200">
              <div className="flex items-center gap-2 text-xs text-slate-400">
                <Clock className="w-3 h-3" />
                <span>
                  Last updated: {formatDate(project.updatedAt)}
                </span>
              </div>
            </div>
          </ScrollArea>
        </div>
      </SheetContent>
    </Sheet>
  );
}
