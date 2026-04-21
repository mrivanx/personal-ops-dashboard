"use client";

import { TimelineEvent } from "@/types/dashboard";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import { EmptyState, SourceBadge } from "./EmptyState";
import { isDemoMode } from "@/integrations/bootstrap";
import {
  CalendarDays,
  Clock,
  CreditCard,
  Plane,
  FileCheck,
  Bell,
} from "lucide-react";

interface NextSevenDaysPanelProps {
  events: TimelineEvent[];
}

interface NextSevenDaysPanelProps {
  events: TimelineEvent[];
}

const eventTypeIcons = {
  meeting: Clock,
  deadline: CalendarDays,
  payment: CreditCard,
  trip: Plane,
  submission: FileCheck,
  reminder: Bell,
};

const eventTypeLabels = {
  meeting: "Meeting",
  deadline: "Deadline",
  payment: "Payment",
  trip: "Travel",
  submission: "Submission",
  reminder: "Reminder",
};

const eventTypeColors = {
  meeting: "bg-violet-50 text-violet-600 border-violet-200",
  deadline: "bg-rose-50 text-rose-600 border-rose-200",
  payment: "bg-emerald-50 text-emerald-600 border-emerald-200",
  trip: "bg-blue-50 text-blue-600 border-blue-200",
  submission: "bg-amber-50 text-amber-600 border-amber-200",
  reminder: "bg-slate-50 text-slate-600 border-slate-200",
};

export function NextSevenDaysPanel({ events }: NextSevenDaysPanelProps) {
  const sortedEvents = [...events].sort(
    (a, b) => new Date(a.startAt).getTime() - new Date(b.startAt).getTime()
  );

  const isDemo = isDemoMode();
  const hasRealData = events.length > 0 && !isDemo;

  const formatEventDate = (dateStr: string) => {
    const date = new Date(dateStr);
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const eventDate = new Date(date);
    eventDate.setHours(0, 0, 0, 0);

    const daysDiff = Math.floor(
      (eventDate.getTime() - today.getTime()) / (1000 * 60 * 60 * 24)
    );

    if (daysDiff === 0) return "Today";
    if (daysDiff === 1) return "Tomorrow";
    if (daysDiff <= 7) {
      return date.toLocaleDateString("en-US", { weekday: "short" });
    }
    return date.toLocaleDateString("en-US", { month: "short", day: "numeric" });
  };

  const formatTime = (dateStr: string) => {
    const date = new Date(dateStr);
    return date.toLocaleTimeString("en-US", {
      hour: "numeric",
      minute: "2-digit",
      hour12: true,
    });
  };

  return (
    <Card className="border-0 shadow-sm h-full">
      <CardHeader className="pb-3">
        <div className="flex items-center justify-between">
          <CardTitle className="text-base font-semibold flex items-center gap-2">
            <div className="w-2 h-2 rounded-full bg-violet-500" />
            Next 7 Days
          </CardTitle>
          <SourceBadge source={isDemo ? "mock" : hasRealData ? "real" : "empty"} />
        </div>
      </CardHeader>
      <CardContent className="pt-0">
        <ScrollArea className="h-[300px] pr-4">
          <div className="space-y-2">
            {sortedEvents.length === 0 ? (
              <EmptyState
                type={isDemo ? "no-data" : "not-synced"}
                panelName="Next 7 Days"
              />
            ) : (
              sortedEvents.map((event) => {
                const Icon = eventTypeIcons[event.type];
                const hasTime = event.startAt.includes("T");

                return (
                  <div
                    key={event.id}
                    className={`flex items-start gap-3 p-3 rounded-lg border ${
                      event.critical
                        ? "border-rose-200 bg-rose-50/30"
                        : "border-slate-200 hover:border-slate-300"
                    } transition-colors`}
                  >
                    <div
                      className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 ${
                        eventTypeColors[event.type].split(" ")[0]
                      }`}
                    >
                      <Icon
                        className={`w-4 h-4 ${
                          eventTypeColors[event.type].split(" ")[1]
                        }`}
                      />
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2">
                        <p className="text-sm font-medium text-slate-900">
                          {event.title}
                        </p>
                        {event.critical && (
                          <Badge
                            variant="outline"
                            className="text-xs border-rose-200 text-rose-600"
                          >
                            Critical
                          </Badge>
                        )}
                      </div>
                      <div className="flex items-center gap-2 mt-1">
                        <span className="text-xs font-medium text-slate-600">
                          {formatEventDate(event.startAt)}
                        </span>
                        {hasTime && (
                          <>
                            <span className="text-slate-300">•</span>
                            <span className="text-xs text-slate-500">
                              {formatTime(event.startAt)}
                            </span>
                          </>
                        )}
                      </div>
                      <Badge
                        variant="outline"
                        className={`text-xs mt-2 font-normal ${eventTypeColors[event.type]}`}
                      >
                        {eventTypeLabels[event.type]}
                      </Badge>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </ScrollArea>
      </CardContent>
    </Card>
  );
}
