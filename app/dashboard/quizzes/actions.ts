'use server'

import { createClient } from "@/utils/supabase/server";
import { revalidatePath } from "next/cache";
import {
  serializeQuestionPayload,
  serializeOptionPayload,
  getLocalizedText,
  LanguageCode,
} from "@/utils/quizLanguages";

// Helper to safely convert local datetime to an ISO string for Supabase
const formatToISO = (dateStr: string | null) => {
  if (!dateStr) return null;
  return new Date(dateStr).toISOString();
};

// --- 1. CREATE NEW QUIZ ---
export async function saveFullQuiz(quizData: any, questionsData: any[]) {
  const supabase = await createClient();
  const { data: { user }, error: authError } = await supabase.auth.getUser();

  if (authError || !user) {
    return { error: "You must be logged in to create a quiz." };
  }

  try {
    let finalPassword = quizData.quiz_password;
    if (finalPassword && finalPassword.length > 0) {
      const encoder = new TextEncoder();
      const data = encoder.encode(finalPassword);
      const hashBuffer = await crypto.subtle.digest('SHA-256', data);
      const hashArray = Array.from(new Uint8Array(hashBuffer));
      finalPassword = hashArray.map(b => b.toString(16).padStart(2, '0')).join('');
    }

    const isMultiLang = quizData.question_mode === 'multilang' && Array.isArray(quizData.languages) && quizData.languages.length > 0;
    const languages: LanguageCode[] = isMultiLang ? quizData.languages : ['eng'];

    const { data: newQuiz, error: quizError } = await supabase
      .from('quizzes')
      .insert({
        creator_id: user.id,
        title: quizData.title,
        description: quizData.description,
        time_limit_seconds: quizData.time_limit_seconds,
        require_password: quizData.require_password,
        quiz_password: finalPassword,
        shuffle_questions: quizData.shuffle_questions,
        is_published: quizData.is_published,
        intro_fields: quizData.intro_fields || [],
        show_results: quizData.show_results !== undefined ? quizData.show_results : true,
        max_warnings: quizData.max_warnings || 3,
        default_correct_mark: quizData.default_correct_mark ?? 1,
        default_wrong_mark: quizData.default_wrong_mark ?? 0,
        default_skip_mark: quizData.default_skip_mark ?? 0,
        candidate_mode: quizData.candidate_mode || 'normal',
        allowed_users: quizData.allowed_users || [],
        languages: languages,
        start_time: formatToISO(quizData.start_time),
        end_time: formatToISO(quizData.end_time)
      })
      .select()
      .single();

    if (quizError) throw quizError;

    // Bulk insert all questions in a single DB call
    if (questionsData.length > 0) {
      const questionsToInsert = questionsData.map((q, i) => ({
        quiz_id: newQuiz.id,
        question_text: serializeQuestionPayload(q, isMultiLang, languages),
        image_url: q.imageUrl || null,
        points: q.points,
        sort_order: i,
      }));

      const { data: insertedQuestions, error: qError } = await supabase
        .from('questions')
        .insert(questionsToInsert)
        .select('id, sort_order');

      if (qError) throw qError;

      // Map inserted question IDs back by sort_order and bulk insert all options
      const questionIdByOrder = new Map<number, string>();
      insertedQuestions?.forEach((iq: any) => questionIdByOrder.set(iq.sort_order, iq.id));

      const allOptionsToInsert: any[] = [];
      questionsData.forEach((q, i) => {
        const qId = questionIdByOrder.get(i);
        if (qId && q.options) {
          q.options.forEach((opt: any) => {
            allOptionsToInsert.push({
              question_id: qId,
              option_text: serializeOptionPayload(opt, isMultiLang, languages),
              is_correct: opt.isCorrect,
            });
          });
        }
      });

      if (allOptionsToInsert.length > 0) {
        const { error: optError } = await supabase
          .from('options')
          .insert(allOptionsToInsert);
        if (optError) throw optError;
      }
    }

    revalidatePath('/dashboard/quizzes');
    return { success: true, quizId: newQuiz.id };

  } catch (error: any) {
    console.error("Quiz creation error:", error);
    return { error: error.message || "Failed to save quiz." };
  }
}

