"use client";
import dynamic from "next/dynamic";
import { Skeleton } from "@/components/ui/skeleton";

/** The chart library is large, so it loads after the page's numbers and lists are already on screen. */
const loading = () => <Skeleton className="h-[19rem] rounded-xl" />;
export const IncomeExpenseChart = dynamic(() => import("./charts").then((m) => m.IncomeExpenseChart), { ssr: false, loading });
export const AdmissionsChart = dynamic(() => import("./charts").then((m) => m.AdmissionsChart), { ssr: false, loading });
export const AttendanceChart = dynamic(() => import("./charts").then((m) => m.AttendanceChart), { ssr: false, loading });
export const BatchDistributionChart = dynamic(() => import("./charts").then((m) => m.BatchDistributionChart), { ssr: false, loading });
