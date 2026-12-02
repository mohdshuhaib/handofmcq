'use server'

import { createClient } from "@/utils/supabase/server";
import { createClient as createSupabaseAdmin } from "@supabase/supabase-js";
import { revalidatePath } from "next/cache";

function getAdminOrUserClient(fallbackClient: any) {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (url && serviceKey) {
    return createSupabaseAdmin(url, serviceKey, {
      auth: { autoRefreshToken: false, persistSession: false },
    });
  }
  return fallbackClient;
}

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

    const db = getAdminOrUserClient(supabase);
    const { data: deletedRows, error } = await db
      .from("quiz_submissions")
      .delete()
      .eq("id", submissionId)
      .eq("quiz_id", quizId)
      .select("id");

    if (error) throw error;

    if (!deletedRows || deletedRows.length === 0) {
      return {
        error:
          "Database blocked deleting this result (missing DELETE RLS policy on quiz_submissions). Please run supabase_admin_and_warnings.sql in your Supabase SQL Editor.",
      };
    }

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

    const db = getAdminOrUserClient(supabase);
    const { data: deletedRows, error } = await db
      .from("quiz_submissions")
      .delete()
      .eq("quiz_id", quizId)
      .select("id");

    if (error) throw error;

    if (!deletedRows || deletedRows.length === 0) {
      return {
        error:
          "Database blocked deleting results (missing DELETE RLS policy on quiz_submissions). Please run supabase_admin_and_warnings.sql in your Supabase SQL Editor.",
      };
    }

    revalidatePath(`/dashboard/results/${quizId}`);
    revalidatePath("/dashboard");
    return { success: true };
  } catch (err: any) {
    console.error("Delete all submissions error:", err);
    return { error: err.message || "Failed to delete all results." };
  }
}