// --- 2. UPDATE EXISTING QUIZ (WITH STRICT AUTO-REGRADING) ---
export async function updateFullQuiz(quizId: string, quizData: any, questionsData: any[]) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();

  if (!user) return { error: "Unauthorized" };

  try {
    let finalPassword = quizData.quiz_password;
    // Only hash it if it's not already a 64-character hex string (which means it was left unchanged)
    if (finalPassword && finalPassword.length > 0 && finalPassword.length !== 64) {
      const encoder = new TextEncoder();
      const data = encoder.encode(finalPassword);
      const hashBuffer = await crypto.subtle.digest('SHA-256', data);
      const hashArray = Array.from(new Uint8Array(hashBuffer));
      finalPassword = hashArray.map(b => b.toString(16).padStart(2, '0')).join('');
    }

    const isMultiLang = quizData.question_mode === 'multilang' && Array.isArray(quizData.languages) && quizData.languages.length > 0;
    const languages: LanguageCode[] = isMultiLang ? quizData.languages : ['eng'];

    // 1. Update the Quiz Settings
    const { error: quizError } = await supabase
      .from('quizzes')
      .update({
        title: quizData.title,
        description: quizData.description,
        time_limit_seconds: quizData.time_limit_seconds,
        require_password: quizData.require_password,
        quiz_password: finalPassword,
        shuffle_questions: quizData.shuffle_questions,
        is_published: quizData.is_published,
        intro_fields: quizData.intro_fields || [],
        show_results: quizData.show_results !== undefined ? quizData.show_results : true,
        max_warnings: quizData.max_warnings || 3,
        default_correct_mark: quizData.default_correct_mark ?? 1,
        default_wrong_mark: quizData.default_wrong_mark ?? 0,
        default_skip_mark: quizData.default_skip_mark ?? 0,
        candidate_mode: quizData.candidate_mode || 'normal',
        allowed_users: quizData.allowed_users || [],
        languages: languages,
        start_time: formatToISO(quizData.start_time),
        end_time: formatToISO(quizData.end_time)
      })
      .eq('id', quizId)
      .eq('creator_id', user.id);

    if (quizError) throw quizError;

    // 2. Handle Deletions cleanly
    const currentQuestionIds = questionsData.map(q => q.id);
    if (currentQuestionIds.length > 0) {
      await supabase
        .from('questions')
        .delete()
        .eq('quiz_id', quizId)
        .not('id', 'in', `(${currentQuestionIds.join(',')})`);
    }

    // 3. FORCE Upsert Questions and Options
    // Build bulk arrays to reduce DB hits
    const questionsToUpsert = questionsData.map((q, i) => ({
      id: q.id,
      quiz_id: quizId,
      question_text: serializeQuestionPayload(q, isMultiLang, languages),
      image_url: q.imageUrl || null,
      points: q.points,
      sort_order: i,
    }));

    const { error: qError } = await supabase
      .from('questions')
      .upsert(questionsToUpsert, { onConflict: 'id' });
    if (qError) throw qError;

    const allOptionsToUpsert: any[] = [];
    const allCurrentOptionIds: string[] = [];
    const allQuestionIdsForOptCleanup: string[] = [];

    for (const q of questionsData) {
      allQuestionIdsForOptCleanup.push(q.id);
      q.options.forEach((opt: any) => {
        allCurrentOptionIds.push(opt.id);
        allOptionsToUpsert.push({
          id: opt.id,
          question_id: q.id,
          option_text: serializeOptionPayload(opt, isMultiLang, languages),
          is_correct: opt.isCorrect,
        });
      });
    }

    if (allQuestionIdsForOptCleanup.length > 0 && allCurrentOptionIds.length > 0) {
      await supabase
        .from('options')
        .delete()
        .in('question_id', allQuestionIdsForOptCleanup)
        .not('id', 'in', `(${allCurrentOptionIds.join(',')})`);
    }

    if (allOptionsToUpsert.length > 0) {
      const { error: optError } = await supabase
        .from('options')
        .upsert(allOptionsToUpsert, { onConflict: 'id' });
      if (optError) throw optError;
    }

    // --- 4. STRICT AUTO RE-GRADE ---
    const { data: submissions, error: subFetchErr } = await supabase
      .from('quiz_submissions')
      .select('id, answers')
      .eq('quiz_id', quizId);

    if (subFetchErr) console.error("Auto-Regrade fetch error:", subFetchErr);

    if (submissions && submissions.length > 0) {
      const wrongMark = Number(quizData.default_wrong_mark ?? 0);
      const skipMark = Number(quizData.default_skip_mark ?? 0);
      const defaultCorrectMark = Number(quizData.default_correct_mark ?? 1);

      await Promise.all(
        submissions.map(async (sub) => {
          let newScore = 0;
          let newTotalPoints = 0;

          // Regrade based on the fresh data from the UI
          questionsData.forEach((q: any) => {
            const pointValue = Number(q.points || defaultCorrectMark);
            newTotalPoints += pointValue;

            const selectedOptionId = sub.answers?.[q.id];
            const correctOption = q.options.find((o: any) => o.isCorrect === true);

            if (!selectedOptionId) {
              newScore += skipMark;
            } else if (correctOption && selectedOptionId === correctOption.id) {
              newScore += pointValue;
            } else {
              newScore += wrongMark;
            }
          });

          newScore = Math.round(newScore * 100) / 100;
          newTotalPoints = Math.round(newTotalPoints * 100) / 100;

          // Push corrected scores back to DB
          const { error: updateErr } = await supabase
            .from('quiz_submissions')
            .update({ score: newScore, total_points: newTotalPoints })
            .eq('id', sub.id);

          if (updateErr) console.error("Failed to update score for", sub.id, updateErr);
        })
      );
    }

    // Force Next.js to aggressively clear its caches so UI updates instantly
    revalidatePath('/dashboard/quizzes');
    revalidatePath(`/dashboard/quizzes/${quizId}/edit`);
    revalidatePath(`/dashboard/results/${quizId}`);

    return { success: true };

  } catch (error: any) {
    console.error("Quiz update error:", error);
    return { error: error.message || "Failed to update quiz." };
  }
}

