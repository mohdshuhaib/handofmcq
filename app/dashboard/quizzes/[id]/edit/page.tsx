import { createClient } from "@/utils/supabase/server";
import { redirect } from "next/navigation";
import EditQuizClient from "./EditQuizClient";
import { parseOptionPayload, parseQuestionPayload, LanguageCode } from "@/utils/quizLanguages";

// Updated type signature for params to fix the Next.js 15 build error
export default async function EditQuizPage({
  params
}: {
  params: Promise<{ id: string | string[] }>
}) {
  const resolvedParams = await params;

  // Ensure the id is a flat string to pass to Supabase
  const quizId = Array.isArray(resolvedParams.id) ? resolvedParams.id[0] : resolvedParams.id;

  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();

  if (!user) redirect("/login");

  // 1. Fetch Quiz Data
  const { data: quiz, error: quizError } = await supabase
    .from("quizzes")
    .select("*")
    .eq("id", quizId)
    .eq("creator_id", user.id)
    .single();

  if (quizError || !quiz) redirect("/dashboard/quizzes");

  // 2. Fetch Questions and Options in a single optimized nested query
  const { data: questions } = await supabase
    .from("questions")
    .select("*, options(*)")
    .eq("quiz_id", quiz.id)
    .order("sort_order", { ascending: true });

  // 4. Format the data to match our Frontend Types perfectly
  const savedLangs: LanguageCode[] = Array.isArray(quiz.languages) && quiz.languages.length > 0 ? quiz.languages : ["eng"];
  const isMultiLang = savedLangs.length > 1 || questions?.some((q: any) => q.question_text?.includes('"_type":"multilang"') || q.question_text?.includes('"_type": "multilang"'));

  const formattedQuizState = {
    title: quiz.title,
    description: quiz.description || "",
    time_limit_seconds: quiz.time_limit_seconds || null,
    require_password: quiz.require_password,
    quiz_password: quiz.quiz_password || "",
    shuffle_questions: quiz.shuffle_questions,
    is_published: quiz.is_published,
    intro_fields: quiz.intro_fields || [],
    show_results: quiz.show_results !== undefined ? quiz.show_results : true,
    max_warnings: quiz.max_warnings || 3,
    default_correct_mark: quiz.default_correct_mark ?? 1,
    default_wrong_mark: quiz.default_wrong_mark ?? 0,
    default_skip_mark: quiz.default_skip_mark ?? 0,
    candidate_mode: (quiz.candidate_mode as "normal" | "restricted") || "normal",
    allowed_users: Array.isArray(quiz.allowed_users) ? quiz.allowed_users : [],
    question_mode: isMultiLang ? ("multilang" as const) : ("normal" as const),
    languages: savedLangs,
    start_time: quiz.start_time || null,
    end_time: quiz.end_time || null,
  };

  const formattedQuestions = questions?.map(q => {
    const parsedQ = parseQuestionPayload(q.question_text);

    return {
      id: q.id,
      text: parsedQ.text,
      translations: parsedQ.translations,
      statements: parsedQ.statements,
      multiStatements: parsedQ.multiStatements,
      imageUrl: q.image_url || undefined,
      points: q.points,
      options: q.options?.map((o: any) => {
        const parsedOpt = parseOptionPayload(o.option_text);
        return {
          id: o.id,
          text: parsedOpt.text,
          translations: parsedOpt.translations,
          isCorrect: o.is_correct
        };
      }) || []
    };
  }) || [];

  return (
    <EditQuizClient
      quizId={quiz.id}
      initialQuizState={formattedQuizState}
      initialQuestions={formattedQuestions}
    />
  );
}