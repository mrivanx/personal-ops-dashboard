"use client";

import { useState, useMemo } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Button } from "@/components/ui/button";
import {
  AlertTriangle,
  CheckCircle,
  Clock,
  FileText,
  Globe,
  Lightbulb,
  MapPin,
  MoreHorizontal,
  Radar,
  Shield,
  Zap,
} from "lucide-react";
import { cn } from "@/lib/utils";
import type {
  UnifiedOpsSignal,
  SignalSeverity,
  OpsSignalType,
} from "@/lib/ops-signal-routing";
import { EmptyState, SourceBadge } from "./EmptyState";
import { isDemoMode } from "@/integrations/bootstrap";

// ============================================================================
// Mock Signals (in real app, these would come from connector sync)
// ============================================================================

const mockOpsSignals: UnifiedOpsSignal[] = [
  {
    id: "sig-001",
    source: "openclaw",
    signalType: "risk",
    severity: "critical",
    title: "Costa Rica COE deadline in 2 days",
    description: "Bank statements still not prepared. Application deadline approaching.",
    projectId: "proj-001",
    projectConfidence: 0.95,
    timestamp: new Date(Date.now() - 2 * 60 * 60 * 1000).toISOString(),
    suggestedAction: "Contact bank for certified statements",
    generatedBy: "project-watch-agent",
    confidence: 0.92,
    metadata: { category: "travel", tags: ["deadline", "urgent"] },
  },
  {
    id: "sig-002",
    source: "openclaw",
    signalType: "alert",
    severity: "high",
    title: "Lead investor response delayed",
    description: "Chen has not responded to term sheet for 5 days. Funding at risk.",
    projectId: "proj-002",
    projectConfidence: 0.88,
    timestamp: new Date(Date.now() - 4 * 60 * 60 * 1000).toISOString(),
    suggestedAction: "Schedule direct call with Chen",
    generatedBy: "fundraising-monitor",
    confidence: 0.85,
    metadata: { category: "business", tags: ["funding", "urgent"] },
  },
  {
    id: "sig-003",
    source: "hermes",
    signalType: "opportunity",
    severity: "medium",
    title: "Potential advisor introduction",
    description: "Former YAU faculty interested in mentorship. 48h window.",
    projectId: "proj-003",
    projectConfidence: 0.75,
    timestamp: new Date(Date.now() - 8 * 60 * 60 * 1000).toISOString(),
    suggestedAction: "Schedule coffee chat",
    estimatedTime: "1 hour",
    generatedBy: "network-agent",
    confidence: 0.78,
    metadata: { category: "ops", tags: ["networking", "opportunity"] },
  },
  {
    id: "sig-004",
    source: "hermes",
    signalType: "briefing",
    severity: "low",
    title: "Weekly Operations Briefing",
    description: "2 critical deadlines, 1 project at risk, 1 opportunity available.",
    timestamp: new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString(),
    generatedBy: "briefing-agent",
    confidence: 0.9,
    metadata: { category: "ops" },
  },
  {
    id: "sig-005",
    source: "openclaw",
    signalType: "dependency",
    severity: "medium",
    title: "TerraTact pitch deck blocks investor outreach",
    description: "Cannot send to new leads until deck v3 is complete.",
    projectId: "proj-002",
    projectConfidence: 0.82,
    timestamp: new Date(Date.now() - 12 * 60 * 60 * 1000).toISOString(),
    suggestedAction: "Complete deck v3",
    generatedBy: "dependency-tracker",
    confidence: 0.8,
    metadata: { category: "business", tags: ["dependency", "blocked"] },
  },
  {
    id: "sig-006",
    source: "hermes",
    signalType: "suggestion",
    severity: "medium",
    title: "Mid-term grading approaching",
    description: "12 submissions pending review. Block 4h this week.",
    projectId: "proj-004",
    projectConfidence: 0.8,
    timestamp: new Date(Date.now() - 6 * 60 * 60 * 1000).toISOString(),
    suggestedAction: "Block time for grading",
    estimatedTime: "4 hours",
    generatedBy: "teaching-agent",
    confidence: 0.85,
    metadata: { category: "teaching", tags: ["grading", "planning"] },
  },
  {
    id: "sig-007",
    source: "openclaw",
    signalType: "watch",
    severity: "low",
    title: "Teaching workload trending up",
    description: "3 consecutive weeks of increasing hours.",
    projectId: "proj-004",
    projectConfidence: 0.7,
    timestamp: new Date(Date.now() - 48 * 60 * 60 * 1000).toISOString(),
    generatedBy: "workload-monitor",
    confidence: 0.7,
    metadata: { category: "teaching", tags: ["trend", "monitoring"] },
  },
];

