-- Comprehensive Performance Indexes for Hand of MCQ
-- Execute this script in your Supabase SQL Editor.

-- 1. Index for fetching a user's quizzes (used heavily in the dashboard)
CREATE INDEX IF NOT EXISTS idx_quizzes_creator_id ON quizzes(creator_id);

-- 2. Index for fetching questions belonging to a specific quiz (used on quiz load)
CREATE INDEX IF NOT EXISTS idx_questions_quiz_id ON questions(quiz_id);

-- 3. Index for fetching options belonging to specific questions (used on quiz load and grading)
CREATE INDEX IF NOT EXISTS idx_options_question_id ON options(question_id);

-- 4. Index for fetching submissions belonging to a specific quiz (used heavily in the results dashboard)
CREATE INDEX IF NOT EXISTS idx_quiz_submissions_quiz_id ON quiz_submissions(quiz_id);

-- 5. Optional: Compound index on quiz_submissions (quiz_id, score DESC) to optimize leaderboard sorting natively if done in SQL later
CREATE INDEX IF NOT EXISTS idx_quiz_submissions_quiz_score ON quiz_submissions(quiz_id, score DESC);
