-- Admin Panel, Orphaned Data Cleanup, and Configurable Max Warnings Setup
-- Execute this script in your Supabase SQL Editor.

-- 1. Add max_warnings, candidate_mode, allowed_users, and languages columns to quizzes
ALTER TABLE quizzes
ADD COLUMN IF NOT EXISTS max_warnings INTEGER DEFAULT 3;

ALTER TABLE quizzes
ADD COLUMN IF NOT EXISTS candidate_mode TEXT DEFAULT 'normal';

ALTER TABLE quizzes
ADD COLUMN IF NOT EXISTS allowed_users JSONB DEFAULT '[]'::jsonb;

ALTER TABLE quizzes
ADD COLUMN IF NOT EXISTS languages JSONB DEFAULT '["eng"]'::jsonb;

ALTER TABLE quizzes
ADD COLUMN IF NOT EXISTS default_correct_mark DOUBLE PRECISION DEFAULT 1;

ALTER TABLE quizzes
ADD COLUMN IF NOT EXISTS default_wrong_mark DOUBLE PRECISION DEFAULT 0;

ALTER TABLE quizzes
ADD COLUMN IF NOT EXISTS default_skip_mark DOUBLE PRECISION DEFAULT 0;

-- Allow fractional/negative marks in questions and submissions
ALTER TABLE questions
ALTER COLUMN points TYPE DOUBLE PRECISION USING points::DOUBLE PRECISION;

-- Add compressed WebP image storage column to questions
ALTER TABLE questions
ADD COLUMN IF NOT EXISTS image_url TEXT;

ALTER TABLE quiz_submissions
ALTER COLUMN score TYPE DOUBLE PRECISION USING score::DOUBLE PRECISION;

ALTER TABLE quiz_submissions
ALTER COLUMN total_points TYPE DOUBLE PRECISION USING total_points::DOUBLE PRECISION;

-- 2. Grant Super Admin (mcqadmin@gmail.com) full read/delete access via RLS policies
DO $$
BEGIN
  -- profiles
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE tablename = 'profiles' AND policyname = 'Super Admin full access on profiles') THEN
    CREATE POLICY "Super Admin full access on profiles" ON profiles
      FOR ALL TO authenticated
      USING ((auth.jwt() ->> 'email') = 'mcqadmin@gmail.com')
      WITH CHECK ((auth.jwt() ->> 'email') = 'mcqadmin@gmail.com');
  END IF;

  -- quizzes
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE tablename = 'quizzes' AND policyname = 'Super Admin full access on quizzes') THEN
    CREATE POLICY "Super Admin full access on quizzes" ON quizzes
      FOR ALL TO authenticated
      USING ((auth.jwt() ->> 'email') = 'mcqadmin@gmail.com')
      WITH CHECK ((auth.jwt() ->> 'email') = 'mcqadmin@gmail.com');
  END IF;

  -- questions
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE tablename = 'questions' AND policyname = 'Super Admin full access on questions') THEN
    CREATE POLICY "Super Admin full access on questions" ON questions
      FOR ALL TO authenticated
      USING ((auth.jwt() ->> 'email') = 'mcqadmin@gmail.com')
      WITH CHECK ((auth.jwt() ->> 'email') = 'mcqadmin@gmail.com');
  END IF;

  -- options
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE tablename = 'options' AND policyname = 'Super Admin full access on options') THEN
    CREATE POLICY "Super Admin full access on options" ON options
      FOR ALL TO authenticated
      USING ((auth.jwt() ->> 'email') = 'mcqadmin@gmail.com')
      WITH CHECK ((auth.jwt() ->> 'email') = 'mcqadmin@gmail.com');
  END IF;

  -- quiz_submissions
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE tablename = 'quiz_submissions' AND policyname = 'Super Admin full access on quiz_submissions') THEN
    CREATE POLICY "Super Admin full access on quiz_submissions" ON quiz_submissions
      FOR ALL TO authenticated
      USING ((auth.jwt() ->> 'email') = 'mcqadmin@gmail.com')
      WITH CHECK ((auth.jwt() ->> 'email') = 'mcqadmin@gmail.com');
  END IF;

  -- Allow quiz creators to delete submissions belonging to their own quizzes
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE tablename = 'quiz_submissions' AND policyname = 'Creators can delete submissions of their quizzes') THEN
    CREATE POLICY "Creators can delete submissions of their quizzes" ON quiz_submissions
      FOR DELETE TO authenticated
      USING (
        EXISTS (
          SELECT 1 FROM quizzes
          WHERE quizzes.id = quiz_submissions.quiz_id
            AND quizzes.creator_id = auth.uid()
        )
      );
  END IF;
END $$;

-- 3. Secure RPC for Super Admin to list auth.users (for complete user visibility & orphan detection)
CREATE OR REPLACE FUNCTION admin_get_auth_users()
RETURNS TABLE (
  id UUID,
  email TEXT,
  created_at TIMESTAMPTZ,
  last_sign_in_at TIMESTAMPTZ
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, auth
AS $$
BEGIN
  IF (auth.jwt() ->> 'email') IS DISTINCT FROM 'mcqadmin@gmail.com' THEN
    RAISE EXCEPTION 'Unauthorized: Super Admin access required.';
  END IF;

  RETURN QUERY
  SELECT u.id, u.email::TEXT, u.created_at, u.last_sign_in_at
  FROM auth.users u
  ORDER BY u.created_at DESC;
END;
$$;

-- 4. Secure RPC for Super Admin to completely delete a user and all their quizzes, questions, options, submissions, profile, and auth record
CREATE OR REPLACE FUNCTION admin_delete_user(target_user_id UUID)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, auth
AS $$
BEGIN
  IF (auth.jwt() ->> 'email') IS DISTINCT FROM 'mcqadmin@gmail.com' THEN
    RAISE EXCEPTION 'Unauthorized: Super Admin access required.';
  END IF;

  -- Delete submissions belonging to target user's quizzes
  DELETE FROM quiz_submissions
  WHERE quiz_id IN (SELECT id FROM quizzes WHERE creator_id = target_user_id);

  -- Delete options belonging to questions of target user's quizzes
  DELETE FROM options
  WHERE question_id IN (
    SELECT q.id FROM questions q
    JOIN quizzes qz ON q.quiz_id = qz.id
    WHERE qz.creator_id = target_user_id
  );

  -- Delete questions belonging to target user's quizzes
  DELETE FROM questions
  WHERE quiz_id IN (SELECT id FROM quizzes WHERE creator_id = target_user_id);

  -- Delete quizzes belonging to target user
  DELETE FROM quizzes WHERE creator_id = target_user_id;

  -- Delete profile
  DELETE FROM profiles WHERE id = target_user_id;

  -- Delete auth user
  DELETE FROM auth.users WHERE id = target_user_id;
END;
$$;
