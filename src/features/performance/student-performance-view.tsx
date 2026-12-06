"use client";

import { useState } from "react";
import dynamic from "next/dynamic";
import {
  TrendingUp,
  BarChart3,
  BookOpen,
  Calendar,
  Award,
  Layers,
  ArrowUpRight,
  ArrowDownRight,
  Minus,
} from "lucide-react";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Card, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import type { StudentPerformanceData } from "./types";
import { PerformanceSummaryCards } from "./performance-summary-cards";
import { SubjectMasteryCards } from "./subject-mastery-cards";
import { ExamHistoryTable } from "./exam-history-table";
import { ProgressJourneyCard } from "./progress-journey-card";

// The chart library is large: load it after the summary is on screen.
const chartLoading = () => <Skeleton className="h-80 rounded-xl" />;
const PerformanceTrendChart = dynamic(() => import("./performance-trend-chart").then((m) => m.PerformanceTrendChart), { ssr: false, loading: chartLoading });
const SubjectProgressionChart = dynamic(() => import("./subject-progression-chart").then((m) => m.SubjectProgressionChart), { ssr: false, loading: chartLoading });

export function StudentPerformanceView({ data }: { data: StudentPerformanceData }) {
  const { student, summary, timeline, subject_trends } = data;
  const [activeTab, setActiveTab] = useState("overview");

  const isImproving = summary.trend === "improving";
  const isDeclining = summary.trend === "declining";
  const w = summary.trend_window;
  const recentText = w === 1 ? "Latest exam" : `Last ${w} exams average`;
  const priorText = w === 1 ? "the exam before" : `the ${w} before`;
  const sinceFirst = `${summary.net_improvement >= 0 ? "Up" : "Down"} ${Math.abs(summary.net_improvement)}% since the first exam.`;
  const dipNote = summary.latest_dip
    ? ` The latest exam was ${Math.abs(summary.latest_delta ?? 0)}% lower than the one before, so keep an eye on the next one.`
    : "";

  return (
    <div className="space-y-6">
      {/* Dynamic Performance Headline Banner */}
      {summary.total_exams > 0 && (
        <div
          className={`rounded-xl border p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
            isImproving
              ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-950 dark:text-emerald-200"
              : isDeclining
              ? "border-destructive/30 bg-destructive/10 text-destructive-foreground dark:text-red-200"
              : "border-border bg-muted/30 text-foreground"
          }`}
        >
          <div className="flex items-center gap-3">
            <span
              className={`rounded-full p-2 ${
                isImproving
                  ? "bg-emerald-500/20 text-emerald-600 dark:text-emerald-400"
                  : isDeclining
                  ? "bg-destructive/20 text-destructive"
                  : "bg-muted text-muted-foreground"
              }`}
            >
              {isImproving ? (
                <ArrowUpRight className="size-5" />
              ) : isDeclining ? (
                <ArrowDownRight className="size-5" />
              ) : (
                <Minus className="size-5" />
              )}
            </span>
            <div>
              <h2 className="font-bold text-base sm:text-lg">
                {summary.total_exams < 2
                  ? "First exam recorded — progress tracking starts with the next one"
                  : isImproving
                  ? "Improving"
                  : isDeclining
                  ? "Going down"
                  : "Steady"}
              </h2>
              <p className="text-xs opacity-90 mt-0.5">
                {summary.total_exams < 2
                  ? `Scored ${summary.current_percentage}% in ${summary.latest_exam_name}.`
                  : `${recentText} ${summary.recent_average}%, compared with ${summary.prior_average}% for ${priorText}. ${sinceFirst}${dipNote}${
                      isDeclining ? " Extra practice in the weaker subjects will help." : ""
                    }`}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 self-start sm:self-auto text-xs font-semibold">
            <span className="whitespace-nowrap rounded-full bg-background/80 px-3 py-1 shadow-xs border">
              Passed {summary.passed_exams} of {summary.total_exams} exams
            </span>
          </div>
        </div>
      )}

      {/* Top 5 KPI Cards */}
      <PerformanceSummaryCards summary={summary} />

      {/* Main Analysis Tabs */}
      <Tabs value={activeTab} onValueChange={setActiveTab} className="space-y-4">
        <TabsList className="max-w-full justify-start overflow-x-auto [scrollbar-width:none]">
          <TabsTrigger value="overview" className="gap-1.5">
            <BarChart3 className="hidden size-3.5 sm:block" />
            <span className="sm:hidden">Overview</span>
            <span className="hidden sm:inline">Overview</span>
          </TabsTrigger>
          <TabsTrigger value="subjects" className="gap-1.5">
            <BookOpen className="hidden size-3.5 sm:block" />
            <span className="sm:hidden">Subjects ({subject_trends.length})</span>
            <span className="hidden sm:inline">Subjects ({subject_trends.length})</span>
          </TabsTrigger>
          <TabsTrigger value="history" className="gap-1.5">
            <Layers className="hidden size-3.5 sm:block" />
            <span className="sm:hidden">History ({timeline.length})</span>
            <span className="hidden sm:inline">All exams & report cards ({timeline.length})</span>
          </TabsTrigger>
        </TabsList>

        {/* Tab 1: Progression Overview */}
        <TabsContent value="overview" className="space-y-6">
          <ProgressJourneyCard summary={summary} subjectTrends={subject_trends} />
          <PerformanceTrendChart timeline={timeline} />
        </TabsContent>

        {/* Tab 2: Subject Mastery */}
        <TabsContent value="subjects" className="space-y-6">
          <SubjectMasteryCards subjectTrends={subject_trends} />
          <SubjectProgressionChart timeline={timeline} subjectTrends={subject_trends} />
        </TabsContent>

        {/* Tab 3: Detailed Exam History */}
        <TabsContent value="history" className="space-y-6">
          <ExamHistoryTable student={student} timeline={timeline} summary={summary} />
        </TabsContent>
      </Tabs>
    </div>
  );
}
