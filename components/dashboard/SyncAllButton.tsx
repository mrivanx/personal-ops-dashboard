// Sync All Button Component
// Triggers sync for all configured connectors

"use client";

import { useState, useCallback } from "react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  RefreshCw,
  CheckCircle2,
  AlertCircle,
  Loader2,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { configChecker } from "@/integrations/config-check";
import { registry } from "@/integrations/registry";
import { ConnectorId, RawActionItem, RawBlocker, RawTimelineEvent, RawFileRecord } from "@/integrations/types";
import {
  mapRawActionItem,
  mapRawBlocker,
  mapRawTimelineEvent,
  mapRawFileRecord,
} from "@/integrations/mappers";
import { ActionItem, Blocker, TimelineEvent, FileRecord } from "@/types/dashboard";

interface SyncResult {
  connectorId: ConnectorId;
  success: boolean;
  itemsFetched: number;
  error?: string;
  duration: number;
}

interface SyncAllButtonProps {
  onSyncComplete?: (results: SyncResult[]) => void;
  variant?: "default" | "outline" | "ghost";
  size?: "default" | "sm" | "lg";
  showDetails?: boolean;
}

export function SyncAllButton({
  onSyncComplete,
  variant = "outline",
  size = "sm",
  showDetails = true,
}: SyncAllButtonProps) {
  const [isSyncing, setIsSyncing] = useState(false);
  const [results, setResults] = useState<SyncResult[] | null>(null);
  const [lastSyncAt, setLastSyncAt] = useState<Date | null>(null);

  const getConfiguredConnectors = useCallback((): ConnectorId[] => {
    const allConnectors: ConnectorId[] = [
      "ticktick",
      "google-calendar",
      "feishu-bot",
      "feishu-calendar",
      "feishu-drive",
      "cubox",
      "openclaw",
      "hermes",
      "obsidian",
    ];

    return allConnectors.filter((id) => {
      const validation = configChecker.validate(id);
      return validation.mode === "real-configured" || validation.mode === "real-connected";
    });
  }, []);

  const handleSyncAll = async () => {
    setIsSyncing(true);
    setResults(null);

    const connectors = getConfiguredConnectors();
    const syncResults: SyncResult[] = [];

    // P0 Fix: Collect all fetched data for persistence
    const allFetchedData = {
      actionItems: [] as ActionItem[],
      blockers: [] as Blocker[],
      timelineEvents: [] as TimelineEvent[],
      files: [] as FileRecord[],
    };

    console.log(`[SyncAll] Starting sync for ${connectors.length} connectors:`, connectors);

    for (const connectorId of connectors) {
      const startTime = Date.now();
      const connector = registry.get(connectorId);

      try {
        if (!connector) {
          throw new Error("Connector not registered");
        }

        // Attempt sync
        let itemsFetched = 0;

        // Fetch based on connector capabilities and map to dashboard entities
        if (connector.fetchActionItems) {
          const rawItems = await connector.fetchActionItems({ limit: 100 });
          const mapped = rawItems.map(mapRawActionItem).filter((item): item is NonNullable<typeof item> => item !== null);
          allFetchedData.actionItems.push(...mapped);
          itemsFetched += rawItems.length;
        }

        if (connector.fetchBlockers) {
          const rawItems = await connector.fetchBlockers({ limit: 100 });
          const mapped = rawItems.map(mapRawBlocker).filter((item): item is NonNullable<typeof item> => item !== null);
          allFetchedData.blockers.push(...mapped);
          itemsFetched += rawItems.length;
        }

        if (connector.fetchTimelineEvents) {
          const rawItems = await connector.fetchTimelineEvents({ limit: 100 });
          const mapped = rawItems.map(mapRawTimelineEvent).filter((item): item is NonNullable<typeof item> => item !== null);
          allFetchedData.timelineEvents.push(...mapped);
          itemsFetched += rawItems.length;
        }

        if (connector.fetchFiles) {
          const rawItems = await connector.fetchFiles({ limit: 100 });
          const mapped = rawItems.map(mapRawFileRecord).filter((item): item is NonNullable<typeof item> => item !== null);
          allFetchedData.files.push(...mapped);
          itemsFetched += rawItems.length;
        }

        syncResults.push({
          connectorId,
          success: true,
          itemsFetched,
          duration: Date.now() - startTime,
        });

        // Update registry state
        registry.updateState(connectorId, {
          lastSyncAt: new Date().toISOString(),
          itemsSynced: itemsFetched,
        });

      } catch (error) {
        console.error(`[SyncAll] ${connectorId} failed:`, error);
        syncResults.push({
          connectorId,
          success: false,
          itemsFetched: 0,
          error: error instanceof Error ? error.message : "Unknown error",
          duration: Date.now() - startTime,
        });
      }
    }

    // P0 Fix: Persist fetched data to localStorage for dashboard context
    const totalItems = allFetchedData.actionItems.length +
                       allFetchedData.blockers.length +
                       allFetchedData.timelineEvents.length +
                       allFetchedData.files.length;

    if (totalItems > 0) {
      try {
        const STORAGE_KEY = "personal-ops-dashboard-state_v2";
        const existing = localStorage.getItem(STORAGE_KEY);
        const current = existing ? JSON.parse(existing) : { projects: [], actionItems: [], blockers: [], timelineEvents: [], files: [] };

        // Merge new data with existing (dedupe by id)
        const mergeById = <T extends { id: string }>(existing: T[], incoming: T[]) => {
          const map = new Map(existing.map(item => [item.id, item]));
          incoming.forEach(item => map.set(item.id, item));
          return Array.from(map.values());
        };

        const updated = {
          ...current,
          actionItems: mergeById(current.actionItems || [], allFetchedData.actionItems),
          blockers: mergeById(current.blockers || [], allFetchedData.blockers),
          timelineEvents: mergeById(current.timelineEvents || [], allFetchedData.timelineEvents),
          files: mergeById(current.files || [], allFetchedData.files),
        };

        localStorage.setItem(STORAGE_KEY, JSON.stringify(updated));
        console.log(`[SyncAll] Persisted ${totalItems} items to localStorage`);
      } catch (e) {
        console.error("[SyncAll] Failed to persist data:", e);
      }
    }

    setResults(syncResults);
    setLastSyncAt(new Date());
    setIsSyncing(false);

    if (onSyncComplete) {
      onSyncComplete(syncResults);
    }

    // Trigger page refresh to show new data
    window.dispatchEvent(new CustomEvent("dashboard-sync-complete", {
      detail: { results: syncResults, data: allFetchedData },
    }));
  };

  const totalItems = results?.reduce((sum, r) => sum + r.itemsFetched, 0) || 0;
  const successCount = results?.filter((r) => r.success).length || 0;
  const failedCount = results?.filter((r) => !r.success).length || 0;

  return (
    <div className="flex flex-col gap-2">
      <Button
        variant={variant}
        size={size}
        onClick={handleSyncAll}
        disabled={isSyncing}
        className={cn(
          "transition-all",
          isSyncing && "opacity-80"
        )}
      >
        {isSyncing ? (
          <>
            <Loader2 className="w-4 h-4 mr-2 animate-spin" />
            Syncing...
          </>
        ) : results ? (
          <>
            <RefreshCw className="w-4 h-4 mr-2" />
            Sync Again
          </>
        ) : (
          <>
            <RefreshCw className="w-4 h-4 mr-2" />
            Sync All
          </>
        )}
      </Button>

      {showDetails && results && (
        <div className="text-xs space-y-1">
          <div className="flex items-center gap-2">
            <Badge variant="secondary" className="text-xs">
              <CheckCircle2 className="w-3 h-3 mr-1 text-emerald-500" />
              {successCount} success
            </Badge>
            {failedCount > 0 && (
              <Badge variant="secondary" className="text-xs">
                <AlertCircle className="w-3 h-3 mr-1 text-rose-500" />
                {failedCount} failed
              </Badge>
            )}
            <Badge variant="outline" className="text-xs">
              {totalItems} items
            </Badge>
          </div>
          {lastSyncAt && (
            <p className="text-slate-400">
              Last sync: {lastSyncAt.toLocaleTimeString()}
            </p>
          )}
        </div>
      )}

      {showDetails && results && results.length > 0 && (
        <div className="mt-2 space-y-1 max-h-32 overflow-y-auto">
          {results.map((result) => (
            <div
              key={result.connectorId}
              className="flex items-center justify-between text-xs p-1.5 rounded bg-slate-50"
            >
              <span className="capitalize text-slate-600">
                {result.connectorId.replace(/-/g, " ")}
              </span>
              <div className="flex items-center gap-2">
                {result.success ? (
                  <span className="text-emerald-600">
                    {result.itemsFetched} items
                  </span>
                ) : (
                  <span className="text-rose-600" title={result.error}>
                    Failed
                  </span>
                )}
                <span className="text-slate-400">{result.duration}ms</span>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

// Hook to listen for sync events
export function useSyncListener(callback: (results: SyncResult[]) => void) {
  useState(() => {
    const handler = (e: CustomEvent<{ results: SyncResult[] }>) => {
      callback(e.detail.results);
    };
    window.addEventListener("dashboard-sync-complete", handler as EventListener);
    return () => {
      window.removeEventListener("dashboard-sync-complete", handler as EventListener);
    };
  });
}

export type { SyncResult };
