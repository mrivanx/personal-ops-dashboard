"use client";

import { Project, Blocker } from "@/types/dashboard";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import {
  getStatusColor,
  getStatusBgColor,
  getStatusBorderColor,
  statusLabels,
} from "@/lib/dashboard-status";
import {
  AlertCircle,
  Briefcase,
  GraduationCap,
  Plane,
  Settings,
  User,
  ArrowRight,
  Clock,
} from "lucide-react";

interface ProjectCardProps {
  project: Project;
  blockers: Blocker[];
  onClick?: () => void;
}

const projectTypeIcons = {
  travel: Plane,
  business: Briefcase,
  teaching: GraduationCap,
  application: GraduationCap,
  operations: Settings,
  personal: User,
};

const projectTypeLabels = {
  travel: "Travel",
  business: "Business",
  teaching: "Teaching",
  application: "Application",
  operations: "Operations",
  personal: "Personal",
};

export function ProjectCard({ project, blockers, onClick }: ProjectCardProps) {
  const Icon = projectTypeIcons[project.type];
  const projectBlockers = blockers.filter(
    (b) => b.projectId === project.id && !b.resolved
  );

  const formatLastUpdate = (dateStr: string) => {
    const date = new Date(dateStr);
    const now = new Date();
    const daysDiff = Math.floor(
      (now.getTime() - date.getTime()) / (1000 * 60 * 60 * 24)
    );

    if (daysDiff === 0) return "Today";
    if (daysDiff === 1) return "Yesterday";
    if (daysDiff < 7) return `${daysDiff} days ago`;
    return date.toLocaleDateString("en-US", { month: "short", day: "numeric" });
  };

  return (
    <Card
      onClick={onClick}
      className={`border-0 shadow-sm hover:shadow-md transition-all cursor-pointer ${getStatusBorderColor(
        project.status
      )} border-l-4`}
    >
      <CardContent className="p-4">
        {/* Header */}
        <div className="flex items-start justify-between gap-2">
          <div className="flex items-center gap-2">
            <div
              className={`w-8 h-8 rounded-lg flex items-center justify-center ${getStatusBgColor(
                project.status
              )}`}
            >
              <Icon className="w-4 h-4 text-slate-600" />
            </div>
            <div>
              <p className="text-sm font-semibold text-slate-900 leading-tight">
                {project.name}
              </p>
              <p className="text-xs text-slate-500">
                {projectTypeLabels[project.type]}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-1">
            <div
              className={`w-2.5 h-2.5 rounded-full ${getStatusColor(
                project.status
              )}`}
            />
          </div>
        </div>

        {/* Status Badge */}
        <div className="mt-3">
          <Badge
            variant="secondary"
            className={`text-xs font-medium ${getStatusBgColor(
              project.status
            )} ${getStatusColor(project.status).replace(
              "bg-",
              "text-"
            )}`}
          >
            {statusLabels[project.status]}
          </Badge>
        </div>

        {/* Summary */}
        <p className="text-xs text-slate-600 mt-3 line-clamp-2">
          {project.summary}
        </p>

        {/* Next Action */}
        {project.nextAction && (
          <div className="mt-3 p-2 bg-slate-50 rounded-md">
            <p className="text-xs text-slate-500 mb-1">Next Action</p>
            <div className="flex items-center gap-1">
              <ArrowRight className="w-3 h-3 text-blue-500" />
              <p className="text-xs font-medium text-slate-800">
                {project.nextAction}
              </p>
            </div>
          </div>
        )}

        {/* Footer */}
        <div className="flex items-center justify-between mt-3 pt-3 border-t border-slate-100">
          <div className="flex items-center gap-1 text-xs text-slate-500">
            <Clock className="w-3 h-3" />
            <span>{formatLastUpdate(project.updatedAt)}</span>
          </div>
          {projectBlockers.length > 0 && (
            <div className="flex items-center gap-1">
              <AlertCircle className="w-3 h-3 text-rose-500" />
              <span className="text-xs font-medium text-rose-600">
                {projectBlockers.length}
              </span>
            </div>
          )}
        </div>
      </CardContent>
    </Card>
  );
}
