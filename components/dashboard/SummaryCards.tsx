"use client";

import { DashboardSummary } from "@/types/dashboard";
import { Card, CardContent } from "@/components/ui/card";
import {
  CheckCircle2,
  AlertTriangle,
  AlertCircle,
  CalendarDays,
  FileText,
} from "lucide-react";

interface SummaryCardsProps {
  summary: DashboardSummary;
}

export function SummaryCards({ summary }: SummaryCardsProps) {
  const cards = [
    {
      title: "Today's Focus",
      value: summary.todayKeyItemsCount,
      icon: CheckCircle2,
      color: "text-blue-600",
      bgColor: "bg-blue-50",
    },
    {
      title: "Next 7 Days",
      value: summary.nextSevenDaysEventsCount,
      icon: CalendarDays,
      color: "text-violet-600",
      bgColor: "bg-violet-50",
    },
    {
      title: "Red Projects",
      value: summary.redProjectsCount,
      icon: AlertCircle,
      color: "text-rose-600",
      bgColor: "bg-rose-50",
    },
    {
      title: "Yellow Projects",
      value: summary.yellowProjectsCount,
      icon: AlertTriangle,
      color: "text-amber-600",
      bgColor: "bg-amber-50",
    },
    {
      title: "Active Blockers",
      value: summary.activeBlockersCount,
      icon: FileText,
      color: "text-orange-600",
      bgColor: "bg-orange-50",
    },
  ];

  return (
    <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-4 mb-8">
      {cards.map((card) => (
        <Card key={card.title} className="border-0 shadow-sm">
          <CardContent className="p-4">
            <div className="flex items-start justify-between">
              <div>
                <p className="text-sm font-medium text-slate-500">
                  {card.title}
                </p>
                <p className="text-2xl font-bold text-slate-900 mt-1">
                  {card.value}
                </p>
              </div>
              <div
                className={`p-2 rounded-lg ${card.bgColor}`}
              >
                <card.icon className={`w-5 h-5 ${card.color}`} />
              </div>
            </div>
          </CardContent>
        </Card>
      ))}
    </div>
  );
}
