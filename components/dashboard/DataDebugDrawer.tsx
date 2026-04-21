// Data Debug Drawer
// Development tool for monitoring dashboard data sources

"use client";

import { useState, useEffect } from "react";
import { useDashboard } from "@/lib/dashboard-context";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Separator } from "@/components/ui/separator";
import { getDebugInfo, isDemoMode, setDemoMode } from "@/integrations/bootstrap";
import { registry } from "@/integrations/registry";
import {
  Database,
  RefreshCw,
  Bug,
  CheckCircle2,
  AlertCircle,
  ToggleLeft,
  ToggleRight,
} from "lucide-react";

interface DataDebugDrawerProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function DataDebugDrawer({ open, onOpenChange }: DataDebugDrawerProps) {
  const {
    projects,
    actionItems,
    blockers,
    timelineEvents,
    files,
  } = useDashboard();

  const [debugInfo, setDebugInfo] = useState<{
    demoMode: boolean;
    connectorStatuses: Record<string, { mode: string; itemsSynced: number }>;
    lastBootstrapAt: string | null;
  } | null>(null);

  useEffect(() => {
    if (open) {
      setDebugInfo(getDebugInfo());
    }
  }, [open]);

  const handleToggleDemo = () => {
    setDemoMode(!debugInfo?.demoMode);
  };

  const handleRefresh = () => {
    setDebugInfo(getDebugInfo());
  };

  const entityCounts = {
    projects: projects.length,
    actionItems: actionItems.length,
    blockers: blockers.length,
    timelineEvents: timelineEvents.length,
    files: files.length,
  };

  const getModeColor = (mode: string) => {
    switch (mode) {
      case "real-connected":
        return "bg-emerald-100 text-emerald-700 border-emerald-200";
      case "real-configured":
        return "bg-blue-100 text-blue-700 border-blue-200";
      case "mock":
        return "bg-amber-100 text-amber-700 border-amber-200";
      case "skeleton":
        return "bg-slate-100 text-slate-600 border-slate-200";
      default:
        return "bg-gray-100 text-gray-600 border-gray-200";
    }
  };

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent className="w-full sm:max-w-lg overflow-hidden p-0">
        <div className="flex flex-col h-full">
          <SheetHeader className="p-6 pb-4 border-b">
            <SheetTitle className="flex items-center gap-2">
              <Bug className="w-5 h-5" />
              Data Debug
            </SheetTitle>
          </SheetHeader>

          <ScrollArea className="flex-1 p-6">
            {/* Demo Mode Toggle */}
            <div className="mb-6">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-semibold text-slate-900">Demo Mode</h3>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={handleToggleDemo}
                  className="h-8"
                >
                  {debugInfo?.demoMode ? (
                    <>
                      <ToggleRight className="w-4 h-4 mr-2 text-emerald-600" />
                      ON
                    </>
                  ) : (
                    <>
                      <ToggleLeft className="w-4 h-4 mr-2 text-slate-400" />
                      OFF
                    </>
                  )}
                </Button>
              </div>
              <p className="text-xs text-slate-500 mt-1">
                {debugInfo?.demoMode
                  ? "Showing mock data. Toggle OFF to use real data."
                  : "Using real/persisted data. Toggle ON to show mock data."}
              </p>
            </div>

            {/* Entity Counts */}
            <div className="mb-6">
              <h3 className="text-sm font-semibold text-slate-900 mb-3">
                <Database className="w-4 h-4 inline mr-1" />
                Entity Counts
              </h3>
              <div className="grid grid-cols-2 gap-2">
                <CountBadge label="Projects" count={entityCounts.projects} />
                <CountBadge label="Action Items" count={entityCounts.actionItems} />
                <CountBadge label="Blockers" count={entityCounts.blockers} />
                <CountBadge label="Timeline Events" count={entityCounts.timelineEvents} />
                <CountBadge label="Files" count={entityCounts.files} />
              </div>
            </div>

            <Separator className="my-4" />

            {/* Connector Status */}
            <div className="mb-6">
              <div className="flex items-center justify-between mb-3">
                <h3 className="text-sm font-semibold text-slate-900">Connector Status</h3>
                <Button variant="ghost" size="sm" onClick={handleRefresh} className="h-7">
                  <RefreshCw className="w-3 h-3" />
                </Button>
              </div>

