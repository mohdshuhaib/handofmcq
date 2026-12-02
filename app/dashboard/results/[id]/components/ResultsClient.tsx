"use client";

import { useMemo, useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { Download, Trash2, AlertTriangle, Loader2 } from "lucide-react";
import * as XLSX from "xlsx";
import StatCards from "./StatCards";
import SubmissionsTable from "./SubmissionsTable";
import QuestionAnalytics from "./QuestionAnalytics";
import { deleteAllSubmissions } from "../actions";
import { runNetworkSafeAction } from "@/utils/networkSafeAction";

interface Props {
  quiz: any;
  submissions: any[];
  questions: any[];
}

export default function ResultsClient({ quiz, submissions, questions }: Props) {
  const router = useRouter();
  const [localSubmissions, setLocalSubmissions] = useState<any[]>(submissions);
  const [showDeleteAllModal, setShowDeleteAllModal] = useState(false);
  const [isDeletingAll, setIsDeletingAll] = useState(false);

  useEffect(() => {
    setLocalSubmissions(submissions);
  }, [submissions]);

  const handleDeleteAll = async () => {
    setIsDeletingAll(true);
    try {
      const res = await runNetworkSafeAction(() => deleteAllSubmissions(quiz.id), { timeoutMs: 15000 });
      if (res.error) {
        alert(res.error);
      } else {
        setLocalSubmissions([]);
        setShowDeleteAllModal(false);
        router.refresh();
      }
    } catch (err: any) {
      alert(err?.message || "Failed to delete all results.");
    } finally {
      setIsDeletingAll(false);
    }
  };

  // RANKING LOGIC: Sort by Score (Desc), then by Time Taken (Asc)
  const rankedSubmissions = useMemo(() => {
    return [...localSubmissions]
      .sort((a, b) => {
        if (b.score !== a.score) return b.score - a.score; // Highest score first
        // Tie-breaker: Lowest time first
        return (a.time_taken_seconds || 999999) - (b.time_taken_seconds || 999999);
      })
      .map((sub, index) => ({ ...sub, rank: index + 1 })); // Assign Rank 1, 2, 3...
  }, [localSubmissions]);

  const handleExportToExcel = () => {
    const excelData = rankedSubmissions.map(sub => {
      const percentage = Math.round((sub.score / sub.total_points) * 100);
      const minutes = Math.floor((sub.time_taken_seconds || 0) / 60);
      const seconds = (sub.time_taken_seconds || 0) % 60;

      let baseData: any = {
        "Rank": sub.rank,
        "Name": sub.respondent_name,
        "Score": sub.score,
        "Total Points": sub.total_points,
        "Percentage": `${percentage}%`,
        "Time Taken": `${minutes}m ${seconds}s`,
        "Cheating Warnings": sub.cheat_warnings,
        "Submitted": new Date(sub.submitted_at).toLocaleString()
      };

      // Exact Custom Data mapping (Using real labels instead of IDs)
      if (sub.respondent_details) {
        Object.entries(sub.respondent_details).forEach(([key, value]) => {
          // Skip default name or exact duplicate of the main respondent name
          if (key === 'default_name' || value === sub.respondent_name) return;

          // Map ID to the actual custom label creator wrote
          const fieldDef = quiz.intro_fields?.find((f: any) => f.id === key);
          const label = fieldDef ? fieldDef.label : key;

          // Show pure data
          baseData[label] = value;
        });
      }

      return baseData;
    });

    const worksheet = XLSX.utils.json_to_sheet(excelData);
    const workbook = XLSX.utils.book_new();

    worksheet["!cols"] = [ { wch: 5 }, { wch: 20 }, { wch: 8 }, { wch: 12 }, { wch: 10 }, { wch: 12 }, { wch: 18 }, { wch: 20 } ];
    XLSX.utils.book_append_sheet(workbook, worksheet, "Results");

    const safeTitle = quiz.title.replace(/[^a-z0-9]/gi, '_').toLowerCase();
    XLSX.writeFile(workbook, `${safeTitle}_results.xlsx`);
  };

  return (
    <div>
      <div className="flex flex-wrap justify-end gap-3 mb-6">
        <button
          onClick={() => setShowDeleteAllModal(true)}
          disabled={submissions.length === 0}
          className="flex items-center gap-2 px-4 py-2.5 bg-red-50 text-red-600 border border-red-200 text-sm font-semibold rounded-lg hover:bg-red-100 transition-colors disabled:opacity-50 disabled:cursor-not-allowed shadow-sm"
        >
          <Trash2 className="w-4 h-4" /> Delete All Results
        </button>
        <button
          onClick={handleExportToExcel}
          disabled={submissions.length === 0}
          className="flex items-center gap-2 px-5 py-2.5 bg-slate-900 text-white text-sm font-semibold rounded-lg hover:bg-slate-800 transition-colors disabled:opacity-50 disabled:cursor-not-allowed shadow-sm"
        >
          <Download className="w-4 h-4" /> Export Leaderboard
        </button>
      </div>

      {/* Delete All Confirmation Modal */}
      {showDeleteAllModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-sm">
          <div className="bg-white rounded-2xl shadow-2xl max-w-md w-full p-6 border border-slate-200">
            <div className="w-12 h-12 rounded-2xl bg-red-100 text-red-600 flex items-center justify-center mb-4">
              <AlertTriangle className="w-6 h-6" />
            </div>
            <h3 className="text-xl font-black text-slate-900">Delete All Results?</h3>
            <p className="text-sm text-slate-600 mt-2 leading-relaxed">
              This will permanently delete all <strong>{submissions.length}</strong> submission(s) for <strong>{quiz.title}</strong> from the database. This action cannot be undone.
            </p>
            <div className="flex gap-3 mt-6">
              <button
                type="button"
                onClick={() => setShowDeleteAllModal(false)}
                disabled={isDeletingAll}
                className="flex-1 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-sm disabled:opacity-50"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleDeleteAll}
                disabled={isDeletingAll}
                className="flex-1 py-2.5 rounded-xl bg-red-600 hover:bg-red-700 text-white font-bold text-sm flex items-center justify-center gap-2 disabled:opacity-70"
              >
                {isDeletingAll ? (
                  <><Loader2 className="w-4 h-4 animate-spin" /> Deleting...</>
                ) : (
                  "Delete All"
                )}
              </button>
            </div>
          </div>
        </div>
      )}

      <StatCards submissions={rankedSubmissions} />

      <h2 className="text-xl font-bold text-slate-900 mb-4 mt-8">Live Leaderboard</h2>
      {/* Pass the quiz object here so we can read the field labels! */}
      <SubmissionsTable
        submissions={rankedSubmissions}
        questions={questions}
        quiz={quiz}
        onDeleted={(deletedId) =>
          setLocalSubmissions((prev) => prev.filter((s) => s.id !== deletedId))
        }
      />

      <div className="mt-12">
        <QuestionAnalytics questions={questions} submissions={rankedSubmissions} />
      </div>
    </div>
  );
}