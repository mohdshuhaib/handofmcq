'use server'

import { createClient } from "@/utils/supabase/server";
import { createClient as createSupabaseAdmin } from "@supabase/supabase-js";
import { revalidatePath } from "next/cache";

const ADMIN_EMAIL = "mcqadmin@gmail.com";

async function verifySuperAdmin() {
  const supabase = await createClient();
  const { data: { user }, error } = await supabase.auth.getUser();

  if (error || !user || user.email?.toLowerCase() !== ADMIN_EMAIL) {
    throw new Error("Unauthorized: Super Admin access required.");
  }

  return { supabase, user };
}

function getServiceRoleClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (url && serviceKey) {
    return createSupabaseAdmin(url, serviceKey, {
      auth: { autoRefreshToken: false, persistSession: false },
    });
  }
  return null;
}

export async function adminDeleteQuiz(quizId: string) {
  try {
    const { supabase } = await verifySuperAdmin();
    const db = getServiceRoleClient() || supabase;

    // 1. Delete submissions for this quiz
    await db.from("quiz_submissions").delete().eq("quiz_id", quizId);

    // 2. Fetch question IDs for this quiz to delete their options
    const { data: questions } = await db
      .from("questions")
      .select("id")
      .eq("quiz_id", quizId);

    const questionIds = questions?.map((q: any) => q.id) || [];
    if (questionIds.length > 0) {
      await db.from("options").delete().in("question_id", questionIds);
    }

    // 3. Delete questions for this quiz
    await db.from("questions").delete().eq("quiz_id", quizId);

    // 4. Delete the quiz itself
    const { error } = await db.from("quizzes").delete().eq("id", quizId);
    if (error) throw error;

    revalidatePath("/dashboard/admin");
    return { success: true };
  } catch (err: any) {
    console.error("Admin delete quiz error:", err);
    return { error: err.message || "Failed to delete quiz." };
  }
}

export async function adminDeleteUser(targetUserId: string) {
  try {
    const { supabase, user } = await verifySuperAdmin();
    if (targetUserId === user.id) {
      return { error: "Cannot delete the active Super Admin account." };
    }

    // 1. Try the SECURITY DEFINER RPC first (deletes quizzes, questions, options, submissions, profile, AND auth.users)
    const { error: rpcError } = await supabase.rpc("admin_delete_user", {
      target_user_id: targetUserId,
    });

    if (!rpcError) {
      revalidatePath("/dashboard/admin");
      return { success: true };
    }

    // 2. Fallback: manual cascade delete via service role client or authenticated client
    const db = getServiceRoleClient() || supabase;

    const { data: userQuizzes } = await db
      .from("quizzes")
      .select("id")
      .eq("creator_id", targetUserId);

    const quizIds = userQuizzes?.map((q: any) => q.id) || [];

    if (quizIds.length > 0) {
      await db.from("quiz_submissions").delete().in("quiz_id", quizIds);

      const { data: questions } = await db
        .from("questions")
        .select("id")
        .in("quiz_id", quizIds);

      const questionIds = questions?.map((q: any) => q.id) || [];
      if (questionIds.length > 0) {
        await db.from("options").delete().in("question_id", questionIds);
      }

      await db.from("questions").delete().in("quiz_id", quizIds);
      await db.from("quizzes").delete().in("id", quizIds);
    }

    await db.from("profiles").delete().eq("id", targetUserId);

    // If service role client is available, also remove from auth.users
    const adminClient = getServiceRoleClient();
    if (adminClient) {
      await adminClient.auth.admin.deleteUser(targetUserId);
    }

    revalidatePath("/dashboard/admin");
    return { success: true };
  } catch (err: any) {
    console.error("Admin delete user error:", err);
    return { error: err.message || "Failed to delete user." };
  }
}

export async function adminDeleteOrphans(
  category: "quizzes" | "questions" | "options" | "submissions",
  ids: string[]
) {
  try {
    const { supabase } = await verifySuperAdmin();
    const db = getServiceRoleClient() || supabase;

    if (!ids || ids.length === 0) return { success: true };

    if (category === "quizzes") {
      // Cascade clean any child records of these orphaned quizzes too
      await db.from("quiz_submissions").delete().in("quiz_id", ids);
      const { data: questions } = await db
        .from("questions")
        .select("id")
        .in("quiz_id", ids);
      const questionIds = questions?.map((q: any) => q.id) || [];
      if (questionIds.length > 0) {
        await db.from("options").delete().in("question_id", questionIds);
      }
      await db.from("questions").delete().in("quiz_id", ids);
      const { error } = await db.from("quizzes").delete().in("id", ids);
      if (error) throw error;
    } else if (category === "questions") {
      await db.from("options").delete().in("question_id", ids);
      const { error } = await db.from("questions").delete().in("id", ids);
      if (error) throw error;
    } else if (category === "options") {
      const { error } = await db.from("options").delete().in("id", ids);
      if (error) throw error;
    } else if (category === "submissions") {
      const { error } = await db.from("quiz_submissions").delete().in("id", ids);
      if (error) throw error;
    }

    revalidatePath("/dashboard/admin");
    return { success: true };
  } catch (err: any) {
    console.error("Admin delete orphans error:", err);
    return { error: err.message || "Failed to clean orphaned records." };
  }
}