              {debugInfo ? (
                <div className="space-y-2">
                  {Object.entries(debugInfo.connectorStatuses).map(
                    ([id, status]) => (
                      <div
                        key={id}
                        className="flex items-center justify-between p-2 rounded border"
                      >
                        <div className="flex items-center gap-2">
                          <span className="text-sm font-medium text-slate-700 capitalize">
                            {id.replace(/-/g, " ")}
                          </span>
                        </div>
                        <div className="flex items-center gap-2">
                          <Badge
                            variant="outline"
                            className={`text-xs ${getModeColor(status.mode)}`}
                          >
                            {status.mode}
                          </Badge>
                          <span className="text-xs text-slate-500">
                            {status.itemsSynced} items
                          </span>
                        </div>
                      </div>
                    )
                  )}
                </div>
              ) : (
                <p className="text-sm text-slate-400">Loading...</p>
              )}
            </div>

            <Separator className="my-4" />

            {/* Panel Data Sources */}
            <div className="mb-6">
              <h3 className="text-sm font-semibold text-slate-900 mb-3">
                Panel Data Sources
              </h3>
              <div className="space-y-2">
                <PanelSourceRow
                  panel="Today Focus"
                  source={debugInfo?.demoMode ? "mock" : "local"}
                  entities={entityCounts.actionItems}
                />
                <PanelSourceRow
                  panel="Blockers"
                  source={debugInfo?.demoMode ? "mock" : "local"}
                  entities={entityCounts.blockers}
                />
                <PanelSourceRow
                  panel="Next 7 Days"
                  source={debugInfo?.demoMode ? "mock" : "local"}
                  entities={entityCounts.timelineEvents}
                />
                <PanelSourceRow
                  panel="Documents"
                  source={debugInfo?.demoMode ? "mock" : "local"}
                  entities={entityCounts.files}
                />
                <PanelSourceRow
                  panel="Reading Intake"
                  source={debugInfo?.demoMode ? "mock" : "local"}
                  entities={entityCounts.files}
                />
                <PanelSourceRow
                  panel="Ops Signals"
                  source={debugInfo?.demoMode ? "mock" : "local"}
                  entities={5}
                />
              </div>
            </div>

            {/* Last Bootstrap */}
            {debugInfo?.lastBootstrapAt && (
              <div className="mb-4">
                <h3 className="text-sm font-semibold text-slate-900 mb-2">
                  Last Bootstrap
                </h3>
                <p className="text-xs text-slate-500">
                  {new Date(debugInfo.lastBootstrapAt).toLocaleString()}
                </p>
              </div>
            )}
          </ScrollArea>

          {/* Footer */}
          <div className="p-4 border-t bg-slate-50">
            <p className="text-xs text-slate-500 text-center">
              Press <kbd className="px-1 py-0.5 bg-slate-200 rounded">Cmd+Shift+D</kbd> to toggle
            </p>
          </div>
        </div>
      </SheetContent>
    </Sheet>
  );
}

function CountBadge({ label, count }: { label: string; count: number }) {
  return (
    <div className="flex items-center justify-between p-2 bg-slate-50 rounded border">
      <span className="text-xs text-slate-600">{label}</span>
      <span className="text-sm font-semibold text-slate-900">{count}</span>
    </div>
  );
}

function PanelSourceRow({
  panel,
  source,
  entities,
}: {
  panel: string;
  source: string;
  entities: number;
}) {
  const getSourceColor = (s: string) => {
    switch (s) {
      case "real":
        return "bg-emerald-100 text-emerald-700";
      case "local":
        return "bg-blue-100 text-blue-700";
      case "mock":
        return "bg-amber-100 text-amber-700";
      case "empty":
        return "bg-slate-100 text-slate-600";
      default:
        return "bg-gray-100 text-gray-600";
    }
  };

  return (
    <div className="flex items-center justify-between p-2 rounded border">
      <span className="text-sm text-slate-700">{panel}</span>
      <div className="flex items-center gap-2">
        <Badge className={`text-xs ${getSourceColor(source)}`}>{source}</Badge>
        <span className="text-xs text-slate-500">{entities} items</span>
      </div>
    </div>
  );
}
