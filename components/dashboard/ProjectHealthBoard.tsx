"use client";

import { useState } from "react";
import { useDashboard } from "@/lib/dashboard-context";
import { Project } from "@/types/dashboard";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { ProjectCard } from "./ProjectCard";
import { ProjectDetailsDrawer } from "./ProjectDetailsDrawer";

export function ProjectHealthBoard() {
  const { projects, blockers } = useDashboard();
  const [selectedProject, setSelectedProject] = useState<Project | null>(null);
  const [drawerOpen, setDrawerOpen] = useState(false);

  // Sort projects: red first, then yellow, then green
  const sortedProjects = [...projects].sort((a, b) => {
    const statusOrder = { red: 0, yellow: 1, green: 2 };
    return statusOrder[a.status] - statusOrder[b.status];
  });

  const handleProjectClick = (project: Project) => {
    setSelectedProject(project);
    setDrawerOpen(true);
  };

  return (
    <>
      <Card className="border-0 shadow-sm">
        <CardHeader className="pb-3">
          <CardTitle className="text-base font-semibold flex items-center gap-2">
            <div className="w-2 h-2 rounded-full bg-emerald-500" />
            Project Health Board
          </CardTitle>
        </CardHeader>
        <CardContent className="pt-0">
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {sortedProjects.map((project) => (
              <ProjectCard
                key={project.id}
                project={project}
                blockers={blockers}
                onClick={() => handleProjectClick(project)}
              />
            ))}
          </div>
        </CardContent>
      </Card>

      <ProjectDetailsDrawer
        project={selectedProject}
        open={drawerOpen}
        onOpenChange={setDrawerOpen}
      />
    </>
  );
}