// ============================================================================
// Type Definitions
// ============================================================================

type SignalFilter =
  | "all"
  | "alerts"
  | "opportunities"
  | "recommendations"
  | "briefings"
  | "travel"
  | "business"
  | "teaching"
  | "ops";

interface OpsSignalsPanelProps {
  maxItems?: number;
}

// ============================================================================
// Helper Functions
// ============================================================================

const severityConfig: Record<
  SignalSeverity,
  { color: string; bg: string; icon: React.ReactNode }
> = {
  critical: {
    color: "text-rose-600",
    bg: "bg-rose-50",
    icon: <AlertTriangle className="w-4 h-4" />,
  },
  high: {
    color: "text-amber-600",
    bg: "bg-amber-50",
    icon: <Zap className="w-4 h-4" />,
  },
  medium: {
    color: "text-blue-600",
    bg: "bg-blue-50",
    icon: <Lightbulb className="w-4 h-4" />,
  },
  low: {
    color: "text-slate-500",
    bg: "bg-slate-50",
    icon: <Clock className="w-4 h-4" />,
  },
};

const signalTypeIcons: Record<OpsSignalType, React.ReactNode> = {
  alert: <AlertTriangle className="w-4 h-4" />,
  risk: <Shield className="w-4 h-4" />,
  opportunity: <Lightbulb className="w-4 h-4" />,
  suggestion: <CheckCircle className="w-4 h-4" />,
  watch: <Radar className="w-4 h-4" />,
  briefing: <FileText className="w-4 h-4" />,
  dependency: <MoreHorizontal className="w-4 h-4" />,
  deadline: <Clock className="w-4 h-4" />,
};

const sourceLabels: Record<string, string> = {
  openclaw: "OpenClaw",
  hermes: "Hermes",
};

const categoryIcons: Record<string, React.ReactNode> = {
  travel: <MapPin className="w-3 h-3" />,
  business: <Globe className="w-3 h-3" />,
  teaching: <FileText className="w-3 h-3" />,
  ops: <Zap className="w-3 h-3" />,
  personal: <Shield className="w-3 h-3" />,
};

function formatTimeAgo(timestamp: string): string {
  const diff = Date.now() - new Date(timestamp).getTime();
  const hours = Math.floor(diff / (1000 * 60 * 60));
  const days = Math.floor(hours / 24);

  if (hours < 1) return "just now";
  if (hours === 1) return "1h ago";
  if (hours < 24) return `${hours}h ago`;
  if (days === 1) return "1d ago";
  return `${days}d ago`;
}

function getDestinationBadge(signal: UnifiedOpsSignal): {
  label: string;
  color: string;
} | null {
  // Critical/High severity → Risk Radar
  if (signal.severity === "critical" || signal.severity === "high") {
    return { label: "→ Risk Radar", color: "bg-rose-100 text-rose-700" };
  }
  // Opportunity/Suggestion with project → Next Best Actions
  if (
    (signal.signalType === "opportunity" || signal.signalType === "suggestion") &&
    signal.projectId
  ) {
    return { label: "→ Next Best Actions", color: "bg-blue-100 text-blue-700" };
  }
  // Briefing → Briefing Panel
  if (signal.signalType === "briefing") {
    return { label: "→ Briefing", color: "bg-slate-100 text-slate-700" };
  }
  // Dependency → Project Drawer
  if (signal.signalType === "dependency") {
    return { label: "→ Project Drawer", color: "bg-amber-100 text-amber-700" };
  }
  // Deadline → Timeline
  if (signal.signalType === "deadline") {
    return { label: "→ Timeline", color: "bg-purple-100 text-purple-700" };
  }
  return null;
}

// ============================================================================
// Component
// ============================================================================