// --- 3. DELETE QUIZ ---
export async function deleteQuiz(quizId: string) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();

  if (!user) return { error: "Unauthorized" };

  try {
    const { error } = await supabase
      .from('quizzes')
      .delete()
      .eq('id', quizId)
      .eq('creator_id', user.id);

    if (error) throw error;

    revalidatePath('/dashboard/quizzes');
    revalidatePath('/dashboard');
    return { success: true };
  } catch (error: any) {
    console.error("Delete error:", error);
    return { error: "Failed to delete quiz." };
  }
}

// --- 4. GET EXPORT DATA ---
export async function getQuizExportData(quizId: string) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();

  if (!user) return { error: "Unauthorized" };

  try {
    const { data: quiz, error: quizErr } = await supabase
      .from('quizzes')
      .select('*')
      .eq('id', quizId)
      .eq('creator_id', user.id)
      .single();

    if (quizErr || !quiz) throw new Error("Quiz not found.");

    const { data: questions } = await supabase
      .from('questions')
      .select('*, options(*)')
      .eq('quiz_id', quizId)
      .order('sort_order', { ascending: true });

    // Format complex & multilang questions for export
    const defaultLang = Array.isArray(quiz.languages) && quiz.languages[0] ? quiz.languages[0] : 'eng';
    const formattedQuestions = questions?.map(q => {
      let parsedText = getLocalizedText(q.question_text, defaultLang);
      try {
        if (q.question_text.startsWith('{') && q.question_text.includes('"_type"')) {
          const parsed = JSON.parse(q.question_text);
          if (parsed._type === 'complex') {
            parsedText = parsed.text + (parsed.statements ? ' (' + parsed.statements.join(' | ') + ')' : '');
          }
        }
      } catch (e) {}
      return { ...q, question_text: parsedText };
    }) || [];
    
    // Extract options from the nested query
    const options = questions?.flatMap(q => q.options).map((o: any) => ({
      ...o,
      option_text: getLocalizedText(o.option_text, defaultLang),
    })) || [];

    const { data: submissions } = await supabase
      .from('quiz_submissions')
      .select('id, respondent_name, score, total_points, answers, cheat_warnings, respondent_details, time_taken_seconds, submitted_at')
      .eq('quiz_id', quizId)
      .order('score', { ascending: false });

    return { success: true, quiz, questions: formattedQuestions, options: options, submissions: submissions || [] };
  } catch (error: any) {
    console.error("Export error:", error);
    return { error: "Failed to fetch export data." };
  }
}