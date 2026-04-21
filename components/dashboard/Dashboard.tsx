"use client";

import { useState } from "react";
import { DashboardProvider, useDashboard } from "@/lib/dashboard-context";
import { DashboardShell } from "./DashboardShell";
import { SummaryCards } from "./SummaryCards";
import { TodayFocusPanel } from "./TodayFocusPanel";
import { NextSevenDaysPanel } from "./NextSevenDaysPanel";
import { ProjectHealthBoard } from "./ProjectHealthBoard";
import { BlockersPanel } from "./BlockersPanel";
import { RecentFilesPanel } from "./RecentFilesPanel";
import { NextBestActionsPanel } from "./NextBestActionsPanel";
import { RiskRadarPanel } from "./RiskRadarPanel";
import { BriefingPanel } from "./BriefingPanel";
import { IntakePanel } from "./IntakePanel";
import { IntegrationsPanel } from "./IntegrationsPanel";
import { ReadingIntakePanel } from "./ReadingIntakePanel";
import { OpsSignalsPanel } from "./OpsSignalsPanel";
import { DocumentsPanel } from "./DocumentsPanel";
import { ObsidianPanel } from "./ObsidianPanel";
import { DashboardFilters, FilterState } from "./DashboardFilters";
import { Button } from "@/components/ui/button";
import { Plus, RefreshCw } from "lucide-react";
import {
  selectProjects,
  selectBlockers,
  selectTimelineEvents,
  selectTodayActionItems,
  computeDashboardStats,
} from "@/lib/dashboard-selectors";
import { SyncAllButton } from "./SyncAllButton";
import { DataDebugDrawer } from "./DataDebugDrawer";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";

function DashboardContent() {
  const {
    projects,
    actionItems,
    blockers,
    timelineEvents,
    files,
  } = useDashboard();

  const [intakeOpen, setIntakeOpen] = useState(false);
  const [debugOpen, setDebugOpen] = useState(false);
  const [lastSyncResults, setLastSyncResults] = useState<import("./SyncAllButton").SyncResult[] | null>(null);
  const [filters, setFilters] = useState<FilterState>({
    projectType: "all",
    status: "all",
    dueWindow: "all",
    severity: "all",
  });

  // Keyboard shortcut for debug drawer
  useState(() => {
    if (typeof window === "undefined") return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.metaKey && e.shiftKey && e.key === "d") {
        e.preventDefault();
        setDebugOpen(true);
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  });

  // Apply selectors and filters
  const filteredProjects = selectProjects(projects, {
    types: filters.projectType !== "all" ? [filters.projectType as any] : undefined,
    statuses: filters.status !== "all" ? [filters.status as any] : undefined,
  });

  const filteredBlockers = selectBlockers(blockers, {
    severities: filters.severity !== "all" ? [filters.severity as any] : undefined,
  });

  const todayActionItems = selectTodayActionItems(actionItems);
  const nextSevenDaysEvents = selectTimelineEvents(timelineEvents, { window: "week" });

  const summary = computeDashboardStats(projects, actionItems, blockers, timelineEvents);

  return (
    <DashboardShell>
      {/* Top Actions Bar */}
      <div className="flex items-center justify-between mb-6">
        <DashboardFilters onChange={setFilters} />
        <div className="flex items-center gap-2">
          <SyncAllButton
            onSyncComplete={(results) => {
              setLastSyncResults(results);
              // Refresh dashboard data from localStorage
              setTimeout(() => {
                window.location.reload();
              }, 500);
            }}
            variant="outline"
            size="sm"
          />
          <Button variant="ghost" size="sm" onClick={() => setDebugOpen(true)} className="text-slate-500">
            <RefreshCw className="w-4 h-4 mr-1" />
            Debug
          </Button>
          <Button onClick={() => setIntakeOpen(true)} className="shrink-0">
            <Plus className="w-4 h-4 mr-2" />
            Add Item
          </Button>
        </div>
      </div>

      {/* Sync Status Banner */}
      {lastSyncResults && (
        <div className="mb-4 p-3 bg-slate-50 rounded-lg border border-slate-200">
          <div className="flex items-center justify-between">
            <span className="text-sm font-medium text-slate-700">
              Last Sync: {lastSyncResults.filter(r => r.success).length}/{lastSyncResults.length} connectors succeeded
            </span>
            <div className="flex items-center gap-2">
              {lastSyncResults.map((result) => (
                <Badge
                  key={result.connectorId}
                  variant="outline"
                  className={cn(
                    "text-xs",
                    result.success
                      ? "bg-emerald-50 text-emerald-600 border-emerald-200"
                      : "bg-rose-50 text-rose-600 border-rose-200"
                  )}
                >
                  {result.connectorId}: {result.itemsFetched}
                </Badge>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Summary Cards */}
      <SummaryCards summary={{
        todayDate: new Date().toISOString(),
        todayKeyItemsCount: summary.actionItems.today,
        nextSevenDaysEventsCount: summary.events.thisWeek,
        redProjectsCount: summary.projects.red,
        yellowProjectsCount: summary.projects.yellow,
        greenProjectsCount: summary.projects.green,
        activeBlockersCount: summary.blockers.total,
      }} />

      {/* === FIRST SCREEN: Today Focus, Blockers, Briefing === */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-8">
        <TodayFocusPanel actionItems={todayActionItems} />
        <BlockersPanel />
      </div>

      <div className="mb-8">
        <BriefingPanel />
      </div>

      {/* === SECOND SCREEN: Next 7 Days, Risk Radar === */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-8">
        <NextSevenDaysPanel events={nextSevenDaysEvents} />
        <RiskRadarPanel />
      </div>

      {/* === THIRD SCREEN: Ops Signals, Documents, Reading Intake === */}
      <div className="mb-8">
        <OpsSignalsPanel maxItems={10} />
      </div>

      <div className="mb-8">
        <DocumentsPanel maxItems={8} />
      </div>

      <div className="mb-8">
        <ReadingIntakePanel />
      </div>

      {/* === FOURTH SCREEN: Project Health, Obsidian === */}
      <div className="mb-8">
        <ProjectHealthBoard />
      </div>

      <div className="mb-8">
        <ObsidianPanel maxItems={8} />
      </div>

      {/* === Decision Cockpit: Next Best Actions === */}
      <div className="mb-8">
        <NextBestActionsPanel />
      </div>

      {/* === FOOTER: Integrations === */}
      <IntegrationsPanel />

      {/* Intake Panel */}
      <IntakePanel open={intakeOpen} onOpenChange={setIntakeOpen} />

      {/* Debug Drawer */}
      <DataDebugDrawer open={debugOpen} onOpenChange={setDebugOpen} />
    </DashboardShell>
  );
}

export function Dashboard() {
  return (
    <DashboardProvider>
      <DashboardContent />
    </DashboardProvider>
  );
}