export function OpsSignalsPanel({ maxItems = 10 }: OpsSignalsPanelProps) {
  const [filter, setFilter] = useState<SignalFilter>("all");
  const [showAcknowledged, setShowAcknowledged] = useState(false);
  const isDemo = isDemoMode();
  const hasRealData = mockOpsSignals.length > 0 && !isDemo;

  const filteredSignals = useMemo(() => {
    let signals = [...mockOpsSignals];

    // Filter by category/type
    switch (filter) {
      case "alerts":
        signals = signals.filter((s) =>
          ["alert", "risk"].includes(s.signalType)
        );
        break;
      case "opportunities":
        signals = signals.filter((s) => s.signalType === "opportunity");
        break;
      case "recommendations":
        signals = signals.filter(
          (s) => s.signalType === "suggestion" || s.signalType === "opportunity"
        );
        break;
      case "briefings":
        signals = signals.filter((s) => s.signalType === "briefing");
        break;
      case "travel":
        signals = signals.filter((s) => s.metadata?.category === "travel");
        break;
      case "business":
        signals = signals.filter((s) => s.metadata?.category === "business");
        break;
      case "teaching":
        signals = signals.filter((s) => s.metadata?.category === "teaching");
        break;
      case "ops":
        signals = signals.filter((s) => s.metadata?.category === "ops");
        break;
    }

    // Sort by severity then timestamp
    const severityOrder: Record<SignalSeverity, number> = {
      critical: 0,
      high: 1,
      medium: 2,
      low: 3,
    };

    return signals
      .sort((a, b) => {
        const severityDiff = severityOrder[a.severity] - severityOrder[b.severity];
        if (severityDiff !== 0) return severityDiff;
        return new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime();
      })
      .slice(0, maxItems);
  }, [filter, maxItems]);

  const stats = useMemo(() => {
    const critical = mockOpsSignals.filter((s) => s.severity === "critical").length;
    const high = mockOpsSignals.filter((s) => s.severity === "high").length;
    const total = mockOpsSignals.length;
    return { critical, high, total };
  }, []);

  const filterButtons: { key: SignalFilter; label: string }[] = [
    { key: "all", label: "All" },
    { key: "alerts", label: "Alerts" },
    { key: "recommendations", label: "Recs" },
    { key: "briefings", label: "Briefings" },
  ];

  const categoryButtons: { key: SignalFilter; label: string }[] = [
    { key: "travel", label: "Travel" },
    { key: "business", label: "Business" },
    { key: "teaching", label: "Teaching" },
    { key: "ops", label: "Ops" },
  ];

  return (
    <Card className="border-0 shadow-sm">
      <CardHeader className="pb-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-lg bg-slate-900 flex items-center justify-center">
              <Radar className="w-4 h-4 text-white" />
            </div>
            <div>
              <CardTitle className="text-base font-semibold">Ops Signals</CardTitle>
              <p className="text-xs text-slate-500">
                {stats.critical} critical, {stats.high} high, {stats.total} total
              </p>
            </div>
          </div>
          <SourceBadge source={isDemo ? "mock" : hasRealData ? "real" : "empty"} />
        </div>
      </CardHeader>

      <CardContent className="pt-0">
        {/* Filter Tabs */}
        <div className="flex flex-wrap gap-1 mb-4">
          {filterButtons.map((btn) => (
            <Button
              key={btn.key}
              variant={filter === btn.key ? "secondary" : "ghost"}
              size="sm"
              className={cn(
                "text-xs h-7",
                filter === btn.key && "bg-slate-100 text-slate-900"
              )}
              onClick={() => setFilter(btn.key)}
            >
              {btn.label}
            </Button>
          ))}
        </div>

        {/* Category Pills */}
        <div className="flex flex-wrap gap-1 mb-4">
          {categoryButtons.map((btn) => (
            <Button
              key={btn.key}
              variant={filter === btn.key ? "secondary" : "ghost"}
              size="sm"
              className={cn(
                "text-xs h-7",
                filter === btn.key && "bg-slate-100 text-slate-900"
              )}
              onClick={() => setFilter(btn.key)}
            >
              {btn.label}
            </Button>
          ))}
        </div>

        {/* Signals List */}
        <ScrollArea className="h-[360px] pr-4">
          <div className="space-y-3">
            {filteredSignals.length === 0 ? (
              <EmptyState
                type={isDemo ? "no-data" : "not-synced"}
                panelName="Ops Signals"
              />
            ) : (
              filteredSignals.map((signal) => {
                const config = severityConfig[signal.severity];
                const destination = getDestinationBadge(signal);

                return (
                  <div
                    key={signal.id}
                    className={cn(
                      "p-3 rounded-lg border transition-all cursor-pointer",
                      "hover:border-slate-300 hover:shadow-sm",
                      signal.severity === "critical"
                        ? "border-rose-200 bg-rose-50/30"
                        : signal.severity === "high"
                        ? "border-amber-200 bg-amber-50/30"
                        : "border-slate-200 bg-white"
                    )}
                  >
                    {/* Header Row */}
                    <div className="flex items-start justify-between gap-2 mb-2">
                      <div className="flex items-center gap-2">
                        <div
                          className={cn(
                            "w-6 h-6 rounded flex items-center justify-center shrink-0",
                            config.bg,
                            config.color
                          )}
                        >
                          {config.icon}
                        </div>
                        <span
                          className={cn(
                            "text-sm font-medium",
                            signal.severity === "critical"
                              ? "text-rose-900"
                              : signal.severity === "high"
                              ? "text-amber-900"
                              : "text-slate-900"
                          )}
                        >
                          {signal.title}
                        </span>
                      </div>
                      <span className="text-xs text-slate-400 shrink-0">
                        {formatTimeAgo(signal.timestamp)}
                      </span>
                    </div>

                    {/* Description */}
                    {signal.description && (
                      <p className="text-xs text-slate-600 mb-2 pl-8">
                        {signal.description}
                      </p>
                    )}

                    {/* Metadata Row */}
                    <div className="flex items-center gap-2 pl-8 flex-wrap">
                      {/* Source */}
                      <Badge variant="outline" className="text-xs font-normal">
                        {sourceLabels[signal.source]}
                      </Badge>

                      {/* Signal Type */}
                      <Badge variant="secondary" className="text-xs font-normal">
                        <span className="flex items-center gap-1">
                          {signalTypeIcons[signal.signalType]}
                          <span className="capitalize">{signal.signalType}</span>
                        </span>
                      </Badge>

                      {/* Category */}
                      {signal.metadata?.category && (
                        <Badge variant="outline" className="text-xs font-normal">
                          <span className="flex items-center gap-1">
                            {categoryIcons[signal.metadata.category]}
                            <span className="capitalize">
                              {signal.metadata.category}
                            </span>
                          </span>
                        </Badge>
                      )}

                      {/* Project Link */}
                      {signal.projectId && (
                        <Badge
                          variant="outline"
                          className={cn(
                            "text-xs font-normal",
                            signal.projectConfidence && signal.projectConfidence >= 0.8
                              ? "border-green-200 text-green-700"
                              : signal.projectConfidence && signal.projectConfidence >= 0.5
                              ? "border-amber-200 text-amber-700"
                              : "border-slate-200 text-slate-500"
                          )}
                        >
                          {signal.projectConfidence && signal.projectConfidence >= 0.8
                            ? "✓ Project"
                            : signal.projectConfidence && signal.projectConfidence >= 0.5
                            ? "? Project"
                            : "No project"}
                        </Badge>
                      )}

                      {/* Destination Badge */}
                      {destination && (
                        <Badge
                          className={cn("text-xs font-normal", destination.color)}
                        >
                          {destination.label}
                        </Badge>
                      )}
                    </div>

                    {/* Suggested Action */}
                    {signal.suggestedAction && signal.severity !== "low" && (
                      <div className="mt-2 pl-8 flex items-center gap-2">
                        <Zap className="w-3 h-3 text-blue-500" />
                        <span className="text-xs text-blue-700">
                          {signal.suggestedAction}
                          {signal.estimatedTime && (
                            <span className="text-blue-500">
                              {" "}
                              · {signal.estimatedTime}
                            </span>
                          )}
                        </span>
                      </div>
                    )}
                  </div>
                );
              })
            )}
          </div>
        </ScrollArea>

        {/* Footer Stats */}
        <div className="mt-4 pt-3 border-t border-slate-100">
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span>
              Showing {filteredSignals.length} of {mockOpsSignals.length} signals
            </span>
            <div className="flex items-center gap-3">
              <span className="flex items-center gap-1">
                <span className="w-2 h-2 rounded-full bg-rose-500" />
                Critical
              </span>
              <span className="flex items-center gap-1">
                <span className="w-2 h-2 rounded-full bg-amber-500" />
                High
              </span>
              <span className="flex items-center gap-1">
                <span className="w-2 h-2 rounded-full bg-blue-500" />
                Medium
              </span>
            </div>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
