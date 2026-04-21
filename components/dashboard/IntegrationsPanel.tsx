"use client";

import { useState, useCallback, useEffect } from "react";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Separator } from "@/components/ui/separator";
import {
  CheckCircle2,
  AlertCircle,
  AlertTriangle,
  Clock,
  RefreshCw,
  Settings,
  Plug,
  CheckCircle,
  XCircle,
  Minus,
  Loader2,
  Server,
  Database,
  Activity,
  Eye,
  Play,
  FileCheck,
  AlertOctagon,
  ChevronRight,
  History,
  PlusCircle,
  SkipForward,
} from "lucide-react";
import {
  registry,
  ConnectorId,
  ConnectorConfig,
  ConnectorState,
  ConnectorMode,
  ConfigChecker,
  type ConfigValidationResult,
  type SyncStrategy,
  type SyncSummary,
  type PreviewItem,
  createSyncEngine,
  ticktickConnector,
  googleCalendarConnector,
  feishuBotConnector,
  feishuCalendarConnector,
  feishuDriveConnector,
  cuboxConnector,
  openclawConnector,
  hermesConnector,
} from "@/integrations";
import { cn } from "@/lib/utils";
import { SyncAllButton } from "./SyncAllButton";

const connectorRegistry = registry;

// Entity type display names
const entityTypeLabels: Record<string, string> = {
  "action-item": "Action Items",
  blocker: "Blockers",
  "timeline-event": "Events",
  "file-record": "Files",
  note: "Notes",
};

// Mode configurations
const modeConfig: Record<
  string,
  { label: string; icon: typeof CheckCircle; color: string; bgColor: string }
> = {
  mock: {
    label: "Mock",
    icon: CheckCircle2,
    color: "text-blue-600",
    bgColor: "bg-blue-50",
  },
  skeleton: {
    label: "Skeleton",
    icon: Minus,
    color: "text-slate-400",
    bgColor: "bg-slate-50",
  },
  "real-configured": {
    label: "Real Configured",
    icon: Plug,
    color: "text-amber-600",
    bgColor: "bg-amber-50",
  },
  "real-connected": {
    label: "Real Connected",
    icon: CheckCircle,
    color: "text-emerald-600",
    bgColor: "bg-emerald-50",
  },
  error: {
    label: "Error",
    icon: XCircle,
    color: "text-rose-600",
    bgColor: "bg-rose-50",
  },
  planned: {
    label: "Planned",
    icon: Clock,
    color: "text-slate-500",
    bgColor: "bg-slate-100",
  },
};

// Health score badge
function HealthBadge({ score }: { score: number }) {
  if (score >= 90) {
    return (
      <Badge variant="outline" className="text-emerald-600 border-emerald-200 bg-emerald-50">
        <CheckCircle className="w-3 h-3 mr-1" />
        {score}%
      </Badge>
    );
  }
  if (score >= 70) {
    return (
      <Badge variant="outline" className="text-amber-600 border-amber-200 bg-amber-50">
        <AlertTriangle className="w-3 h-3 mr-1" />
        {score}%
      </Badge>
    );
  }
  return (
    <Badge variant="outline" className="text-rose-600 border-rose-200 bg-rose-50">
      <AlertCircle className="w-3 h-3 mr-1" />
      {score}%
    </Badge>
  );
}

// Mode badge component
function ModeBadge({ mode }: { mode: ConnectorMode }) {
  const config = modeConfig[mode] || modeConfig.planned;
  const Icon = config.icon;

  return (
    <Badge
      variant="secondary"
      className={cn(
        "text-xs flex items-center gap-1",
        mode === "mock" && "bg-blue-50 text-blue-700 border-blue-200",
        mode === "skeleton" && "bg-slate-50 text-slate-500 border-slate-200",
        mode === "real-configured" && "bg-amber-50 text-amber-700 border-amber-200",
        mode === "real-connected" && "bg-emerald-50 text-emerald-700 border-emerald-200",
        mode === "error" && "bg-rose-50 text-rose-700 border-rose-200"
      )}
    >
      <Icon className="w-3 h-3" />
      {config.label}
    </Badge>
  );
}

