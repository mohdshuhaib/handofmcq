import { useState } from "react";
import { useRouter } from "next/navigation";
import { AlertTriangle, CheckCircle2, Clock, XCircle, Search, Medal, ChevronLeft, ChevronRight, Trash2, Loader2 } from "lucide-react";
import { deleteSubmission } from "../actions";
import { runNetworkSafeAction } from "@/utils/networkSafeAction";

// FIX: Add 'quiz' to the props interface to map IDs back to labels
export default function SubmissionsTable({
  submissions,
  questions,
  quiz,
  onDeleted,
}: {
  submissions: any[];
  questions: any[];
  quiz: any;
  onDeleted?: (id: string) => void;
}) {
  const router = useRouter();
  const [selectedSub, setSelectedSub] = useState<any | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<any | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  const handleDeleteOne = async () => {
    if (!deleteTarget) return;
    setIsDeleting(true);
    try {
      const res = await runNetworkSafeAction(
        () => deleteSubmission(quiz.id, deleteTarget.id),
        { timeoutMs: 15000 }
      );
      if (res.error) {
        alert(res.error);
      } else {
        const deletedId = deleteTarget.id;
        setDeleteTarget(null);
        if (selectedSub?.id === deletedId) setSelectedSub(null);
        onDeleted?.(deletedId);
        router.refresh();
      }
    } catch (err: any) {
      alert(err?.message || "Failed to delete result.");
    } finally {
      setIsDeleting(false);
    }
  };
  
  // Pagination State
  const [currentPage, setCurrentPage] = useState(1);
  const itemsPerPage = 10;
  
  const totalPages = Math.ceil(submissions.length / itemsPerPage);
  const paginatedSubmissions = submissions.slice(
    (currentPage - 1) * itemsPerPage,
    currentPage * itemsPerPage
  );

  const formatTime = (seconds: number) => {
    if (!seconds) return "--";
    const m = Math.floor(seconds / 60);
    const s = seconds % 60;
    return `${m}m ${s}s`;
  };

  if (submissions.length === 0) {
    return <div className="text-center py-16 bg-white rounded-2xl border border-slate-200 border-dashed"><p className="text-slate-500">No one has taken this quiz yet.</p></div>;
  }

  return (
    <>
      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-sm text-slate-500">
                <th className="p-4 font-semibold whitespace-nowrap">Rank</th>
                <th className="p-4 font-semibold whitespace-nowrap">Respondent</th>
                <th className="p-4 font-semibold whitespace-nowrap">Score</th>
                <th className="p-4 font-semibold whitespace-nowrap">Time Taken</th>
                <th className="p-4 font-semibold whitespace-nowrap">Status</th>
                <th className="p-4 font-semibold whitespace-nowrap text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {paginatedSubmissions.map((sub) => {
                const percentage = Math.round((sub.score / sub.total_points) * 100);
                return (
                  <tr key={sub.id} className="hover:bg-slate-50/50 transition-colors">
                    <td className="p-4">
                      {sub.rank === 1 ? <Medal className="w-6 h-6 text-yellow-500" /> :
                       sub.rank === 2 ? <Medal className="w-6 h-6 text-slate-400" /> :
                       sub.rank === 3 ? <Medal className="w-6 h-6 text-amber-600" /> :
                       <span className="font-bold text-slate-500 ml-2">#{sub.rank}</span>}
                    </td>
                    <td className="p-4">
                      <p className="font-bold text-slate-900">{sub.respondent_name}</p>

                      {/* FIX: Show exact labels and prevent duplicating the Name */}
                      <div className="mt-1 flex flex-wrap gap-1.5">
                        {sub.respondent_details && Object.entries(sub.respondent_details).map(([key, value], i) => {
                          // Prevent showing 'default_name' or any field value that perfectly matches the name
                          if (key === 'default_name' || value === sub.respondent_name) return null;

                          // Lookup the real label
                          const fieldDef = quiz.intro_fields?.find((f: any) => f.id === key);
                          const label = fieldDef ? fieldDef.label : key;

                          return (
                            <span key={i} className="inline-block text-[11px] font-semibold text-slate-600 bg-slate-100 px-2 py-0.5 rounded-md border border-slate-200/60">
                              {label}: <span className="font-normal">{String(value)}</span>
                            </span>
                          );
                        })}
                      </div>
                    </td>
                    <td className="p-4">
                      <div className="flex flex-col">
                        <span className="font-bold text-slate-900">{sub.score} / {sub.total_points}</span>
                        <span className="text-xs font-semibold text-slate-500">{percentage}%</span>
                      </div>
                    </td>
                    <td className="p-4 font-mono text-sm text-slate-600">
                      {formatTime(sub.time_taken_seconds)}
                    </td>
                    <td className="p-4">
                      {sub.cheat_warnings > 0 ? (
                        <span className="inline-flex items-center gap-1 text-xs font-bold text-orange-600 bg-orange-50 px-2 py-1 rounded-full border border-orange-100">
                          <AlertTriangle className="w-3 h-3" /> {sub.cheat_warnings} Warnings
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 text-xs font-bold text-green-600 bg-green-50 px-2 py-1 rounded-full border border-green-100">
                          <CheckCircle2 className="w-3 h-3" /> Clean
                        </span>
                      )}
                    </td>
                    <td className="p-4 text-right">
                      <div className="inline-flex items-center gap-2">
                        <button onClick={() => setSelectedSub(sub)} className="inline-flex items-center gap-1.5 text-sm font-semibold text-blue-600 hover:text-blue-800 bg-blue-50 hover:bg-blue-100 px-3 py-1.5 rounded-lg transition-colors">
                          <Search className="w-4 h-4" /> View Paper
                        </button>
                        <button
                          onClick={() => setDeleteTarget(sub)}
                          className="inline-flex items-center gap-1 text-sm font-semibold text-red-600 hover:text-red-700 bg-red-50 hover:bg-red-100 p-1.5 rounded-lg transition-colors"
                          title="Delete Result"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        
        {/* Pagination Controls */}
        {totalPages > 1 && (
          <div className="p-4 border-t border-slate-200 flex items-center justify-between bg-slate-50">
            <span className="text-sm text-slate-500 font-medium">
              Showing {(currentPage - 1) * itemsPerPage + 1} to {Math.min(currentPage * itemsPerPage, submissions.length)} of {submissions.length} entries
            </span>
            <div className="flex items-center gap-2">
              <button 
                onClick={() => setCurrentPage(p => Math.max(1, p - 1))}
                disabled={currentPage === 1}
                className="p-1.5 rounded-lg border border-slate-200 bg-white text-slate-600 hover:bg-slate-100 disabled:opacity-50 disabled:cursor-not-allowed"
              >
                <ChevronLeft className="w-5 h-5" />
              </button>
              <span className="text-sm font-bold text-slate-700 px-3">
                Page {currentPage} of {totalPages}
              </span>
              <button 
                onClick={() => setCurrentPage(p => Math.min(totalPages, p + 1))}
                disabled={currentPage === totalPages}
                className="p-1.5 rounded-lg border border-slate-200 bg-white text-slate-600 hover:bg-slate-100 disabled:opacity-50 disabled:cursor-not-allowed"
              >
                <ChevronRight className="w-5 h-5" />
              </button>
            </div>
          </div>
        )}
      </div>

      {/* --- DELETE SINGLE RESULT MODAL --- */}
      {deleteTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-sm">
          <div className="bg-white rounded-2xl shadow-2xl max-w-md w-full p-6 border border-slate-200">
            <div className="w-12 h-12 rounded-2xl bg-red-100 text-red-600 flex items-center justify-center mb-4">
              <AlertTriangle className="w-6 h-6" />
            </div>
            <h3 className="text-xl font-black text-slate-900">Delete Result?</h3>
            <p className="text-sm text-slate-600 mt-2 leading-relaxed">
              Are you sure you want to permanently delete the result for <strong>{deleteTarget.respondent_name}</strong> ({deleteTarget.score} / {deleteTarget.total_points})? This cannot be undone.
            </p>
            <div className="flex gap-3 mt-6">
              <button
                type="button"
                onClick={() => setDeleteTarget(null)}
                disabled={isDeleting}
                className="flex-1 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-sm disabled:opacity-50"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleDeleteOne}
                disabled={isDeleting}
                className="flex-1 py-2.5 rounded-xl bg-red-600 hover:bg-red-700 text-white font-bold text-sm flex items-center justify-center gap-2 disabled:opacity-70"
              >
                {isDeleting ? (
                  <><Loader2 className="w-4 h-4 animate-spin" /> Deleting...</>
                ) : (
                  "Delete"
                )}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* --- RESPONDENT PAPER MODAL --- */}
      {selectedSub && (
        <div className="fixed inset-0 z-50 flex items-center font-anek justify-center p-4 bg-slate-900/60 backdrop-blur-sm">
          <div className="bg-white rounded-2xl shadow-xl w-full max-w-2xl max-h-[90vh] flex flex-col overflow-hidden animate-in zoom-in-95 duration-200">

            {/* Modal Header */}
            <div className="p-6 border-b border-slate-100 flex justify-between items-center bg-slate-50">
              <div>
                <h3 className="text-xl font-bold text-slate-900">{selectedSub.respondent_name}'s Paper</h3>
                <p className="text-sm font-medium text-slate-500">Score: {selectedSub.score} | Time: {formatTime(selectedSub.time_taken_seconds)}</p>
              </div>
              <button onClick={() => setSelectedSub(null)} className="p-2 text-slate-400 hover:text-slate-600 bg-white rounded-full shadow-sm border border-slate-200">
                <XCircle className="w-6 h-6" />
              </button>
            </div>

            {/* Modal Body: The Questions */}
            <div className="p-6 overflow-y-auto space-y-6">
              {questions.map((q, i) => {
                const selectedOptionId = selectedSub.answers[q.id];
                const correctOption = q.options.find((o: any) => o.is_correct);
                const isCorrect = selectedOptionId === correctOption?.id;

                return (
                  <div key={q.id} className={`p-4 rounded-xl border ${isCorrect ? 'border-green-200 bg-green-50/30' : 'border-red-200 bg-red-50/30'}`}>
                    <div className="flex gap-3 mb-4">
                      {isCorrect ? <CheckCircle2 className="w-5 h-5 text-green-500 shrink-0 mt-0.5" /> : <XCircle className="w-5 h-5 text-red-500 shrink-0 mt-0.5" />}
                      <h4 className="font-semibold text-slate-900">{i + 1}. {q.question_text}</h4>
                    </div>

                    <div className="space-y-2 pl-8">
                      {q.options.map((opt: any) => {
                        const isSelected = selectedOptionId === opt.id;
                        return (
                          <div key={opt.id} className={`p-2 rounded-lg text-sm flex items-center justify-between ${
                            opt.is_correct ? 'bg-green-100 text-green-800 font-bold border border-green-200' :
                            isSelected && !isCorrect ? 'bg-red-100 text-red-800 font-bold border border-red-200' : 'bg-white border border-slate-200 text-slate-600'
                          }`}>
                            <span>{opt.option_text}</span>
                            {opt.is_correct && <span className="text-[10px] uppercase tracking-wider bg-green-200/50 px-2 py-0.5 rounded">Correct Answer</span>}
                            {isSelected && !opt.is_correct && <span className="text-[10px] uppercase tracking-wider bg-red-200/50 px-2 py-0.5 rounded">They Picked</span>}
                          </div>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </>
  );
}