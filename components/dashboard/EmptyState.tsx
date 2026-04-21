// Empty State Component
// Used when no real data is available

import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Database,
  WifiOff,
  Settings,
  AlertCircle,
  Plus,
} from "lucide-react";

interface EmptyStateProps {
  type: "no-connector" | "not-synced" | "sync-failed" | "no-data";
  panelName: string;
  onAddItem?: () => void;
  onRetry?: () => void;
}

export function EmptyState({
  type,
  panelName,
  onAddItem,
  onRetry,
}: EmptyStateProps) {
  const configs = {
    "no-connector": {
      icon: Settings,
      title: "Connector Not Configured",
      description: `Set up a connector to import real ${panelName.toLowerCase()} data.`,
      action: null,
    },
    "not-synced": {
      icon: Database,
      title: "Waiting for Sync",
      description: `Connector is configured but hasn't synced yet.`,
      action: onRetry
        ? { label: "Sync Now", icon: Database, onClick: onRetry }
        : null,
    },
    "sync-failed": {
      icon: WifiOff,
      title: "Sync Failed",
      description: `Could not fetch ${panelName.toLowerCase()} data. Check your connection.`,
      action: onRetry
        ? { label: "Retry", icon: WifiOff, onClick: onRetry }
        : null,
    },
    "no-data": {
      icon: AlertCircle,
      title: "No Data Available",
      description: `No ${panelName.toLowerCase()} found. Add your first item.`,
      action: onAddItem
        ? { label: "Add Item", icon: Plus, onClick: onAddItem }
        : null,
    },
  };

  const config = configs[type];
  const Icon = config.icon;

  return (
    <div className="flex flex-col items-center justify-center py-12 text-center">
      <div className="w-12 h-12 rounded-full bg-slate-100 flex items-center justify-center mb-4">
        <Icon className="w-6 h-6 text-slate-400" />
      </div>
      <h3 className="text-sm font-medium text-slate-900 mb-1">{config.title}</h3>
      <p className="text-xs text-slate-500 max-w-[200px] mb-4">{config.description}</p>
      {config.action && (
        <Button variant="outline" size="sm" onClick={config.action.onClick}>
          <config.action.icon className="w-3 h-3 mr-1" />
          {config.action.label}
        </Button>
      )}
    </div>
  );
}

// Source Badge Component
interface SourceBadgeProps {
  source: "real" | "mixed" | "mock" | "empty";
  showLabel?: boolean;
}

export function SourceBadge({ source, showLabel = true }: SourceBadgeProps) {
  const configs = {
    real: {
      color: "bg-emerald-100 text-emerald-700 border-emerald-200",
      label: "Real",
      icon: Database,
    },
    mixed: {
      color: "bg-blue-100 text-blue-700 border-blue-200",
      label: "Mixed",
      icon: Database,
    },
    mock: {
      color: "bg-amber-100 text-amber-700 border-amber-200",
      label: "Mock",
      icon: AlertCircle,
    },
    empty: {
      color: "bg-slate-100 text-slate-600 border-slate-200",
      label: "Empty",
      icon: Database,
    },
  };

  const config = configs[source];

  return (
    <Badge variant="outline" className={`text-xs ${config.color}`}>
      {showLabel ? config.label : <config.icon className="w-3 h-3" />}
    </Badge>
  );
}