// Preview dialog for sync results
function SyncPreviewSheet({
  connectorId,
  isOpen,
  onClose,
  summary,
}: {
  connectorId: ConnectorId;
  isOpen: boolean;
  onClose: () => void;
  summary: SyncSummary | null;
}) {
  if (!summary) return null;

  return (
    <Sheet open={isOpen} onOpenChange={onClose}>
      <SheetContent className="max-w-2xl max-h-[80vh]">
        <SheetHeader>
          <SheetTitle className="flex items-center gap-2">
            <Eye className="w-5 h-5" />
            Sync Preview: {connectorId}
          </SheetTitle>
          <SheetDescription>
            Strategy: {summary.strategy} | Duration: {summary.duration}ms
          </SheetDescription>
        </SheetHeader>

        <div className="space-y-4">
          {/* Stats Grid */}
          <div className="grid grid-cols-4 gap-4">
            <StatBox label="Fetched" value={summary.fetched} icon={Database} />
            <StatBox label="Will Create" value={summary.willCreate} icon={PlusCircle} color="text-emerald-600" />
            <StatBox label="Will Update" value={summary.willUpdate} icon={RefreshCw} color="text-blue-600" />
            <StatBox label="Will Skip" value={summary.willSkip} icon={SkipForward} />
          </div>

          {/* Conflicts */}
          {summary.conflicts > 0 && (
            <div className="p-3 bg-rose-50 border border-rose-200 rounded-lg">
              <div className="flex items-center gap-2 text-rose-700">
                <AlertOctagon className="w-4 h-4" />
                <span className="font-medium">{summary.conflicts} conflicts detected</span>
              </div>
            </div>
          )}

          {/* Preview Items */}
          {summary.previewItems && summary.previewItems.length > 0 && (
            <>
              <Separator />
              <div>
                <h4 className="text-sm font-medium mb-2">Preview Items ({summary.previewItems.length})</h4>
                <ScrollArea className="h-[300px]">
                  <div className="space-y-2">
                    {summary.previewItems.slice(0, 50).map((item, idx) => (
                      <PreviewItemRow key={idx} item={item} />
                    ))}
                  </div>
                </ScrollArea>
              </div>
            </>
          )}

          {/* Actions */}
          <div className="flex justify-end gap-2 pt-4">
            <Button variant="outline" onClick={onClose}>
              Cancel
            </Button>
            {summary.strategy === "preview" && (
              <Button>
                <Play className="w-4 h-4 mr-2" />
                Execute Sync
              </Button>
            )}
          </div>
        </div>
      </SheetContent>
    </Sheet>
  );
}

function StatBox({
  label,
  value,
  icon: Icon,
  color = "text-slate-600",
}: {
  label: string;
  value: number;
  icon: typeof Database;
  color?: string;
}) {
  return (
    <div className="p-3 bg-slate-50 rounded-lg text-center">
      <Icon className={cn("w-5 h-5 mx-auto mb-1", color)} />
      <div className="text-lg font-semibold">{value}</div>
      <div className="text-xs text-slate-500">{label}</div>
    </div>
  );
}

function PreviewItemRow({ item }: { item: PreviewItem }) {
  const actionColors = {
    create: "text-emerald-600 bg-emerald-50",
    update: "text-blue-600 bg-blue-50",
    skip: "text-slate-500 bg-slate-100",
    conflict: "text-rose-600 bg-rose-50",
  };

  return (
    <div className="flex items-start gap-2 p-2 rounded hover:bg-slate-50">
      <Badge variant="secondary" className={cn("text-xs shrink-0", actionColors[item.action])}>
        {item.action}
      </Badge>
      <div className="flex-1 min-w-0">
        <div className="text-sm font-medium truncate">{item.title}</div>
        <div className="text-xs text-slate-500">{item.reason}</div>
      </div>
      <div className="text-xs text-slate-400 shrink-0">{item.sourceType}</div>
    </div>
  );
}

