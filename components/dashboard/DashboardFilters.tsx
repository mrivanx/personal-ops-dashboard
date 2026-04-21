"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { X, Filter, Calendar, Target, AlertCircle } from "lucide-react";

export type FilterState = {
  projectType: string | "all";
  status: string | "all";
  dueWindow: string | "all";
  severity: string | "all";
};

const initialFilters: FilterState = {
  projectType: "all",
  status: "all",
  dueWindow: "all",
  severity: "all",
};

interface DashboardFiltersProps {
  onChange: (filters: FilterState) => void;
}

export function DashboardFilters({ onChange }: DashboardFiltersProps) {
  const [filters, setFilters] = useState<FilterState>(initialFilters);
  const [showFilters, setShowFilters] = useState(false);

  const updateFilter = (key: keyof FilterState, value: string | null) => {
    if (value === null) return;
    const newFilters = { ...filters, [key]: value };
    setFilters(newFilters);
    onChange(newFilters);
  };

  const clearFilters = () => {
    setFilters(initialFilters);
    onChange(initialFilters);
  };

  const hasActiveFilters = Object.values(filters).some((v) => v !== "all");

  const activeFilterCount = Object.values(filters).filter((v) => v !== "all").length;

  return (
    <div className="mb-6">
      <div className="flex items-center justify-between">
        <Button
          variant="outline"
          size="sm"
          onClick={() => setShowFilters(!showFilters)}
          className={showFilters ? "bg-slate-100" : ""}
        >
          <Filter className="w-4 h-4 mr-2" />
          Filters
          {activeFilterCount > 0 && (
            <Badge variant="secondary" className="ml-2 text-xs">
              {activeFilterCount}
            </Badge>
          )}
        </Button>

        {hasActiveFilters && (
          <Button variant="ghost" size="sm" onClick={clearFilters}>
            <X className="w-4 h-4 mr-1" />
            Clear
          </Button>
        )}
      </div>

      {showFilters && (
        <div className="mt-4 p-4 bg-slate-50 rounded-lg border border-slate-200">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            <div className="space-y-2">
              <label className="text-xs font-medium text-slate-500">Project Type</label>
              <Select
                value={filters.projectType}
                onValueChange={(v) => updateFilter("projectType", v)}
              >
                <SelectTrigger>
                  <SelectValue placeholder="All types" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All types</SelectItem>
                  <SelectItem value="travel">Travel</SelectItem>
                  <SelectItem value="business">Business</SelectItem>
                  <SelectItem value="teaching">Teaching</SelectItem>
                  <SelectItem value="application">Application</SelectItem>
                  <SelectItem value="operations">Operations</SelectItem>
                  <SelectItem value="personal">Personal</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <label className="text-xs font-medium text-slate-500">Status</label>
              <Select
                value={filters.status}
                onValueChange={(v) => updateFilter("status", v)}
              >
                <SelectTrigger>
                  <SelectValue placeholder="All statuses" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All statuses</SelectItem>
                  <SelectItem value="green">On Track</SelectItem>
                  <SelectItem value="yellow">Needs Attention</SelectItem>
                  <SelectItem value="red">Blocked / At Risk</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <label className="text-xs font-medium text-slate-500">Due Window</label>
              <Select
                value={filters.dueWindow}
                onValueChange={(v) => updateFilter("dueWindow", v)}
              >
                <SelectTrigger>
                  <SelectValue placeholder="Any time" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">Any time</SelectItem>
                  <SelectItem value="today">Today</SelectItem>
                  <SelectItem value="week">Next 7 days</SelectItem>
                  <SelectItem value="overdue">Overdue</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <label className="text-xs font-medium text-slate-500">Severity</label>
              <Select
                value={filters.severity}
                onValueChange={(v) => updateFilter("severity", v)}
              >
                <SelectTrigger>
                  <SelectValue placeholder="All" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All severities</SelectItem>
                  <SelectItem value="high">High</SelectItem>
                  <SelectItem value="medium">Medium</SelectItem>
                  <SelectItem value="low">Low</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>

          {/* Active filter chips */}
          {hasActiveFilters && (
            <div className="flex flex-wrap gap-2 mt-4 pt-4 border-t border-slate-200">
              {filters.projectType !== "all" && (
                <Badge variant="secondary" className="text-xs">
                  Type: {filters.projectType}
                  <button
                    onClick={() => updateFilter("projectType", "all")}
                    className="ml-1 hover:text-rose-500"
                  >
                    ×
                  </button>
                </Badge>
              )}
              {filters.status !== "all" && (
                <Badge
                  variant="secondary"
                  className={`text-xs ${
                    filters.status === "red"
                      ? "bg-rose-50 text-rose-700"
                      : filters.status === "yellow"
                      ? "bg-amber-50 text-amber-700"
                      : "bg-emerald-50 text-emerald-700"
                  }`}
                >
                  Status: {filters.status}
                  <button
                    onClick={() => updateFilter("status", "all")}
                    className="ml-1 hover:text-rose-500"
                  >
                    ×
                  </button>
                </Badge>
              )}
              {filters.dueWindow !== "all" && (
                <Badge variant="secondary" className="text-xs">
                  Due: {filters.dueWindow}
                  <button
                    onClick={() => updateFilter("dueWindow", "all")}
                    className="ml-1 hover:text-rose-500"
                  >
                    ×
                  </button>
                </Badge>
              )}
              {filters.severity !== "all" && (
                <Badge variant="secondary" className="text-xs">
                  Severity: {filters.severity}
                  <button
                    onClick={() => updateFilter("severity", "all")}
                    className="ml-1 hover:text-rose-500"
                  >
                    ×
                  </button>
                </Badge>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
