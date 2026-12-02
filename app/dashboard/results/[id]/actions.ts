'use server'

import { createClient } from "@/utils/supabase/server";
import { revalidatePath } from "next/cache";

export async function deleteSubmission(quizId: string, submissionId: string) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();

  if (!user) return { error: "Unauthorized" };

  try {
    // Verify quiz ownership before deleting
    const { data: quiz, error: quizErr } = await supabase
      .from("quizzes")
      .select("id")
      .eq("id", quizId)
      .eq("creator_id", user.id)
      .single();

    if (quizErr || !quiz) {
      return { error: "Unauthorized: You do not own this quiz." };
    }

    const { error } = await supabase
      .from("quiz_submissions")
      .delete()
      .eq("id", submissionId)
      .eq("quiz_id", quizId);

    if (error) throw error;

    revalidatePath(`/dashboard/results/${quizId}`);
    revalidatePath("/dashboard");
    return { success: true };
  } catch (err: any) {
    console.error("Delete submission error:", err);
    return { error: err.message || "Failed to delete result." };
  }
}

export async function deleteAllSubmissions(quizId: string) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();

  if (!user) return { error: "Unauthorized" };

  try {
    // Verify quiz ownership before deleting all submissions
    const { data: quiz, error: quizErr } = await supabase
      .from("quizzes")
      .select("id")
      .eq("id", quizId)
      .eq("creator_id", user.id)
      .single();

    if (quizErr || !quiz) {
      return { error: "Unauthorized: You do not own this quiz." };
    }

    const { error } = await supabase
      .from("quiz_submissions")
      .delete()
      .eq("quiz_id", quizId);

    if (error) throw error;

    revalidatePath(`/dashboard/results/${quizId}`);
    revalidatePath("/dashboard");
    return { success: true };
  } catch (err: any) {
    console.error("Delete all submissions error:", err);
    return { error: err.message || "Failed to delete all results." };
  }
}
