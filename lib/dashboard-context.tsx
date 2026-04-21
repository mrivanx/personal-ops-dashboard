"use client";

import React, {
  createContext,
  useContext,
  useState,
  useEffect,
  useCallback,
  useMemo,
} from "react";
import {
  Project,
  ActionItem,
  ActionItemStatus,
  Blocker,
  TimelineEvent,
  FileRecord,
} from "@/types/dashboard";
import {
  mockProjects,
  mockActionItems,
  mockBlockers,
  mockTimelineEvents,
  mockRecentFiles,
} from "@/data/mock-dashboard";
import { calculateProjectStatus } from "@/lib/dashboard-status";
import {
  bootstrapDashboard,
  isDemoMode,
  DashboardDataStore,
} from "@/integrations/bootstrap";
// Note: Real-time mappers removed - using mock data for demo
// When real connectors are configured, data flows through connector methods directly

// Storage keys
const STORAGE_KEY = "personal-ops-dashboard-state_v2";
const BOOTSTRAP_KEY = "dashboard_bootstrap_v2_complete";

// Demo mode flag — set at build time from env
const DEMO_MODE = process.env.NEXT_PUBLIC_DEMO_MODE === "true";

/**
 * RENDER PATH RULE (P0.1 fix):
 *
 * Priority 1: localStorage persisted state (real user data)
 * Priority 2: Demo mode → mock data ONLY (explicit user opt-in)
 * Priority 3: Real mode + no persisted data → EMPTY STATE (not mock!)
 *
 * The bootstrap pipeline runs AFTER initial render and populates
 * real connector data into context via setState.
 *
 * NO AUTOMATIC MOCK FALLBACK.
 */

interface DashboardState {
  projects: Project[];
  actionItems: ActionItem[];
  blockers: Blocker[];
  timelineEvents: TimelineEvent[];
  files: FileRecord[];
}

interface DashboardContextType extends DashboardState {
  // Actions
  toggleActionItemStatus: (id: string) => void;
  resolveBlocker: (id: string) => void;
  unresolveBlocker: (id: string) => void;
  refreshProjectStatus: (projectId: string) => void;
  // Add actions
  addActionItem: (item: ActionItem) => void;
  addBlocker: (blocker: Blocker) => void;
  addTimelineEvent: (event: TimelineEvent) => void;
  addFile: (file: FileRecord) => void;
  // Refresh data
  refreshData: () => void;
  isDemo: boolean;
  /** True when at least one real connector has synced data */
  hasRealConnectorData: boolean;
  /** Source of current data in the UI */
  dataSource: "real" | "persisted" | "mock" | "empty";
  /** Bootstrap error message if any connector failed */
  bootstrapError: string | null;
  // Getters with relationships
  getProjectBlockers: (projectId: string) => Blocker[];
  getProjectTimelineEvents: (projectId: string) => TimelineEvent[];
  getProjectFiles: (projectId: string) => FileRecord[];
  getProjectActionItems: (projectId: string) => ActionItem[];
}

const DashboardContext = createContext<DashboardContextType | null>(null);

function loadFromStorage(): DashboardState | null {
  if (typeof window === "undefined") return null;
  try {
    const stored = localStorage.getItem(STORAGE_KEY);
    if (stored) return JSON.parse(stored) as DashboardState;
  } catch (e) {
    console.error("[Dashboard] Failed to load from localStorage:", e);
  }
  return null;
}

function saveToStorage(state: DashboardState) {
  if (typeof window === "undefined") return;
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch (e) {
    console.error("[Dashboard] Failed to save to localStorage:", e);
  }
}

function isEmptyState(state: DashboardState): boolean {
  return (
    state.projects.length === 0 &&
    state.actionItems.length === 0 &&
    state.blockers.length === 0 &&
    state.timelineEvents.length === 0 &&
    state.files.length === 0
  );
}

/**
 * Initial state builder — enforces the render path rule:
 * 1. Persisted real data → use it
 * 2. Demo mode → mock
 * 3. Everything else → empty
 *
 * NO AUTOMATIC MOCK FALLBACK. This is the P0.1 core fix.
 */
