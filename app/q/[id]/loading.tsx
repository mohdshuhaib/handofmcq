import { Loader2 } from "lucide-react";

export default function QuizLoading() {
  return (
    <div className="min-h-screen bg-gradient-to-br from-indigo-50 via-white to-blue-50 flex flex-col items-center justify-center p-6">
      <div className="bg-white/95 backdrop-blur-sm rounded-3xl p-8 shadow-xl border border-slate-200/60 flex flex-col items-center gap-4 max-w-xs w-full text-center">
        <Loader2 className="w-10 h-10 text-blue-600 animate-spin" />
        <div>
          <h2 className="text-lg font-black text-slate-900">Loading Exam...</h2>
          <p className="text-xs text-slate-500 mt-1">Preparing your secure session</p>
        </div>
      </div>
    </div>
  );
}
