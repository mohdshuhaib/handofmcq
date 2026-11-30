import { Loader2 } from "lucide-react";

export default function DashboardLoading() {
  return (
    <div className="max-w-6xl mx-auto py-8 space-y-6 animate-pulse">
      <div className="flex items-center gap-3">
        <Loader2 className="w-6 h-6 text-blue-600 animate-spin" />
        <span className="text-sm font-bold text-slate-600">Loading workspace...</span>
      </div>

      <div className="grid gap-4 md:gap-6 grid-cols-1 sm:grid-cols-3">
        <div className="h-28 bg-white rounded-2xl border border-slate-200/70" />
        <div className="h-28 bg-white rounded-2xl border border-slate-200/70" />
        <div className="h-28 bg-white rounded-2xl border border-slate-200/70" />
      </div>

      <div className="h-64 bg-white rounded-2xl border border-slate-200/70" />
    </div>
  );
}
