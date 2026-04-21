"use client";

import { useMemo, useState } from "react";
import { useDashboard } from "@/lib/dashboard-context";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Button } from "@/components/ui/button";
import { generateFullBriefing } from "@/lib/briefing";
import {
  appendToDailyNote,
  createNoteInObsidian,
} from "@/integrations/obsidian/uri";
import {
  generateDailyBriefTemplate,
  generateDailyNoteAppend,
} from "@/integrations/obsidian/templates";
import {
  AlertCircle,
  Calendar,
  Clock,
  Flame,
  Target,
  AlertTriangle,
  CheckCircle2,
  TrendingUp,
  ArrowRight,
  FileText,
  Send,
} from "lucide-react";

export function BriefingPanel() {
  const { projects, actionItems, blockers, timelineEvents } = useDashboard();
  const [sentToObsidian, setSentToObsidian] = useState(false);

  const briefing = useMemo(
    () => generateFullBriefing(projects, actionItems, blockers, timelineEvents),
    [projects, actionItems, blockers, timelineEvents]
  );

  const formatTime = (timeStr: string) => {
    const date = new Date(timeStr);
    return date.toLocaleTimeString("en-US", {
      hour: "numeric",
      minute: "2-digit",
      hour12: true,
    });
  };

  const handleSendToObsidian = () => {
    const today = new Date().toISOString().split("T")[0];
    const noteTitle = `Dashboard/Briefing ${today}`;
    const content = generateDailyBriefTemplate({
      date: today,
      summary: briefing.today.summary,
      priorities: briefing.today.topPriority,
      risks: [...briefing.risks.redProjects, ...briefing.risks.imminentDeadlines.map(d => d.title)],
      preparationNeeded: briefing.outlook.preparationNeeded,
      stats: briefing.today.stats,
    });

    const uri = createNoteInObsidian(noteTitle, content);
    window.location.href = uri;
    setSentToObsidian(true);
    setTimeout(() => setSentToObsidian(false), 3000);
  };

  const handleAppendToDaily = () => {
    const appendContent = generateDailyNoteAppend({
      briefingItems: [
        { title: "Today's Summary", priority: "high", content: briefing.today.summary },
        { title: "Active Risks", priority: briefing.risks.criticalCount > 0 ? "high" : "medium", content: `${briefing.risks.criticalCount} critical risks` },
      ],
      actionItems: actionItems.filter(a => a.status !== "done").slice(0, 5).map(a => ({ title: a.title, priority: a.priority })),
      riskSummary: blockers.filter(b => !b.resolved && b.severity === "high").map(b => ({ title: b.title, severity: b.severity })),
    });

    const uri = appendToDailyNote(appendContent);
    window.location.href = uri;
    setSentToObsidian(true);
    setTimeout(() => setSentToObsidian(false), 3000);
  };

  return (
    <Card className="border-0 shadow-sm bg-gradient-to-br from-slate-50 via-white to-slate-50">
      <CardHeader className="pb-4">
        <div className="flex items-center justify-between">
          <CardTitle className="text-base font-semibold flex items-center gap-2">
            <div className="w-2 h-2 rounded-full bg-emerald-500" />
            Operations Briefing
            <span className="text-xs text-slate-400 font-normal">
              Generated {formatTime(briefing.generatedAt)}
            </span>
          </CardTitle>
          <div className="flex items-center gap-2">
            <Button
              variant="ghost"
              size="sm"
              className="h-8 text-xs"
              onClick={handleAppendToDaily}
              disabled={sentToObsidian}
            >
              <FileText className="w-3 h-3 mr-1" />
              {sentToObsidian ? "Sent!" : "Append Daily"}
            </Button>
            <Button
              variant="outline"
              size="sm"
              className="h-8 text-xs"
              onClick={handleSendToObsidian}
              disabled={sentToObsidian}
            >
              <Send className="w-3 h-3 mr-1" />
              {sentToObsidian ? "Sent!" : "Send to Obsidian"}
            </Button>
          </div>
        </div>
      </CardHeader>
      <CardContent className="pt-0">
        <ScrollArea className="h-[400px] pr-4">
          <div className="space-y-6">
            {/* Today Summary */}
            <div className="p-4 bg-blue-50/70 rounded-lg border border-blue-100">
              <div className="flex items-center gap-2 mb-2">
                <Clock className="w-4 h-4 text-blue-600" />
                <h3 className="font-semibold text-blue-900">Today</h3>
              </div>
              <p className="text-sm text-blue-800 mb-3">{briefing.today.summary}</p>
              <div className="flex flex-wrap gap-2">
                <Badge variant="secondary" className="bg-white/70">
                  {briefing.today.stats.dueToday} due today
                </Badge>
                {briefing.today.stats.overdue > 0 && (
                  <Badge variant="outline" className="border-rose-200 text-rose-600">
                    {briefing.today.stats.overdue} overdue
                  </Badge>
                )}
                {briefing.today.stats.criticalEvents > 0 && (
                  <Badge variant="outline" className="border-amber-200 text-amber-600">
                    {briefing.today.stats.criticalEvents} critical
                  </Badge>
                )}
              </div>
              {briefing.today.topPriority.length > 0 && (
                <div className="mt-3 pt-3 border-t border-blue-200/50">
                  <p className="text-xs font-medium text-blue-700 mb-1">Top priorities:</p>
                  <ul className="text-xs text-blue-800 space-y-1">
                    {briefing.today.topPriority.map((item, i) => (
                      <li key={i} className="flex items-center gap-1">
                        <Target className="w-3 h-3" />
                        {item}
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>

            {/* Week Outlook */}
            <div>
              <div className="flex items-center gap-2 mb-3">
                <Calendar className="w-4 h-4 text-violet-600" />
                <h3 className="font-semibold text-slate-900">Next 7 Days</h3>
              </div>
              <p className="text-sm text-slate-600 mb-3">{briefing.outlook.headline}</p>

              {briefing.outlook.keyDays.length > 0 && (
                <div className="space-y-2">
                  {briefing.outlook.keyDays.slice(0, 4).map((day, i) => (
                    <div key={i} className="p-2 bg-slate-50 rounded border border-slate-100">
                      <p className="text-xs font-medium text-slate-700">{day.day}</p>
                      <ul className="text-xs text-slate-500 mt-1">
                        {day.events.map((evt, j) => (
                          <li key={j} className="flex items-center gap-1">
                            <ArrowRight className="w-3 h-3" />
                            {evt}
                          </li>
                        ))}
                      </ul>
                    </div>
                  ))}
                </div>
              )}

              {briefing.outlook.preparationNeeded.length > 0 && (
                <div className="mt-3 p-2 bg-amber-50 rounded border border-amber-100">
                  <p className="text-xs font-medium text-amber-800 flex items-center gap-1">
                    <AlertTriangle className="w-3 h-3" />
                    Prep needed
                  </p>
                  <ul className="text-xs text-amber-700 mt-1">
                    {briefing.outlook.preparationNeeded.map((item, i) => (
                      <li key={i}>• {item}</li>
                    ))}
                  </ul>
                </div>
              )}
            </div>

            {/* Risk Radar */}
            <div>
              <div className="flex items-center gap-2 mb-3">
                <Flame className="w-4 h-4 text-rose-600" />
                <h3 className="font-semibold text-slate-900">Risk Radar</h3>
                {briefing.risks.criticalCount > 0 && (
                  <Badge variant="outline" className="border-rose-200 text-rose-600 text-xs">
                    {briefing.risks.criticalCount} critical
                  </Badge>
                )}
              </div>

              {briefing.risks.redProjects.length > 0 && (
                <div className="mb-2">
                  <p className="text-xs text-slate-500 mb-1">Red projects:</p>
                  <div className="flex flex-wrap gap-1">
                    {briefing.risks.redProjects.map((name, i) => (
                      <Badge key={i} variant="secondary" className="text-xs bg-rose-50 text-rose-700">
                        {name}
                      </Badge>
                    ))}
                  </div>
                </div>
              )}

              {briefing.risks.imminentDeadlines.length > 0 && (
                <div className="mb-2">
                  <p className="text-xs text-slate-500 mb-1">Due within 72h:</p>
                  <ul className="text-xs text-slate-700 space-y-1">
                    {briefing.risks.imminentDeadlines.map((item, i) => (
                      <li key={i} className="flex items-center gap-2">
                        <AlertCircle className="w-3 h-3 text-amber-500" />
                        {item.title}
                        <span className="text-slate-400">•</span>
                        <span className="text-slate-500">{item.due}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {briefing.risks.highBlockers.length > 0 && (
                <div>
                  <p className="text-xs text-slate-500 mb-1">High severity blockers:</p>
                  <ul className="text-xs text-slate-700">
                    {briefing.risks.highBlockers.map((blocker, i) => (
                      <li key={i}>• {blocker}</li>
                    ))}
                  </ul>
                </div>
              )}

              {briefing.risks.criticalCount === 0 && (
                <p className="text-sm text-slate-400">No critical risks detected.</p>
              )}
            </div>

            {/* Attention Needed */}
            <div>
              <div className="flex items-center gap-2 mb-3">
                <TrendingUp className="w-4 h-4 text-amber-600" />
                <h3 className="font-semibold text-slate-900">Needs Attention</h3>
              </div>

              {briefing.attention.stalled.length > 0 && (
                <div className="mb-2">
                  <p className="text-xs text-slate-500 mb-1">Stalled (no update 7+ days):</p>
                  <div className="flex flex-wrap gap-1">
                    {briefing.attention.stalled.map((name, i) => (
                      <Badge key={i} variant="outline" className="text-xs">
                        {name}
                      </Badge>
                    ))}
                  </div>
                </div>
              )}

              {briefing.attention.noNextAction.length > 0 && (
                <div className="mb-2">
                  <p className="text-xs text-slate-500 mb-1">No next action defined:</p>
                  <div className="flex flex-wrap gap-1">
                    {briefing.attention.noNextAction.map((name, i) => (
                      <Badge key={i} variant="outline" className="text-xs text-slate-400">
                        {name}
                      </Badge>
                    ))}
                  </div>
                </div>
              )}

              {briefing.attention.highBlockerCount.length > 0 && (
                <div>
                  <p className="text-xs text-slate-500 mb-1">Multiple blockers:</p>
                  <ul className="text-xs text-slate-700">
                    {briefing.attention.highBlockerCount.map((item, i) => (
                      <li key={i}>• {item.name} ({item.count} blockers)</li>
                    ))}
                  </ul>
                </div>
              )}

              {briefing.attention.stalled.length === 0 &&
                briefing.attention.noNextAction.length === 0 &&
                briefing.attention.highBlockerCount.length === 0 && (
                  <p className="text-sm text-slate-400 flex items-center gap-1">
                    <CheckCircle2 className="w-4 h-4" />
                    All projects on track
                  </p>
                )}
            </div>
          </div>
        </ScrollArea>
      </CardContent>
    </Card>
  );
}
