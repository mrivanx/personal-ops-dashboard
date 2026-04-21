"use client";

import { ReactNode, useState, useEffect } from "react";
import { useDashboard } from "@/lib/dashboard-context";
import { DataDebugDrawer } from "./DataDebugDrawer";
import { Bug, Database, AlertTriangle, Info } from "lucide-react";

interface DashboardShellProps {
  children: ReactNode;
}

/**
 * PersistedBanner — shown only when loading persisted data from localStorage.
 * suppressHydrationWarning is required because new Date().toLocaleString()
 * is called at render time and differs between SSR (build) and client (hydrat).
 */
function PersistedBanner() {
  return (
    <div className="bg-slate-100 border-b border-slate-200 px-4 py-1.5 flex items-center gap-3">
      <span
        className="text-xs text-slate-600"
        suppressHydrationWarning
      >
        📦 Persisted data from previous session &mdash; Last sync:{" "}
        <ClientDate />
      </span>
    </div>
  );
}

/**
 * Client-only date display — prevents SSR/hydration mismatch
 * by only rendering on the client after mount.
 */
function ClientDate() {
  const [date, setDate] = useState("");
  useEffect(() => {
    setDate(new Date().toLocaleString());
  }, []);
  if (!date) return null;
  return <span>{date}</span>;
}

/**
 * Global data mode banner — P0.1 UX fix:
 * Users must always know whether they are looking at:
 * - REAL data (from connected connectors)
 * - PERSISTED data (from localStorage, may be stale)
 * - MOCK data (demo mode, intentionally synthetic)
 * - EMPTY state (real mode, no connectors configured yet)
 */
function DataModeBanner() {
  const { dataSource, isDemo, bootstrapError, hasRealConnectorData } = useDashboard();

  if (isDemo && dataSource === "mock") {
    return (
      <div className="bg-amber-50 border-b border-amber-200 px-4 py-2 flex items-center gap-3">
        <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0" />
        <span className="text-sm text-amber-800">
          <strong>Demo Mode</strong> — You are viewing synthetic mock data.{' '}
          No real connectors are active. Go to Integrations panel to connect your data sources.
        </span>
      </div>
    );
  }

  if (dataSource === "empty" && !hasRealConnectorData) {
    return (
      <div className="bg-blue-50 border-b border-blue-200 px-4 py-2 flex items-center gap-3">
        <Info className="w-4 h-4 text-blue-600 shrink-0" />
        <span className="text-sm text-blue-800">
          <strong>Setup Required</strong> — No data sources connected yet.{' '}
          Open the Integrations panel to connect TickTick, Google Calendar, Cubox, or Obsidian.
        </span>
      </div>
    );
  }

  if (bootstrapError) {
    return (
      <div className="bg-rose-50 border-b border-rose-200 px-4 py-2 flex items-center gap-3">
        <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0" />
        <span className="text-sm text-rose-800">
          <strong>Sync Warning</strong> — {bootstrapError}
        </span>
      </div>
    );
  }

  if (dataSource === "persisted") {
    return (
      <PersistedBanner />
    );
  }

  return null; // real mode, real data — no banner
}

export function DashboardShell({ children }: DashboardShellProps) {
  const [debugOpen, setDebugOpen] = useState(false);

  // Keyboard shortcut: Cmd+Shift+D
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.metaKey && e.shiftKey && e.key === "d") {
        e.preventDefault();
        setDebugOpen(true);
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, []);

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950">
      <header className="border-b border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-lg bg-slate-900 dark:bg-slate-100 flex items-center justify-center">
              <svg
                className="w-5 h-5 text-white dark:text-slate-900"
                fill="none"
                viewBox="0 0 24 24"
                stroke="currentColor"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z"
                />
              </svg>
            </div>
            <div>
              <h1 className="text-lg font-semibold text-slate-900 dark:text-slate-100">
                Personal Ops Dashboard
              </h1>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Your personal command center
              </p>
            </div>
          </div>
          <div className="flex items-center gap-4">
            <button
              onClick={() => setDebugOpen(true)}
              className="text-xs text-slate-400 hover:text-slate-600 flex items-center gap-1"
              title="Data Debug (Cmd+Shift+D)"
            >
              <Database className="w-3 h-3" />
              Debug
            </button>
            <div className="text-sm text-slate-500 dark:text-slate-400">
              {new Date().toLocaleDateString("en-US", {
                weekday: "long",
                year: "numeric",
                month: "long",
                day: "numeric",
              })}
            </div>
          </div>
        </div>
      </header>

      {/* Data mode awareness banner — P0.1 UX fix */}
      <DataModeBanner />

      <DataDebugDrawer open={debugOpen} onOpenChange={setDebugOpen} />

      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {children}
      </main>
    </div>
  );
}