function buildInitialState(): DashboardState {
  const stored = loadFromStorage();
  const demoMode = DEMO_MODE || isDemoMode();

  // Case 1: We have persisted data from a previous real session
  if (stored && !isEmptyState(stored)) {
    console.log("[Dashboard] Init: persisted data from localStorage");
    return stored;
  }

  // Case 2: Explicit demo mode — ONLY then use mock
  if (demoMode) {
    console.log("[Dashboard] Init: demo mode ON — loading mock data");
    return {
      projects: mockProjects,
      actionItems: mockActionItems,
      blockers: mockBlockers,
      timelineEvents: mockTimelineEvents,
      files: mockRecentFiles,
    };
  }

  // Case 3: Real mode with no data yet — EMPTY (not mock!)
  // This forces the user to connect a real connector before seeing any data
  console.log("[Dashboard] Init: real mode, no persisted data — starting empty");
  return {
    projects: [],
    actionItems: [],
    blockers: [],
    timelineEvents: [],
    files: [],
  };
}

export function DashboardProvider({ children }: { children: React.ReactNode }) {
  const [isDemo, setIsDemo] = useState(DEMO_MODE);
  const [isBootstrapped, setIsBootstrapped] = useState(false);
  const [bootstrapError, setBootstrapError] = useState<string | null>(null);
  const [hasRealConnectorData, setHasRealConnectorData] = useState(false);

  const [state, setState] = useState<DashboardState>(buildInitialState);

  // Determine current data source for UI display
  const dataSource = useMemo((): DashboardContextType["dataSource"] => {
    const stored = loadFromStorage();
    const demoMode = DEMO_MODE || isDemoMode();
    if (stored && !isEmptyState(stored)) return "persisted";
    if (demoMode) return "mock";
    return "empty";
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Bootstrap pipeline — runs once after mount
  useEffect(() => {
    const runBootstrap = async () => {
      // Skip bootstrap entirely in demo mode
      if (isDemoMode()) {
        console.log("[Dashboard] Bootstrap: skipped (demo mode)");
        setIsBootstrapped(true);
        return;
      }

      // Skip if already bootstrapped this session
      const alreadyBootstrapped = sessionStorage.getItem(BOOTSTRAP_KEY);
      if (alreadyBootstrapped) {
        console.log("[Dashboard] Bootstrap: skipped (already ran this session)");
        setIsBootstrapped(true);
        return;
      }

      console.log("[Dashboard] Bootstrap: starting real connector sync...");

      try {
        const result = await bootstrapDashboard({
          demoMode: false,
          autoSync: true,
          syncTimeout: 30000,
        });

        console.log("[Dashboard] Bootstrap result:", {
          success: result.success,
          syncedConnectors: result.syncedConnectors,
          failedConnectors: result.failedConnectors,
          totalEntities: result.totalEntities,
        });

        // IMPORTANT: Apply the fetched data to context state
        // This is the P0.1.3 core fix — bootstrap data now flows into the UI
        const rawData = result.dashboardData;
        if (
          rawData.actionItems.length > 0 ||
          rawData.blockers.length > 0 ||
          rawData.timelineEvents.length > 0 ||
          rawData.files.length > 0
        ) {
          console.log("[Dashboard] Applying bootstrap data to state:", {
            actionItems: rawData.actionItems.length,
            blockers: rawData.blockers.length,
            timelineEvents: rawData.timelineEvents.length,
            files: rawData.files.length,
          });

          // Map raw data to dashboard entities using mappers
          const { mapToActionItem, mapToBlocker, mapToTimelineEvent, mapToFileRecord } = await import("@/lib/integration-mappers");

          const mappedActionItems = rawData.actionItems
            .map(mapToActionItem)
            .filter((item): item is NonNullable<typeof item> => item !== null);

          const mappedBlockers = rawData.blockers
            .map(mapToBlocker)
            .filter((item): item is NonNullable<typeof item> => item !== null);

          const mappedTimelineEvents = rawData.timelineEvents
            .map(mapToTimelineEvent)
            .filter((item): item is NonNullable<typeof item> => item !== null);

          const mappedFiles = rawData.files
            .map(mapToFileRecord)
            .filter((item): item is NonNullable<typeof item> => item !== null);

          // Merge with existing state (persisted data takes precedence)
          setState((prev) => ({
            ...prev,
            actionItems: [...prev.actionItems, ...mappedActionItems],
            blockers: [...prev.blockers, ...mappedBlockers],
            timelineEvents: [...prev.timelineEvents, ...mappedTimelineEvents],
            files: [...prev.files, ...mappedFiles],
          }));

          if (result.syncedConnectors.length > 0) {
            setHasRealConnectorData(true);
          }
        }

        if (result.failedConnectors.length > 0) {
          const failed = result.failedConnectors
            .map((f) => `${f.id}: ${f.error}`)
            .join("; ");
          console.warn("[Dashboard] Some connectors failed:", failed);
          setBootstrapError(`Connector errors: ${failed}`);
        }
      } catch (err) {
        const msg = err instanceof Error ? err.message : "Unknown bootstrap error";
        console.error("[Dashboard] Bootstrap failed:", msg);
        setBootstrapError(msg);
      } finally {
        sessionStorage.setItem(BOOTSTRAP_KEY, "true");
        setIsBootstrapped(true);
      }
    };

    runBootstrap();
  }, []); // runs once on mount

  // Persist state changes to localStorage (real mode only)
  useEffect(() => {
    if (!isDemoMode()) {
      saveToStorage(state);
    }
  }, [state, isDemo]);

  // Watch for demo mode toggles (from debug drawer)
  useEffect(() => {
    const checkDemoMode = () => {
      const currentDemo = isDemoMode();
      if (currentDemo !== isDemo) {
        console.log("[Dashboard] Demo mode changed, reloading...", currentDemo);
        window.location.reload();
      }
    };
    const interval = setInterval(checkDemoMode, 2000);
    return () => clearInterval(interval);
  }, [isDemo]);

  // Toggle action item status (todo <-> done)
  const toggleActionItemStatus = useCallback((id: string) => {
    setState((prev) => {
      const updatedActionItems = prev.actionItems.map((item) => {
        if (item.id === id) {
          const newStatus: ActionItemStatus =
            item.status === "done" ? "todo" : "done";
          return { ...item, status: newStatus };
        }
        return item;
      });

      const item = prev.actionItems.find((i) => i.id === id);
      if (item?.linkedProjectId) {
        const projectId = item.linkedProjectId;
        const project = prev.projects.find((p) => p.id === projectId);
        if (project) {
          const projectBlockers = prev.blockers.filter(
            (b) => b.projectId === projectId && !b.resolved
          );
          const newStatus = calculateProjectStatus(project, projectBlockers);
          const updatedProjects = prev.projects.map((p) =>
            p.id === projectId ? { ...p, status: newStatus } : p
          );
          return {
            ...prev,
            actionItems: updatedActionItems,
            projects: updatedProjects,
          };
        }
      }

      return { ...prev, actionItems: updatedActionItems };
    });
  }, []);

  // Resolve a blocker — updates both blocker state AND project status
  const resolveBlocker = useCallback((id: string) => {
    setState((prev) => {
      const updatedBlockers = prev.blockers.map((b) =>
        b.id === id ? { ...b, resolved: true } : b
      );

      const blocker = prev.blockers.find((b) => b.id === id);
      if (blocker) {
        const projectId = blocker.projectId;
        const projectBlockers = updatedBlockers.filter(
          (b) => b.projectId === projectId && !b.resolved
        );
        const blockerCount = projectBlockers.length;

        const project = prev.projects.find((p) => p.id === projectId);
        if (project) {
          const newStatus = calculateProjectStatus(
            { ...project, blockerCount },
            projectBlockers
          );
          const updatedProjects = prev.projects.map((p) =>
            p.id === projectId
              ? { ...p, status: newStatus, blockerCount, updatedAt: new Date().toISOString() }
              : p
          );
          return { ...prev, blockers: updatedBlockers, projects: updatedProjects };
        }
      }

      return { ...prev, blockers: updatedBlockers };
    });
  }, []);

  // Unresolve a blocker (for undo)
  const unresolveBlocker = useCallback((id: string) => {
    setState((prev) => {
      const updatedBlockers = prev.blockers.map((b) =>
        b.id === id ? { ...b, resolved: false } : b
      );

      const blocker = prev.blockers.find((b) => b.id === id);
      if (blocker) {
        const projectId = blocker.projectId;
        const projectBlockers = updatedBlockers.filter(
          (b) => b.projectId === projectId && !b.resolved
        );
        const blockerCount = projectBlockers.length;

        const project = prev.projects.find((p) => p.id === projectId);
        if (project) {
          const newStatus = calculateProjectStatus(
            { ...project, blockerCount },
            projectBlockers
          );
          const updatedProjects = prev.projects.map((p) =>
            p.id === projectId
              ? { ...p, status: newStatus, blockerCount, updatedAt: new Date().toISOString() }
              : p
          );
          return { ...prev, blockers: updatedBlockers, projects: updatedProjects };
        }
      }

      return { ...prev, blockers: updatedBlockers };
    });
  }, []);

  // Refresh project status manually
  const refreshProjectStatus = useCallback((projectId: string) => {
    setState((prev) => {
      const project = prev.projects.find((p) => p.id === projectId);
      if (!project) return prev;

      const projectBlockers = prev.blockers.filter(
        (b) => b.projectId === projectId && !b.resolved
      );
      const newStatus = calculateProjectStatus(project, projectBlockers);

      const updatedProjects = prev.projects.map((p) =>
        p.id === projectId ? { ...p, status: newStatus } : p
      );

      return { ...prev, projects: updatedProjects };
    });
  }, []);

  // Add new action item
  const addActionItem = useCallback((item: ActionItem) => {
    setState((prev) => ({
      ...prev,
      actionItems: [item, ...prev.actionItems],
    }));
  }, []);

  // Add new blocker
  const addBlocker = useCallback((blocker: Blocker) => {
    setState((prev) => {
      const newBlockers = [blocker, ...prev.blockers];
      const updatedProjects = prev.projects.map((p) =>
        p.id === blocker.projectId
          ? { ...p, blockerCount: p.blockerCount + 1, updatedAt: new Date().toISOString() }
          : p
      );
      return { ...prev, blockers: newBlockers, projects: updatedProjects };
    });
  }, []);

  // Add new timeline event
  const addTimelineEvent = useCallback((event: TimelineEvent) => {
    setState((prev) => ({
      ...prev,
      timelineEvents: [event, ...prev.timelineEvents],
    }));
  }, []);

  // Add new file
  const addFile = useCallback((file: FileRecord) => {
    setState((prev) => ({
      ...prev,
      files: [file, ...prev.files],
    }));
  }, []);

  // Relationship getters
  const getProjectBlockers = useCallback(
    (projectId: string) => state.blockers.filter((b) => b.projectId === projectId),
    [state.blockers]
  );

  const getProjectTimelineEvents = useCallback(
    (projectId: string) =>
      state.timelineEvents.filter((e) => e.linkedProjectId === projectId),
    [state.timelineEvents]
  );

  const getProjectFiles = useCallback(
    (projectId: string) => state.files.filter((f) => f.linkedProjectId === projectId),
    [state.files]
  );

  const getProjectActionItems = useCallback(
    (projectId: string) =>
      state.actionItems.filter(
        (a) => a.linkedProjectId === projectId && a.status !== "done"
      ),
    [state.actionItems]
  );

  // Refresh data from localStorage (called after sync)
  const refreshData = useCallback(() => {
    const stored = loadFromStorage();
    if (stored) {
      console.log("[Dashboard] Refreshing data from localStorage");
      setState(stored);
    }
  }, []);

  return (
    <DashboardContext.Provider
      value={{
        ...state,
        toggleActionItemStatus,
        resolveBlocker,
        unresolveBlocker,
        refreshProjectStatus,
        addActionItem,
        addBlocker,
        addTimelineEvent,
        addFile,
        refreshData,
        isDemo: isDemo || isDemoMode(),
        hasRealConnectorData,
        dataSource,
        bootstrapError,
        getProjectBlockers,
        getProjectTimelineEvents,
        getProjectFiles,
        getProjectActionItems,
      }}
    >
      {children}
    </DashboardContext.Provider>
  );
}

export function useDashboard() {
  const context = useContext(DashboardContext);
  if (!context) {
    throw new Error("useDashboard must be used within a DashboardProvider");
  }
  return context;
}