// Config status dialog
function ConfigStatusSheet({
  connectorId,
  isOpen,
  onClose,
  configStatus,
}: {
  connectorId: ConnectorId;
  isOpen: boolean;
  onClose: () => void;
  configStatus: ConfigValidationResult | null;
}) {
  if (!configStatus) return null;

  const envVars = ConfigChecker.getEnvVarDefinitions(connectorId);

  return (
    <Sheet open={isOpen} onOpenChange={onClose}>
      <SheetContent className="max-w-lg">
        <SheetHeader>
          <SheetTitle className="flex items-center gap-2">
            <Settings className="w-5 h-5" />
            Configuration Status: {connectorId}
          </SheetTitle>
        </SheetHeader>

        <div className="space-y-4">
          {/* Mode Badge */}
          <div className="flex items-center justify-between">
            <span className="text-sm text-slate-500">Current Mode</span>
            <ModeBadge mode={configStatus.mode} />
          </div>

          {/* Validation Status */}
          <div
            className={cn(
              "p-3 rounded-lg",
              configStatus.valid ? "bg-emerald-50 border border-emerald-200" : "bg-rose-50 border border-rose-200"
            )}
          >
            <div className="flex items-center gap-2">
              {configStatus.valid ? (
                <CheckCircle className="w-5 h-5 text-emerald-600" />
              ) : (
                <XCircle className="w-5 h-5 text-rose-600" />
              )}
              <span className={cn("font-medium", configStatus.valid ? "text-emerald-700" : "text-rose-700")}>
                {configStatus.valid ? "Configuration Valid" : "Configuration Invalid"}
              </span>
            </div>
            {!configStatus.valid && configStatus.errors.length > 0 && (
              <ul className="mt-2 text-sm text-rose-600 list-disc list-inside">
                {configStatus.errors.map((err, i) => (
                  <li key={i}>{err}</li>
                ))}
              </ul>
            )}
          </div>

          {/* Environment Variables */}
          <div>
            <h4 className="text-sm font-medium mb-2">Environment Variables</h4>
            <div className="space-y-2">
              {envVars.map((env) => {
                const isPresent = configStatus.presentVars.includes(env.name);
                return (
                  <div key={env.name} className="flex items-start gap-2 text-sm">
                    {isPresent ? (
                      <CheckCircle className="w-4 h-4 text-emerald-500 shrink-0 mt-0.5" />
                    ) : (
                      <XCircle
                        className={cn(
                          "w-4 h-4 shrink-0 mt-0.5",
                          env.required ? "text-rose-500" : "text-slate-300"
                        )}
                      />
                    )}
                    <div className="flex-1">
                      <div className="flex items-center gap-1">
                        <code className="text-xs bg-slate-100 px-1 rounded">{env.name}</code>
                        {env.required && <span className="text-rose-500">*</span>}
                      </div>
                      <div className="text-xs text-slate-500">{env.description}</div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Test Connection */}
          {configStatus.valid && (
            <Button
              className="w-full"
              onClick={async () => {
                const result = await ConfigChecker.testConnection(connectorId);
                alert(`${result.success ? "✓" : "✗"} ${result.message}`);
              }}
            >
              <Activity className="w-4 h-4 mr-2" />
              Test Connection
            </Button>
          )}
        </div>
      </SheetContent>
    </Sheet>
  );
}

// Audit logs dialog
function AuditLogsSheet({
  connectorId,
  isOpen,
  onClose,
}: {
  connectorId: ConnectorId;
  isOpen: boolean;
  onClose: () => void;
}) {
  const [logs, setLogs] = useState<any[]>([]);

  useEffect(() => {
    if (isOpen) {
      setLogs(registry.getAuditLogs(connectorId, 20));
    }
  }, [isOpen, connectorId]);

  return (
    <Sheet open={isOpen} onOpenChange={onClose}>
      <SheetContent className="max-w-2xl max-h-[80vh]">
        <SheetHeader>
          <SheetTitle className="flex items-center gap-2">
            <History className="w-5 h-5" />
            Sync Audit Logs: {connectorId}
          </SheetTitle>
        </SheetHeader>

        <ScrollArea className="h-[500px]">
          {logs.length === 0 ? (
            <div className="text-center text-slate-500 py-8">No sync logs found</div>
          ) : (
            <div className="space-y-2">
              {logs.map((log) => (
                <div key={log.id} className="p-3 bg-slate-50 rounded-lg text-sm">
                  <div className="flex items-center justify-between">
                    <span className="font-medium">{new Date(log.startedAt).toLocaleString()}</span>
                    <Badge variant="secondary">{log.mode}</Badge>
                  </div>
                  <div className="text-slate-500 mt-1">
                    Fetched: {log.itemsFetched} | Created: {log.itemsCreated} | Updated: {log.itemsUpdated}
                  </div>
                  {log.errorMessage && (
                    <div className="text-rose-600 mt-1">{log.errorMessage}</div>
                  )}
                </div>
              ))}
            </div>
          )}
        </ScrollArea>
      </SheetContent>
    </Sheet>
  );
}

// Connector actions popover
function ConnectorActions({
  connectorId,
  config,
  state,
  onSync,
  isSyncing,
}: {
  connectorId: ConnectorId;
  config: ConnectorConfig;
  state: ConnectorState;
  onSync: (id: ConnectorId, strategy?: SyncStrategy) => Promise<SyncSummary | null>;
  isSyncing: boolean;
}) {
  const [configStatus, setConfigStatus] = useState<ConfigValidationResult | null>(null);
  const [showConfig, setShowConfig] = useState(false);
  const [showPreview, setShowPreview] = useState(false);
  const [showAudit, setShowAudit] = useState(false);
  const [previewSummary, setPreviewSummary] = useState<SyncSummary | null>(null);

  const handleConfigCheck = () => {
    const status = ConfigChecker.validate(connectorId);
    setConfigStatus(status);
    setShowConfig(true);
  };

  const handlePreview = async () => {
    const summary = await onSync(connectorId, "preview");
    setPreviewSummary(summary);
    setShowPreview(true);
  };

  const handleDryRun = async () => {
    const summary = await onSync(connectorId, "dry-run");
    setPreviewSummary(summary);
    setShowPreview(true);
  };

  const handleFullSync = async () => {
    await onSync(connectorId, "full");
  };

  return (
    <>
      <div className="flex items-center gap-1">
        <Button
          variant="ghost"
          size="icon"
          className="h-8 w-8"
          onClick={handleConfigCheck}
          title="Check Configuration"
        >
          <Settings className="w-4 h-4" />
        </Button>
        <Button
          variant="ghost"
          size="icon"
          className="h-8 w-8"
          onClick={handlePreview}
          disabled={isSyncing || state.mode === "skeleton"}
          title="Preview Sync"
        >
          <Eye className="w-4 h-4" />
        </Button>
        <Button
          variant="ghost"
          size="icon"
          className="h-8 w-8"
          onClick={() => setShowAudit(true)}
          title="View Audit Logs"
        >
          <History className="w-4 h-4" />
        </Button>
        <Button
          variant="ghost"
          size="icon"
          className="h-8 w-8"
          onClick={handleFullSync}
          disabled={isSyncing || state.mode === "skeleton"}
          title={state.mode === "skeleton" ? "Skeleton mode - no sync available" : "Sync now"}
        >
          {isSyncing ? (
            <Loader2 className="w-4 h-4 animate-spin" />
          ) : (
            <RefreshCw className="w-4 h-4" />
          )}
        </Button>
      </div>

      {/* Sheets */}
      <ConfigStatusSheet
        connectorId={connectorId}
        isOpen={showConfig}
        onClose={() => setShowConfig(false)}
        configStatus={configStatus}
      />
      <SyncPreviewSheet
        connectorId={connectorId}
        isOpen={showPreview}
        onClose={() => setShowPreview(false)}
        summary={previewSummary}
      />
      <AuditLogsSheet
        connectorId={connectorId}
        isOpen={showAudit}
        onClose={() => setShowAudit(false)}
      />
    </>
  );
}

// Individual connector row
function ConnectorRow({
  config,
  state,
  onSync,
  isSyncing,
}: {
  config: ConnectorConfig;
  state: ConnectorState;
  onSync: (id: ConnectorId, strategy?: SyncStrategy) => Promise<SyncSummary | null>;
  isSyncing: boolean;
}) {
  const mode = modeConfig[state.mode] || modeConfig.planned;
  const ModeIcon = mode.icon;

  const formatLastSync = (date?: string) => {
    if (!date) return "Never";
    const d = new Date(date);
    const now = new Date();
    const diff = now.getTime() - d.getTime();
    const minutes = Math.floor(diff / 60000);
    const hours = Math.floor(diff / 3600000);
    const days = Math.floor(diff / 86400000);

    if (minutes < 1) return "Just now";
    if (minutes < 60) return `${minutes}m ago`;
    if (hours < 24) return `${hours}h ago`;
    return `${days}d ago`;
  };

  return (
    <div className="flex items-center justify-between py-3 px-4 border-b border-slate-100 last:border-0 hover:bg-slate-50/50 transition-colors">
      <div className="flex items-center gap-4">
        {/* Icon and Mode */}
        <div
          className={cn(
            "w-10 h-10 rounded-lg flex items-center justify-center",
            mode.bgColor
          )}
        >
          <ModeIcon className={cn("w-5 h-5", mode.color)} />
        </div>

        {/* Name and Description */}
        <div>
          <div className="flex items-center gap-2">
            <h4 className="font-medium text-slate-900">{config.name}</h4>
            <ModeBadge mode={state.mode} />
          </div>
          <p className="text-sm text-slate-500">{config.description}</p>

          {/* Entity Types */}
          <div className="flex flex-wrap gap-1 mt-1.5">
            {config.entityTypesSupported.map((type) => (
              <span
                key={type}
                className="text-xs px-2 py-0.5 bg-slate-100 text-slate-600 rounded"
              >
                {entityTypeLabels[type] || type}
              </span>
            ))}
          </div>
        </div>
      </div>

      {/* Right Side: Stats and Actions */}
      <div className="flex items-center gap-4">
        {/* Health Score */}
        <div className="hidden sm:block">
          <HealthBadge score={state.healthScore} />
        </div>

        {/* Last Sync */}
        <div className="hidden md:block text-sm text-slate-500 min-w-[80px]">
          <div className="flex items-center gap-1">
            <Clock className="w-3 h-3" />
            {formatLastSync(state.lastSyncAt)}
          </div>
          {state.itemsSynced > 0 && (
            <div className="text-xs text-slate-400">
              {state.itemsSynced} items
            </div>
          )}
        </div>

        {/* Error Indicator */}
        {state.lastError && (
          <div className="hidden lg:block">
            <Badge variant="destructive" className="text-xs">
              <AlertCircle className="w-3 h-3 mr-1" />
              Error
            </Badge>
          </div>
        )}

        {/* Actions */}
        <ConnectorActions
          connectorId={config.id}
          config={config}
          state={state}
          onSync={onSync}
          isSyncing={isSyncing}
        />
      </div>
    </div>
  );
}

// Main panel component
export function IntegrationsPanel() {
  const [connectorStates, setConnectorStates] = useState<
    Map<ConnectorId, ConnectorState>
  >(new Map());
  const [syncingId, setSyncingId] = useState<ConnectorId | null>(null);

  // Initialize connectors and states
  useEffect(() => {
    const connectors = [
      ticktickConnector,
      googleCalendarConnector,
      feishuBotConnector,
      feishuCalendarConnector,
      feishuDriveConnector,
      cuboxConnector,
      openclawConnector,
      hermesConnector,
    ];

    connectors.forEach((c) => {
      if (!connectorRegistry.has(c.id)) {
        connectorRegistry.register(c);
      }
      connectorRegistry.updateModeFromEnv(c.id);
    });

    const states = new Map<ConnectorId, ConnectorState>();
    connectors.forEach((c) => {
      states.set(c.id, connectorRegistry.getState(c.id));
    });
    setConnectorStates(states);
  }, []);

  // Handle sync with strategy
  const handleSync = useCallback(async (
    id: ConnectorId,
    strategy: SyncStrategy = "incremental"
  ): Promise<SyncSummary | null> => {
    setSyncingId(id);
    try {
      const engine = createSyncEngine(id);
      const summary = await engine.sync({ strategy });

      // Update state after sync
      setConnectorStates((prev) => {
        const next = new Map(prev);
        next.set(id, connectorRegistry.getState(id));
        return next;
      });

      return summary;
    } catch (error) {
      console.error(`Sync failed for ${id}:`, error);
      return null;
    } finally {
      setSyncingId(null);
    }
  }, []);

  const stats = connectorRegistry.getStats();

  const connectorIds = [
    "ticktick",
    "google-calendar",
    "feishu-bot",
    "feishu-calendar",
    "feishu-drive",
    "cubox",
    "openclaw",
    "hermes",
  ] as ConnectorId[];

  return (
    <Card className="border-0 shadow-sm">
      <CardHeader className="pb-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="p-2 bg-indigo-50 rounded-lg">
              <Plug className="w-5 h-5 text-indigo-600" />
            </div>
            <div>
              <CardTitle className="text-lg">Integrations</CardTitle>
              <CardDescription>
                {stats.total} data sources · {stats.byStatus.connected} connected ·{" "}
                {stats.byStatus.mock} in mock mode
              </CardDescription>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <SyncAllButton
              onSyncComplete={(results) => {
                // Refresh connector states after sync
                setConnectorStates((prev) => {
                  const next = new Map(prev);
                  results.forEach((result) => {
                    next.set(result.connectorId, registry.getState(result.connectorId));
                  });
                  return next;
                });
              }}
            />
          </div>
        </div>

        {/* Status Summary Bar */}
        <div className="flex flex-wrap gap-2 mt-4">
          {Object.entries(stats.byStatus)
            .filter(([_, count]) => count > 0)
            .map(([status, count]) => (
              <Badge
                key={status}
                variant="secondary"
                className={cn(
                  "text-xs capitalize",
                  status === "connected" && "bg-emerald-50 text-emerald-700",
                  status === "mock" && "bg-blue-50 text-blue-700",
                  status === "error" && "bg-rose-50 text-rose-700",
                  status === "skeleton" && "bg-slate-50 text-slate-500",
                  status === "planned" && "bg-slate-50 text-slate-500"
                )}
              >
                {count} {status}
              </Badge>
            ))}
        </div>
      </CardHeader>

      <CardContent className="p-0">
        <div className="border-t border-slate-100">
          {connectorIds.map((id) => {
            const config = connectorRegistry.getConfig(id);
            const state = connectorStates.get(id) || connectorRegistry.getState(id);
            return (
              <ConnectorRow
                key={id}
                config={config}
                state={state}
                onSync={handleSync}
                isSyncing={syncingId === id}
              />
            );
          })}
        </div>
      </CardContent>
    </Card>
  );
}
