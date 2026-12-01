import { LanguageCode } from "@/utils/quizLanguages";

export interface Option {
  id: string;
  text: string;
  isCorrect: boolean;
  translations?: Partial<Record<LanguageCode, string>>;
}

export interface Question {
  id: string;
  text: string;
  points: number;
  imageUrl?: string;
  options: Option[];
  statements?: string[];
  translations?: Partial<Record<LanguageCode, string>>;
  multiStatements?: Partial<Record<LanguageCode, string>>[];
}

export interface IntroField {
  id: string;
  label: string;
  type: 'text' | 'email' | 'tel' | 'select';
  options?: string[]; // Used only if type is 'select'
  required: boolean;
}

export interface AllowedUser {
  id: string;
  name: string;
  college: string;
}

export interface QuizState {
  title: string;
  description: string;
  time_limit_seconds: number | null;
  require_password: boolean;
  quiz_password: string;
  shuffle_questions: boolean;
  is_published: boolean;
  intro_fields: IntroField[];
  show_results: boolean;
  max_warnings?: number;
  default_correct_mark?: number;
  default_wrong_mark?: number;
  default_skip_mark?: number;
  candidate_mode?: 'normal' | 'restricted';
  allowed_users?: AllowedUser[];
  question_mode?: 'normal' | 'multilang';
  languages?: LanguageCode[];
  start_time: string | null;
  end_time: string | null;
}
