"use client";

import { useState, useRef } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { ArrowLeft, Plus } from "lucide-react";
import { updateFullQuiz } from "../../actions";
import { QuizState, Question } from "../../new/types";
import { runNetworkSafeAction } from "@/utils/networkSafeAction";

// Reuse our components from the 'new' folder!
import QuizSettings from "../../new/components/QuizSettings";
import LanguageModeSelector from "../../new/components/LanguageModeSelector";
import BulkUploadTools from "../../new/components/BulkUploadTools";
import QuestionCard from "../../new/components/QuestionCard";
import StickySaveBar from "../../new/components/StickySaveBar";

interface Props {
  quizId: string;
  initialQuizState: QuizState;
  initialQuestions: Question[];
}

export default function EditQuizClient({ quizId, initialQuizState, initialQuestions }: Props) {
  const router = useRouter();
  const [isSaving, setIsSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");
  const saveAbortRef = useRef<AbortController | null>(null);

  // Initialize state with the data fetched from the database
  const [quiz, setQuiz] = useState<QuizState>(initialQuizState);
  const [questions, setQuestions] = useState<Question[]>(initialQuestions);

  const addManualQuestion = () => {
    setQuestions([...questions, {
      id: crypto.randomUUID(),
      text: "",
      points: quiz.default_correct_mark ?? 1,
      options: [
        { id: crypto.randomUUID(), text: "", isCorrect: true },
        { id: crypto.randomUUID(), text: "", isCorrect: false },
      ],
    }]);
  };

  const handleSave = async (isPublished: boolean) => {
    if (!quiz.title.trim()) {
      setErrorMsg("Quiz title is required.");
      window.scrollTo({ top: 0, behavior: "smooth" });
      return;
    }
    setIsSaving(true);
    setErrorMsg("");

    const controller = new AbortController();
    saveAbortRef.current = controller;

    try {
      const result = await runNetworkSafeAction(
        () => updateFullQuiz(quizId, { ...quiz, is_published: isPublished }, questions),
        { timeoutMs: 25000, signal: controller.signal }
      );

      if (result.error) {
        setErrorMsg(result.error);
        setIsSaving(false);
        window.scrollTo({ top: 0, behavior: "smooth" });
      } else {
        router.push("/dashboard/quizzes");
      }
    } catch (err: any) {
      setErrorMsg(err?.message || "Network connection lost. Your changes are still here — please try saving again.");
      setIsSaving(false);
      window.scrollTo({ top: 0, behavior: "smooth" });
    } finally {
      saveAbortRef.current = null;
    }
  };

  return (
    <div className="max-w-4xl mx-auto pb-32">

      {/* Header */}
      <div className="flex items-center gap-4 mb-8">
        <Link href="/dashboard/quizzes" className="p-2 rounded-full hover:bg-slate-200 transition-colors text-slate-500">
          <ArrowLeft className="w-5 h-5" />
        </Link>
        <div>
          <h1 className="text-3xl font-bold text-slate-900">Edit Quiz</h1>
          <p className="text-slate-600">Update your test questions and configurations.</p>
        </div>
      </div>

      {errorMsg && (
        <div className="mb-6 p-4 rounded-lg bg-red-50 text-red-600 border border-red-200">
          {errorMsg}
        </div>
      )}

      {/* Modular Components - Loaded with existing data */}
      <QuizSettings
        quiz={quiz}
        onChange={setQuiz}
        onApplyDefaultMarkToAll={(mark) =>
          setQuestions(questions.map((q) => ({ ...q, points: mark })))
        }
      />

      <LanguageModeSelector
        questionMode={quiz.question_mode || "normal"}
        languages={quiz.languages || ["eng"]}
        onChangeMode={(mode) =>
          setQuiz({
            ...quiz,
            question_mode: mode,
            languages: mode === "multilang" && (!quiz.languages || quiz.languages.length === 0) ? ["eng", "mal"] : quiz.languages,
          })
        }
        onChangeLanguages={(langs) => setQuiz({ ...quiz, languages: langs })}
      />

      <BulkUploadTools
        languages={quiz.question_mode === "multilang" ? quiz.languages : undefined}
        onImport={(imported) => setQuestions([...questions, ...imported])}
        onError={setErrorMsg}
      />

      <div className="space-y-6 font-anek">
        {questions.map((q, index) => (
          <QuestionCard
            key={q.id}
            question={q}
            index={index}
            canDelete={questions.length > 1}
            languages={quiz.question_mode === "multilang" ? quiz.languages : undefined}
            onChange={(updatedQ) => setQuestions(questions.map(old => old.id === q.id ? updatedQ : old))}
            onDelete={() => setQuestions(questions.filter(old => old.id !== q.id))}
          />
        ))}

        <button
          onClick={addManualQuestion}
          className="w-full py-4 border-2 border-dashed border-slate-300 bg-white rounded-2xl text-slate-500 font-semibold hover:border-slate-400 hover:text-slate-700 transition-all flex items-center justify-center gap-2"
        >
          <Plus className="w-5 h-5" /> Add Another Question
        </button>
      </div>

      <StickySaveBar
        questionCount={questions.length}
        isSaving={isSaving}
        onSave={handleSave}
        onCancelSave={() => saveAbortRef.current?.abort()}
      />

    </div>
  );
}