"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import {
  Users, FileQuestion, AlertTriangle, Trash2, Search, Eye, X,
  ShieldAlert, CheckCircle2, Loader2, Database, ChevronLeft, ChevronRight
} from "lucide-react";
import { adminDeleteQuiz, adminDeleteUser, adminDeleteOrphans } from "./actions";
import { getLocalizedText } from "@/utils/quizLanguages";

interface AdminClientProps {
  adminEmail: string;
  rpcAvailable: boolean;
  users: any[];
  quizzes: any[];
  orphans: {
    quizzes: any[];
    questions: any[];
    options: any[];
    submissions: any[];
  };
  totals: {
    users: number;
    quizzes: number;
    questions: number;
    options: number;
    submissions: number;
  };
}

export default function AdminClient({
  adminEmail,
  rpcAvailable,
  users,
  quizzes,
  orphans,
  totals,
}: AdminClientProps) {
  const router = useRouter();
  const [activeTab, setActiveTab] = useState<"users" | "quizzes" | "logs">("users");
  const [searchQuery, setSearchQuery] = useState("");
  const [currentPage, setCurrentPage] = useState(1);
  const itemsPerPage = 10;

  // Inspection Modals
  const [inspectedUser, setInspectedUser] = useState<any | null>(null);
  const [inspectedQuiz, setInspectedQuiz] = useState<any | null>(null);

  // Delete Confirmation Modal
  const [confirmAction, setConfirmAction] = useState<{
    type: "user" | "quiz" | "orphan";
    title: string;
    description: string;
    onConfirm: () => Promise<void>;
  } | null>(null);
  const [isProcessing, setIsProcessing] = useState(false);

  const totalOrphans =
    orphans.quizzes.length +
    orphans.questions.length +
    orphans.options.length +
    orphans.submissions.length;

  const formatQuestionText = (raw: string) => getLocalizedText(raw, "eng");

  // Filtered Users & Quizzes
  const filteredUsers = users.filter((u) => {
    const q = searchQuery.toLowerCase();
    return (
      u.email?.toLowerCase().includes(q) ||
      u.fullName?.toLowerCase().includes(q) ||
      u.id?.toLowerCase().includes(q)
    );
  });

  const filteredQuizzes = quizzes.filter((qz) => {
    const q = searchQuery.toLowerCase();
    return (
      qz.title?.toLowerCase().includes(q) ||
      qz.creatorEmail?.toLowerCase().includes(q) ||
      qz.creatorName?.toLowerCase().includes(q) ||
      qz.id?.toLowerCase().includes(q)
    );
  });

  const paginatedUsers = filteredUsers.slice(
    (currentPage - 1) * itemsPerPage,
    currentPage * itemsPerPage
  );
  const totalUserPages = Math.ceil(filteredUsers.length / itemsPerPage);

  const paginatedQuizzes = filteredQuizzes.slice(
    (currentPage - 1) * itemsPerPage,
    currentPage * itemsPerPage
  );
  const totalQuizPages = Math.ceil(filteredQuizzes.length / itemsPerPage);

  const switchTab = (tab: "users" | "quizzes" | "logs") => {
    setActiveTab(tab);
    setSearchQuery("");
    setCurrentPage(1);
  };

  const executeConfirm = async () => {
    if (!confirmAction) return;
    setIsProcessing(true);
    try {
      await confirmAction.onConfirm();
      setConfirmAction(null);
      router.refresh();
    } finally {
      setIsProcessing(false);
    }
  };

  const requestDeleteUser = (u: any) => {
    setConfirmAction({
      type: "user",
      title: `Delete User: ${u.email}`,
      description: `This will permanently delete ${u.email}, along with ${u.quizCount} quiz(zes), ${u.totalQuestions} question(s), all options, and ${u.totalSubmissions} submission(s). This cannot be undone.`,
      onConfirm: async () => {
        const res = await adminDeleteUser(u.id);
        if (res.error) alert(res.error);
        if (inspectedUser?.id === u.id) setInspectedUser(null);
      },
    });
  };

  const requestDeleteQuiz = (qz: any) => {
    setConfirmAction({
      type: "quiz",
      title: `Delete Quiz: ${qz.title}`,
      description: `This will permanently delete "${qz.title}", along with ${qz.questionCount} question(s), all their options, and ${qz.submissionCount} submission(s).`,
      onConfirm: async () => {
        const res = await adminDeleteQuiz(qz.id);
        if (res.error) alert(res.error);
        if (inspectedQuiz?.id === qz.id) setInspectedQuiz(null);
      },
    });
  };

  const requestCleanOrphans = (
    category: "quizzes" | "questions" | "options" | "submissions",
    ids: string[],
    label: string
  ) => {
    setConfirmAction({
      type: "orphan",
      title: `Clean ${label}`,
      description: `Are you sure you want to permanently remove ${ids.length} orphaned ${category} record(s) from the database?`,
      onConfirm: async () => {
        const res = await adminDeleteOrphans(category, ids);
        if (res.error) alert(res.error);
      },
    });
  };

  return (
    <div className="max-w-6xl mx-auto pb-16 space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-red-50 border border-red-200 text-red-700 text-xs font-bold mb-2">
            <ShieldAlert className="w-3.5 h-3.5" />
            Super Admin Console ({adminEmail})
          </div>
          <h1 className="text-3xl font-black text-slate-900 tracking-tight">
            Platform Administration
          </h1>
          <p className="text-slate-500 text-sm mt-1">
            Manage all users, quizzes, questions, and clean up orphaned database records.
          </p>
        </div>
      </div>

      {/* SQL Setup Warning if RPC not found */}
      {!rpcAvailable && (
        <div className="p-4 rounded-2xl bg-amber-50 border border-amber-200 flex items-start gap-3 text-amber-900">
          <AlertTriangle className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
          <div className="text-sm">
            <p className="font-bold">Database Admin SQL Setup Required</p>
            <p className="mt-0.5 text-amber-800">
              Please run <code className="bg-amber-100 px-1.5 py-0.5 rounded font-mono text-xs">supabase_admin_and_warnings.sql</code> in your Supabase SQL Editor so the Super Admin can view all auth users, bypass RLS for cross-user cleanup, and delete auth accounts completely.
            </p>
          </div>
        </div>
      )}

      {/* Global Stats */}
      <div className="grid grid-cols-2 sm:grid-cols-5 gap-3 sm:gap-4">
        <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-sm">
          <p className="text-xs font-semibold text-slate-500">Total Users</p>
          <p className="text-2xl font-black text-slate-900 mt-1">{totals.users}</p>
        </div>
        <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-sm">
          <p className="text-xs font-semibold text-slate-500">Total Quizzes</p>
          <p className="text-2xl font-black text-slate-900 mt-1">{totals.quizzes}</p>
        </div>
        <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-sm">
          <p className="text-xs font-semibold text-slate-500">Questions</p>
          <p className="text-2xl font-black text-slate-900 mt-1">{totals.questions}</p>
        </div>
        <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-sm">
          <p className="text-xs font-semibold text-slate-500">Submissions</p>
          <p className="text-2xl font-black text-slate-900 mt-1">{totals.submissions}</p>
        </div>
        <div className={`p-4 rounded-2xl border shadow-sm col-span-2 sm:col-span-1 ${totalOrphans > 0 ? "bg-red-50 border-red-200" : "bg-emerald-50 border-emerald-200"}`}>
          <p className={`text-xs font-semibold ${totalOrphans > 0 ? "text-red-700" : "text-emerald-700"}`}>
            Orphaned Records
          </p>
          <p className={`text-2xl font-black mt-1 ${totalOrphans > 0 ? "text-red-700" : "text-emerald-700"}`}>
            {totalOrphans}
          </p>
        </div>
      </div>

      {/* Tabs + Search */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 bg-white p-3 rounded-2xl border border-slate-200 shadow-sm">
        <div className="flex flex-wrap gap-2">
          <button
            onClick={() => switchTab("users")}
            className={`flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-bold transition-all ${
              activeTab === "users"
                ? "bg-blue-600 text-white shadow-sm"
                : "text-slate-600 hover:bg-slate-100"
            }`}
          >
            <Users className="w-4 h-4" />
            Users ({users.length})
          </button>
          <button
            onClick={() => switchTab("quizzes")}
            className={`flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-bold transition-all ${
              activeTab === "quizzes"
                ? "bg-blue-600 text-white shadow-sm"
                : "text-slate-600 hover:bg-slate-100"
            }`}
          >
            <FileQuestion className="w-4 h-4" />
            All Quizzes ({quizzes.length})
          </button>
          <button
            onClick={() => switchTab("logs")}
            className={`flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-bold transition-all ${
              activeTab === "logs"
                ? "bg-red-600 text-white shadow-sm"
                : "text-slate-600 hover:bg-slate-100"
            }`}
          >
            <Database className="w-4 h-4" />
            System Logs & Cleanup
            {totalOrphans > 0 && (
              <span className={`px-2 py-0.5 text-xs rounded-full font-black ${activeTab === "logs" ? "bg-white text-red-600" : "bg-red-100 text-red-700"}`}>
                {totalOrphans}
              </span>
            )}
          </button>
        </div>

        {activeTab !== "logs" && (
          <div className="relative w-full md:w-72">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder={activeTab === "users" ? "Search user email or name..." : "Search quiz title or creator..."}
              value={searchQuery}
              onChange={(e) => {
                setSearchQuery(e.target.value);
                setCurrentPage(1);
              }}
              className="w-full pl-9 pr-4 py-2 rounded-xl border border-slate-200 text-sm outline-none focus:border-blue-600"
            />
          </div>
        )}
      </div>

      {/* ================= TAB 1: USERS ================= */}
      {activeTab === "users" && (
        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-xs font-bold text-slate-500 uppercase tracking-wider">
                  <th className="p-4">User</th>
                  <th className="p-4">Quizzes</th>
                  <th className="p-4">Questions</th>
                  <th className="p-4">Submissions</th>
                  <th className="p-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {paginatedUsers.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="p-8 text-center text-slate-500 text-sm">
                      No users found.
                    </td>
                  </tr>
                ) : (
                  paginatedUsers.map((u) => {
                    const isSelf = u.email?.toLowerCase() === adminEmail.toLowerCase();
                    return (
                      <tr key={u.id} className="hover:bg-slate-50/70 transition-colors">
                        <td className="p-4">
                          <div className="font-bold text-slate-900 flex items-center gap-2">
                            {u.fullName}
                            {isSelf && (
                              <span className="px-2 py-0.5 text-[10px] font-bold bg-blue-100 text-blue-700 rounded-full">
                                ADMIN
                              </span>
                            )}
                          </div>
                          <div className="text-xs text-slate-500">{u.email}</div>
                          <div className="text-[11px] font-mono text-slate-400 mt-0.5">{u.id}</div>
                        </td>
                        <td className="p-4 text-sm font-bold text-slate-700">{u.quizCount}</td>
                        <td className="p-4 text-sm font-bold text-slate-700">{u.totalQuestions}</td>
                        <td className="p-4 text-sm font-bold text-slate-700">{u.totalSubmissions}</td>
                        <td className="p-4 text-right">
                          <div className="inline-flex items-center gap-2">
                            <button
                              onClick={() => setInspectedUser(u)}
                              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold transition-colors"
                            >
                              <Eye className="w-3.5 h-3.5" /> View Data
                            </button>
                            {!isSelf && (
                              <button
                                onClick={() => requestDeleteUser(u)}
                                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-red-50 hover:bg-red-100 text-red-600 text-xs font-bold transition-colors"
                              >
                                <Trash2 className="w-3.5 h-3.5" /> Delete User
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>

          {totalUserPages > 1 && (
            <div className="p-4 border-t border-slate-200 flex items-center justify-between bg-slate-50">
              <span className="text-xs font-semibold text-slate-500">
                Page {currentPage} of {totalUserPages} ({filteredUsers.length} users)
              </span>
              <div className="flex items-center gap-2">
                <button
                  onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                  disabled={currentPage === 1}
                  className="p-1.5 rounded-lg border border-slate-200 bg-white disabled:opacity-50"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
                <button
                  onClick={() => setCurrentPage((p) => Math.min(totalUserPages, p + 1))}
                  disabled={currentPage === totalUserPages}
                  className="p-1.5 rounded-lg border border-slate-200 bg-white disabled:opacity-50"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* ================= TAB 2: ALL QUIZZES ================= */}
      {activeTab === "quizzes" && (
        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-xs font-bold text-slate-500 uppercase tracking-wider">
                  <th className="p-4">Quiz Title</th>
                  <th className="p-4">Creator</th>
                  <th className="p-4">Questions</th>
                  <th className="p-4">Submissions</th>
                  <th className="p-4">Status</th>
                  <th className="p-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {paginatedQuizzes.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="p-8 text-center text-slate-500 text-sm">
                      No quizzes found.
                    </td>
                  </tr>
                ) : (
                  paginatedQuizzes.map((qz) => (
                    <tr key={qz.id} className="hover:bg-slate-50/70 transition-colors">
                      <td className="p-4">
                        <div className="font-bold text-slate-900">{qz.title}</div>
                        <div className="text-[11px] font-mono text-slate-400">{qz.id}</div>
                      </td>
                      <td className="p-4">
                        <div className="text-sm font-semibold text-slate-700">{qz.creatorName}</div>
                        <div className="text-xs text-slate-500">{qz.creatorEmail}</div>
                      </td>
                      <td className="p-4 text-sm font-bold text-slate-700">{qz.questionCount}</td>
                      <td className="p-4 text-sm font-bold text-slate-700">{qz.submissionCount}</td>
                      <td className="p-4">
                        <span className={`px-2.5 py-1 text-xs font-bold rounded-full ${qz.is_published ? "bg-green-100 text-green-700" : "bg-slate-100 text-slate-600"}`}>
                          {qz.is_published ? "Published" : "Draft"}
                        </span>
                      </td>
                      <td className="p-4 text-right">
                        <div className="inline-flex items-center gap-2">
                          <button
                            onClick={() => setInspectedQuiz(qz)}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold transition-colors"
                          >
                            <Eye className="w-3.5 h-3.5" /> Questions
                          </button>
                          <button
                            onClick={() => requestDeleteQuiz(qz)}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-red-50 hover:bg-red-100 text-red-600 text-xs font-bold transition-colors"
                          >
                            <Trash2 className="w-3.5 h-3.5" /> Delete Quiz
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>

          {totalQuizPages > 1 && (
            <div className="p-4 border-t border-slate-200 flex items-center justify-between bg-slate-50">
              <span className="text-xs font-semibold text-slate-500">
                Page {currentPage} of {totalQuizPages} ({filteredQuizzes.length} quizzes)
              </span>
              <div className="flex items-center gap-2">
                <button
                  onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                  disabled={currentPage === 1}
                  className="p-1.5 rounded-lg border border-slate-200 bg-white disabled:opacity-50"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
                <button
                  onClick={() => setCurrentPage((p) => Math.min(totalQuizPages, p + 1))}
                  disabled={currentPage === totalQuizPages}
                  className="p-1.5 rounded-lg border border-slate-200 bg-white disabled:opacity-50"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* ================= TAB 3: SYSTEM LOGS & ORPHAN CLEANUP ================= */}
      {activeTab === "logs" && (
        <div className="space-y-6">
          {totalOrphans === 0 ? (
            <div className="bg-white rounded-2xl border border-emerald-200 p-12 text-center shadow-sm">
              <div className="w-16 h-16 bg-emerald-50 rounded-full flex items-center justify-center mx-auto mb-4">
                <CheckCircle2 className="w-8 h-8 text-emerald-600" />
              </div>
              <h3 className="text-xl font-bold text-slate-900">Database Integrity Healthy</h3>
              <p className="text-slate-500 text-sm mt-1">
                No orphaned quizzes, questions, options, or submissions were detected.
              </p>
            </div>
          ) : (
            <>
              {/* 1. Quizzes without a User */}
              <OrphanSection
                title="Quizzes Without a Valid User"
                subtitle="Quizzes whose creator account no longer exists."
                items={orphans.quizzes}
                renderItem={(qz) => (
                  <div>
                    <p className="font-bold text-slate-900 text-sm">{qz.title}</p>
                    <p className="text-xs text-slate-500 font-mono">
                      Quiz ID: {qz.id} | Creator ID: {qz.creator_id || "NULL"} | {qz.questionCount} questions
                    </p>
                  </div>
                )}
                onDeleteOne={(id) =>
                  requestCleanOrphans("quizzes", [id], "Orphaned Quiz")
                }
                onDeleteAll={() =>
                  requestCleanOrphans(
                    "quizzes",
                    orphans.quizzes.map((q) => q.id),
                    "All Orphaned Quizzes"
                  )
                }
              />

              {/* 2. Questions without a Quiz */}
              <OrphanSection
                title="Questions Without a Valid Quiz"
                subtitle="Questions whose parent quiz was deleted or missing."
                items={orphans.questions}
                renderItem={(q) => (
                  <div>
                    <p className="font-bold text-slate-900 text-sm line-clamp-1">
                      {formatQuestionText(q.question_text)}
                    </p>
                    <p className="text-xs text-slate-500 font-mono">
                      Question ID: {q.id} | Quiz ID: {q.quiz_id || "NULL"}
                    </p>
                  </div>
                )}
                onDeleteOne={(id) =>
                  requestCleanOrphans("questions", [id], "Orphaned Question")
                }
                onDeleteAll={() =>
                  requestCleanOrphans(
                    "questions",
                    orphans.questions.map((q) => q.id),
                    "All Orphaned Questions"
                  )
                }
              />

              {/* 3. Options without a Question/Quiz */}
              <OrphanSection
                title="Options Without a Valid Question"
                subtitle="Answer options detached from any existing question."
                items={orphans.options}
                renderItem={(o) => (
                  <div>
                    <p className="font-bold text-slate-900 text-sm line-clamp-1">
                      {o.option_text}
                    </p>
                    <p className="text-xs text-slate-500 font-mono">
                      Option ID: {o.id} | Question ID: {o.question_id || "NULL"}
                    </p>
                  </div>
                )}
                onDeleteOne={(id) =>
                  requestCleanOrphans("options", [id], "Orphaned Option")
                }
                onDeleteAll={() =>
                  requestCleanOrphans(
                    "options",
                    orphans.options.map((o) => o.id),
                    "All Orphaned Options"
                  )
                }
              />

              {/* 4. Submissions without a Quiz */}
              <OrphanSection
                title="Submissions Without a Valid Quiz"
                subtitle="Participant submissions whose quiz no longer exists."
                items={orphans.submissions}
                renderItem={(s) => (
                  <div>
                    <p className="font-bold text-slate-900 text-sm">
                      {s.respondent_name}
                    </p>
                    <p className="text-xs text-slate-500 font-mono">
                      Submission ID: {s.id} | Quiz ID: {s.quiz_id || "NULL"}
                    </p>
                  </div>
                )}
                onDeleteOne={(id) =>
                  requestCleanOrphans("submissions", [id], "Orphaned Submission")
                }
                onDeleteAll={() =>
                  requestCleanOrphans(
                    "submissions",
                    orphans.submissions.map((s) => s.id),
                    "All Orphaned Submissions"
                  )
                }
              />
            </>
          )}
        </div>
      )}

      {/* ================= INSPECT USER MODAL ================= */}
      {inspectedUser && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-sm">
          <div className="bg-white rounded-3xl shadow-2xl w-full max-w-3xl max-h-[85vh] flex flex-col overflow-hidden border border-slate-200">
            <div className="p-6 border-b border-slate-100 flex items-center justify-between bg-slate-50">
              <div>
                <h3 className="text-xl font-black text-slate-900">{inspectedUser.fullName}</h3>
                <p className="text-xs text-slate-500">{inspectedUser.email} • {inspectedUser.id}</p>
              </div>
              <button
                onClick={() => setInspectedUser(null)}
                className="p-2 rounded-xl hover:bg-slate-200 text-slate-500"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-6 overflow-y-auto space-y-4">
              {inspectedUser.quizzes.length === 0 ? (
                <p className="text-center text-slate-500 py-8 text-sm">This user has no quizzes.</p>
              ) : (
                inspectedUser.quizzes.map((qz: any) => (
                  <div key={qz.id} className="p-4 rounded-2xl border border-slate-200 bg-slate-50/50 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div>
                      <h4 className="font-bold text-slate-900">{qz.title}</h4>
                      <p className="text-xs text-slate-500 mt-1">
                        {qz.questionCount} questions • {qz.submissionCount} submissions • {qz.is_published ? "Published" : "Draft"}
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        onClick={() => setInspectedQuiz(qz)}
                        className="px-3 py-1.5 rounded-lg bg-white border border-slate-200 text-slate-700 text-xs font-bold hover:bg-slate-100"
                      >
                        Inspect Questions
                      </button>
                      <button
                        onClick={() => requestDeleteQuiz(qz)}
                        className="px-3 py-1.5 rounded-lg bg-red-50 text-red-600 text-xs font-bold hover:bg-red-100"
                      >
                        Delete Quiz
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      {/* ================= INSPECT QUIZ QUESTIONS MODAL ================= */}
      {inspectedQuiz && (
        <div className="fixed inset-0 z-[110] flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-sm">
          <div className="bg-white rounded-3xl shadow-2xl w-full max-w-3xl max-h-[85vh] flex flex-col overflow-hidden border border-slate-200">
            <div className="p-6 border-b border-slate-100 flex items-center justify-between bg-slate-50">
              <div>
                <h3 className="text-xl font-black text-slate-900">{inspectedQuiz.title}</h3>
                <p className="text-xs text-slate-500">
                  {inspectedQuiz.questionCount} questions • Created by {inspectedQuiz.creatorEmail}
                </p>
              </div>
              <button
                onClick={() => setInspectedQuiz(null)}
                className="p-2 rounded-xl hover:bg-slate-200 text-slate-500"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-6 overflow-y-auto space-y-4">
              {inspectedQuiz.questions.length === 0 ? (
                <p className="text-center text-slate-500 py-8 text-sm">No questions in this quiz.</p>
              ) : (
                inspectedQuiz.questions.map((q: any, idx: number) => (
                  <div key={q.id} className="p-4 rounded-2xl border border-slate-200 bg-white">
                    <p className="font-bold text-slate-900 text-sm mb-2">
                      Q{idx + 1}. {formatQuestionText(q.question_text)}{" "}
                      <span className="text-xs font-semibold text-blue-600 ml-1">({q.points} pts)</span>
                    </p>
                    <div className="grid sm:grid-cols-2 gap-2">
                      {q.options?.map((o: any) => (
                        <div
                          key={o.id}
                          className={`px-3 py-2 rounded-xl text-xs font-medium border ${
                            o.is_correct
                              ? "bg-green-50 border-green-200 text-green-800 font-bold"
                              : "bg-slate-50 border-slate-200 text-slate-600"
                          }`}
                        >
                          {getLocalizedText(o.option_text, "eng")} {o.is_correct && "✓"}
                        </div>
                      ))}
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      {/* ================= CONFIRM DELETE MODAL ================= */}
      {confirmAction && (
        <div className="fixed inset-0 z-[120] flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm">
          <div className="bg-white rounded-3xl shadow-2xl w-full max-w-md p-6 border border-slate-200">
            <div className="w-12 h-12 rounded-2xl bg-red-100 text-red-600 flex items-center justify-center mb-4">
              <AlertTriangle className="w-6 h-6" />
            </div>
            <h3 className="text-xl font-black text-slate-900">{confirmAction.title}</h3>
            <p className="text-sm text-slate-600 mt-2 leading-relaxed">{confirmAction.description}</p>

            <div className="flex gap-3 mt-6">
              <button
                onClick={() => setConfirmAction(null)}
                disabled={isProcessing}
                className="flex-1 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-sm disabled:opacity-50"
              >
                Cancel
              </button>
              <button
                onClick={executeConfirm}
                disabled={isProcessing}
                className="flex-1 py-2.5 rounded-xl bg-red-600 hover:bg-red-700 text-white font-bold text-sm flex items-center justify-center gap-2 disabled:opacity-70"
              >
                {isProcessing ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" /> Deleting...
                  </>
                ) : (
                  "Confirm Delete"
                )}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function OrphanSection({
  title,
  subtitle,
  items,
  renderItem,
  onDeleteOne,
  onDeleteAll,
}: {
  title: string;
  subtitle: string;
  items: any[];
  renderItem: (item: any) => React.ReactNode;
  onDeleteOne: (id: string) => void;
  onDeleteAll: () => void;
}) {
  if (items.length === 0) return null;

  return (
    <div className="bg-white rounded-2xl border border-red-200 shadow-sm overflow-hidden">
      <div className="p-4 sm:p-5 bg-red-50/70 border-b border-red-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h3 className="font-bold text-red-900 flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 text-red-600" />
            {title} ({items.length})
          </h3>
          <p className="text-xs text-red-700 mt-0.5">{subtitle}</p>
        </div>
        <button
          onClick={onDeleteAll}
          className="px-4 py-2 rounded-xl bg-red-600 hover:bg-red-700 text-white text-xs font-bold flex items-center gap-1.5 self-start sm:self-auto"
        >
          <Trash2 className="w-3.5 h-3.5" /> Clean All ({items.length})
        </button>
      </div>
      <div className="divide-y divide-slate-100 max-h-72 overflow-y-auto">
        {items.map((item) => (
          <div key={item.id} className="p-4 flex items-center justify-between gap-4 hover:bg-slate-50">
            <div className="min-w-0 flex-1">{renderItem(item)}</div>
            <button
              onClick={() => onDeleteOne(item.id)}
              className="px-3 py-1.5 rounded-lg bg-red-50 hover:bg-red-100 text-red-600 text-xs font-bold shrink-0"
            >
              Remove
            </button>
          </div>
        ))}
      </div>
    </div>
  );
}
