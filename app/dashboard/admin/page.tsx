import { createClient } from "@/utils/supabase/server";
import { redirect } from "next/navigation";
import AdminClient from "./AdminClient";

export const dynamic = "force-dynamic";

const ADMIN_EMAIL = "mcqadmin@gmail.com";

export default async function AdminPage() {
  const supabase = await createClient();
  const { data: { user }, error: authError } = await supabase.auth.getUser();

  if (authError || !user || user.email?.toLowerCase() !== ADMIN_EMAIL) {
    redirect("/dashboard");
  }

  // Fetch all tables in parallel for fast loading
  const [
    authUsersRes,
    profilesRes,
    quizzesRes,
    questionsRes,
    optionsRes,
    submissionsRes,
  ] = await Promise.all([
    supabase.rpc("admin_get_auth_users"),
    supabase.from("profiles").select("id, full_name, email"),
    supabase.from("quizzes").select("id, creator_id, title, is_published, created_at, max_warnings").order("created_at", { ascending: false }),
    supabase.from("questions").select("id, quiz_id, question_text, points, sort_order"),
    supabase.from("options").select("id, question_id, option_text, is_correct"),
    supabase.from("quiz_submissions").select("id, quiz_id, respondent_name, submitted_at"),
  ]);

  const authUsers: any[] = Array.isArray(authUsersRes.data) ? authUsersRes.data : [];
  const rpcAvailable = !authUsersRes.error;
  const profiles: any[] = profilesRes.data || [];
  const quizzes: any[] = quizzesRes.data || [];
  const questions: any[] = questionsRes.data || [];
  const options: any[] = optionsRes.data || [];
  const submissions: any[] = submissionsRes.data || [];

  // Build unified user map
  const userMap = new Map<string, {
    id: string;
    email: string;
    fullName: string;
    createdAt: string | null;
    hasAuthRecord: boolean;
    hasProfileRecord: boolean;
  }>();

  authUsers.forEach((au) => {
    userMap.set(au.id, {
      id: au.id,
      email: au.email || "No Email",
      fullName: "User",
      createdAt: au.created_at || null,
      hasAuthRecord: true,
      hasProfileRecord: false,
    });
  });

  profiles.forEach((p) => {
    const existing = userMap.get(p.id);
    if (existing) {
      existing.fullName = p.full_name || existing.fullName;
      existing.email = p.email || existing.email;
      existing.hasProfileRecord = true;
    } else {
      userMap.set(p.id, {
        id: p.id,
        email: p.email || "Unknown Email",
        fullName: p.full_name || "User",
        createdAt: null,
        hasAuthRecord: !rpcAvailable, // unknown if rpc unavailable
        hasProfileRecord: true,
      });
    }
  });

  // Group questions by quiz_id, options by question_id, submissions by quiz_id
  const optionsByQuestion = new Map<string, any[]>();
  options.forEach((opt) => {
    const list = optionsByQuestion.get(opt.question_id) || [];
    list.push(opt);
    optionsByQuestion.set(opt.question_id, list);
  });

  const questionsByQuiz = new Map<string, any[]>();
  questions.forEach((q) => {
    const list = questionsByQuiz.get(q.quiz_id) || [];
    list.push({
      ...q,
      options: optionsByQuestion.get(q.id) || [],
    });
    questionsByQuiz.set(q.quiz_id, list);
  });

  const submissionsCountByQuiz = new Map<string, number>();
  submissions.forEach((s) => {
    submissionsCountByQuiz.set(s.quiz_id, (submissionsCountByQuiz.get(s.quiz_id) || 0) + 1);
  });

  const enrichedQuizzes = quizzes.map((qz) => {
    const owner = qz.creator_id ? userMap.get(qz.creator_id) : null;
    const qzQuestions = questionsByQuiz.get(qz.id) || [];
    return {
      ...qz,
      creatorEmail: owner?.email || "Orphaned (No User)",
      creatorName: owner?.fullName || "Unknown",
      questions: qzQuestions,
      questionCount: qzQuestions.length,
      submissionCount: submissionsCountByQuiz.get(qz.id) || 0,
    };
  });

  // Build users array with their quizzes & stats
  const usersList = Array.from(userMap.values()).map((u) => {
    const userQuizzes = enrichedQuizzes.filter((qz) => qz.creator_id === u.id);
    const totalQuestions = userQuizzes.reduce((acc, qz) => acc + qz.questionCount, 0);
    const totalSubmissions = userQuizzes.reduce((acc, qz) => acc + qz.submissionCount, 0);
    return {
      ...u,
      quizzes: userQuizzes,
      quizCount: userQuizzes.length,
      totalQuestions,
      totalSubmissions,
    };
  });

  // --- ORPHANED RECORDS DETECTION (SYSTEM LOGS) ---
  const validQuizIds = new Set(quizzes.map((qz) => qz.id));
  const validQuestionIds = new Set(questions.map((q) => q.id));

  // Quiz without a valid user (creator_id is null or not in userMap)
  const orphanQuizzes = enrichedQuizzes.filter(
    (qz) => !qz.creator_id || !userMap.has(qz.creator_id)
  );

  // Questions without a valid quiz
  const orphanQuestions = questions.filter(
    (q) => !q.quiz_id || !validQuizIds.has(q.quiz_id)
  );

  // Options without a valid question
  const orphanOptions = options.filter(
    (o) => !o.question_id || !validQuestionIds.has(o.question_id)
  );

  // Submissions without a valid quiz
  const orphanSubmissions = submissions.filter(
    (s) => !s.quiz_id || !validQuizIds.has(s.quiz_id)
  );

  return (
    <AdminClient
      adminEmail={user.email || ADMIN_EMAIL}
      rpcAvailable={rpcAvailable}
      users={usersList}
      quizzes={enrichedQuizzes}
      orphans={{
        quizzes: orphanQuizzes,
        questions: orphanQuestions,
        options: orphanOptions,
        submissions: orphanSubmissions,
      }}
      totals={{
        users: usersList.length,
        quizzes: quizzes.length,
        questions: questions.length,
        options: options.length,
        submissions: submissions.length,
      }}
    />
  );
}
