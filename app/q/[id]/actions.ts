'use server'

import { createClient } from "@/utils/supabase/server";

export async function getPublicQuiz(quizId: string) {
  const supabase = await createClient();

  // 1. Fetch the quiz details
  const { data: quiz, error: quizError } = await supabase
    .from('quizzes')
    .select('id, title, description, time_limit_seconds, require_password, quiz_password, shuffle_questions, is_published, intro_fields, show_results, max_warnings, default_correct_mark, default_wrong_mark, default_skip_mark, candidate_mode, languages, start_time, end_time')
    .eq('id', quizId)
    .single();

  if (quizError || !quiz || !quiz.is_published) {
    return { status: "unavailable", error: "Quiz not found or not currently active." };
  }

  const now = new Date();

  // Check if it hasn't started yet
  if (quiz.start_time && now < new Date(quiz.start_time)) {
    return {
      status: "not_started",
      startTime: quiz.start_time,
      quizTitle: quiz.title,
      error: "Quiz hasn't started yet."
    };
  }

  // Check if it has already ended
  if (quiz.end_time && now > new Date(quiz.end_time)) {
    return {
      status: "ended",
      endTime: quiz.end_time,
      quizTitle: quiz.title,
      error: "Quiz has concluded."
    };
  }

  // 2. Fetch Questions and Options
  const { data: questions } = await supabase
    .from('questions')
    .select('id, question_text, image_url, points, options(id, question_id, option_text)')
    .eq('quiz_id', quizId)
    .order('sort_order', { ascending: true });

  if (!questions) return { status: "unavailable", error: "No questions found." };

  // Map options to questions
  const formattedQuestions = questions.map(q => ({
    ...q,
    options: q.options || []
  }));

  // Shuffle questions if enabled
  if (quiz.shuffle_questions) {
    formattedQuestions.sort(() => Math.random() - 0.5);
  }

  // Remove the actual password from the payload so it isn't exposed in the network tab
  const secureQuizConfig = {
    ...quiz,
    quiz_password: quiz.require_password ? "PROTECTED" : null,
  };

  return { status: "active", quiz: secureQuizConfig, questions: formattedQuestions };
}

export async function submitQuizAndGrade(
  quizId: string,
  respondentName: string,
  userAnswers: Record<string, string>,
  warnings: number,
  respondentDetails: Record<string, string>,
  timeTakenSeconds: number
) {
  const supabase = await createClient();

  // 1. Fetch Quiz marking settings, Questions, and Options in parallel
  const answeredQuestionIds = Object.keys(userAnswers);
  const [{ data: quizConfig }, { data: questions }, { data: realOptions }] = await Promise.all([
    supabase
      .from('quizzes')
      .select('default_correct_mark, default_wrong_mark, default_skip_mark')
      .eq('id', quizId)
      .single(),
    supabase
      .from('questions')
      .select('id, points')
      .eq('quiz_id', quizId),
    answeredQuestionIds.length > 0
      ? supabase
          .from('options')
          .select('id, question_id, is_correct')
          .in('question_id', answeredQuestionIds)
      : Promise.resolve({ data: [] as any[] }),
  ]);

  if (!questions) return { error: "Failed to grade quiz." };

  const defaultCorrectMark = Number(quizConfig?.default_correct_mark ?? 1);
  const wrongMark = Number(quizConfig?.default_wrong_mark ?? 0);
  const skipMark = Number(quizConfig?.default_skip_mark ?? 0);

  let score = 0;
  let totalPoints = 0;

  // 2. Calculate Score (Correct, Wrong, and Skipped)
  questions.forEach(q => {
    const qPoints = Number(q.points ?? defaultCorrectMark);
    totalPoints += qPoints;

    const selectedOptionId = userAnswers[q.id];
    if (!selectedOptionId) {
      score += skipMark;
    } else {
      const realOption = realOptions?.find(o => o.id === selectedOptionId);
      if (realOption && realOption.is_correct) {
        score += qPoints;
      } else {
        score += wrongMark;
      }
    }
  });

  score = Math.round(score * 100) / 100;
  totalPoints = Math.round(totalPoints * 100) / 100;

  // 3. Save to Database
  const { error } = await supabase
    .from('quiz_submissions')
    .insert({
      quiz_id: quizId,
      respondent_name: respondentName, // A fallback name we will extract on the client
      score: score,
      total_points: totalPoints,
      answers: userAnswers,
      cheat_warnings: warnings,
      respondent_details: respondentDetails,
      time_taken_seconds: timeTakenSeconds
    });

  if (error) {
    console.error("Submission Error:", error);
    return { error: "Failed to save submission." };
  }

  return { success: true, score, totalPoints };
}

export async function verifyQuizPassword(quizId: string, passwordAttempt: string) {
  const supabase = await createClient();

  const { data } = await supabase
    .from('quizzes')
    .select('quiz_password')
    .eq('id', quizId)
    .single();

  if (!data || !data.quiz_password) return false;
  
  const savedPassword = data.quiz_password;
  
  // If it's a new hashed password, it will be exactly 64 chars long (SHA-256 hex)
  if (savedPassword.length === 64) {
    const encoder = new TextEncoder();
    const data = encoder.encode(passwordAttempt);
    const hashBuffer = await crypto.subtle.digest('SHA-256', data);
    const hashArray = Array.from(new Uint8Array(hashBuffer));
    const hashHex = hashArray.map(b => b.toString(16).padStart(2, '0')).join('');
    return hashHex === savedPassword;
  }

  // Fallback to plain text for backward compatibility with older quizzes
  return savedPassword === passwordAttempt;
}

export async function verifyCandidateId(quizId: string, candidateId: string) {
  const supabase = await createClient();
  const cleanId = candidateId.trim().toLowerCase();
  if (!cleanId) {
    return { valid: false, error: "Please enter your Participant ID." };
  }

  const { data, error } = await supabase
    .from('quizzes')
    .select('allowed_users')
    .eq('id', quizId)
    .single();

  if (error || !data || !Array.isArray(data.allowed_users)) {
    return { valid: false, error: "Unable to verify ID. Please contact the organizer." };
  }

  const matched = data.allowed_users.find(
    (u: any) => String(u?.id || "").trim().toLowerCase() === cleanId
  );

  if (!matched) {
    return { valid: false, error: "ID not found. You are not registered for this quiz." };
  }

  return {
    valid: true,
    user: {
      id: String(matched.id),
      name: String(matched.name || "Participant"),
      college: String(matched.college || ""),
    },
  };
}