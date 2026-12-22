import { supabase } from "@/integrations/supabase/client";
import type { AgeTier, ProgressLike, QuizReviewItem } from "@/lib/kids-learning";

/**
 * Typed access to the Kids Learning Center tables/RPCs.
 * Quiz questions and answers are never read from tables on the client:
 * get_kid_quiz returns prompts/options only, submit_kid_quiz scores
 * on the server. PINs are only ever sent to server RPCs that store a
 * bcrypt hash — there is no client-side or hardcoded PIN anywhere.
 */

export interface KidProfile {
  id: string;
  parent_id: string;
  display_name: string;
  age: number;
  age_tier: AgeTier;
  avatar_key: string;
  created_at: string;
}

export interface LearningModule {
  id: string;
  slug: string;
  title: string;
  subject: string;
  description: string;
  age_tier: AgeTier;
  lesson_content: string;
  sort_order: number;
  time_limit_seconds: number | null;
  is_active: boolean;
}

export interface KidProgress extends ProgressLike {
  id: string;
  kid_id: string;
}

export interface QuizQuestion {
  id: string;
  prompt: string;
  options: string[];
  sort_order: number;
}

export interface QuizPayload {
  module: {
    id: string;
    title: string;
    subject: string;
    age_tier: AgeTier;
    time_limit_seconds: number | null;
  };
  questions: QuizQuestion[];
}

export interface QuizResult {
  attempt_id?: string;
  module_id?: string;
  score_percent: number;
  correct_count: number;
  total_count: number;
  passed: boolean;
  next_module_id?: string | null;
  next_module_title?: string | null;
  review: QuizReviewItem[];
}

export interface QuizAttempt {
  id: string;
  kid_id: string;
  module_id: string;
  score_percent: number;
  duration_seconds: number;
  review: QuizReviewItem[];
  submitted_at: string;
}

type RpcResult<T> = { data: T | null; error: { message: string; code?: string } | null };

/** RPC cast: generated types predate the p_old_pin argument. */
const rpc = <T>(name: string, args?: Record<string, unknown>): Promise<RpcResult<T>> =>
  (
    supabase.rpc as unknown as (
      fn: string,
      params?: Record<string, unknown>,
    ) => Promise<RpcResult<T>>
  )(name, args);

export const fetchKidProfiles = async (parentId: string): Promise<KidProfile[]> => {
  const { data, error } = await supabase
    .from("kid_profiles")
    .select("id,parent_id,display_name,age,age_tier,avatar_key,created_at")
    .eq("parent_id", parentId)
    .order("created_at", { ascending: true });
  if (error) throw error;
  return (data ?? []) as KidProfile[];
};

export const fetchLearningModules = async (): Promise<LearningModule[]> => {
  const { data, error } = await supabase
    .from("learning_modules")
    .select("id,slug,title,subject,description,age_tier,lesson_content,sort_order,time_limit_seconds,is_active")
    .eq("is_active", true)
    .order("age_tier", { ascending: true })
    .order("sort_order", { ascending: true });
  if (error) throw error;
  return (data ?? []) as LearningModule[];
};

export const fetchModuleById = async (id: string): Promise<LearningModule | null> => {
  const { data, error } = await supabase
    .from("learning_modules")
    .select("id,slug,title,subject,description,age_tier,lesson_content,sort_order,time_limit_seconds,is_active")
    .eq("id", id)
    .maybeSingle();
  if (error) throw error;
  return (data as LearningModule | null) ?? null;
};

export const fetchProgress = async (kidIds: string[]): Promise<KidProgress[]> => {
  if (kidIds.length === 0) return [];
  const { data, error } = await supabase
    .from("kid_learning_progress")
    .select("id,kid_id,module_id,status,best_score,attempts_count,last_position,checkpoint,updated_at")
    .in("kid_id", kidIds)
    .order("updated_at", { ascending: false });
  if (error) throw error;
  return (data ?? []) as KidProgress[];
};

export const fetchQuizAttempts = async (kidIds: string[], limit = 30): Promise<QuizAttempt[]> => {
  if (kidIds.length === 0) return [];
  const { data, error } = await supabase
    .from("kid_quiz_attempts")
    .select("id,kid_id,module_id,score_percent,duration_seconds,review,submitted_at")
    .in("kid_id", kidIds)
    .order("submitted_at", { ascending: false })
    .limit(limit);
  if (error) throw error;
  return (data ?? []) as unknown as QuizAttempt[];
};

export const createKidProfile = async (
  displayName: string,
  age: number,
  avatarKey: string,
): Promise<KidProfile> => {
  const { data, error } = await rpc<KidProfile>("create_kid_profile", {
    p_display_name: displayName,
    p_age: age,
    p_avatar_key: avatarKey,
  });
  if (error) throw error;
  if (!data) throw new Error("Could not create the learner profile.");
  return data;
};

export const deleteKidProfile = async (kidId: string): Promise<void> => {
  const { error } = await supabase.from("kid_profiles").delete().eq("id", kidId);
  if (error) throw error;
};

export const hasParentPin = async (): Promise<boolean> => {
  const { data, error } = await rpc<boolean>("has_kids_parent_pin");
  if (error) throw error;
  return data === true;
};

/**
 * Set the parent PIN. When a PIN already exists the server requires
 * the current PIN (p_old_pin) and returns false if it is wrong or the
 * account is locked out — it never accepts a replacement blindly.
 */
export const setParentPin = async (pin: string, oldPin?: string): Promise<boolean> => {
  const { data, error } = await rpc<boolean>("set_kids_parent_pin", {
    p_pin: pin,
    p_old_pin: oldPin ?? null,
  });
  if (error) throw error;
  return data === true;
};

export const kidsPinResetRequired = async (): Promise<boolean> => {
  const { data, error } = await rpc<boolean>("kids_pin_reset_required");
  if (error) return false;
  return data === true;
};

export const verifyParentPin = async (pin: string): Promise<boolean> => {
  const { data, error } = await rpc<boolean>("verify_kids_parent_pin", { p_pin: pin });
  if (error) throw error;
  return data === true;
};

export const saveCheckpoint = async (
  kidId: string,
  moduleId: string,
  lastPosition: number,
  checkpoint: Record<string, unknown>,
): Promise<void> => {
  const { error } = await rpc<boolean>("save_kid_learning_checkpoint", {
    p_kid_id: kidId,
    p_module_id: moduleId,
    p_last_position: Math.max(0, Math.round(lastPosition)),
    p_checkpoint: checkpoint,
  });
  if (error) throw error;
};

export const fetchQuiz = async (kidId: string, moduleId: string): Promise<QuizPayload> => {
  const { data, error } = await rpc<QuizPayload>("get_kid_quiz", {
    p_kid_id: kidId,
    p_module_id: moduleId,
  });
  if (error) throw error;
  if (!data) throw new Error("This quiz is not available right now.");
  return {
    ...data,
    questions: (data.questions ?? []).map((q) => ({
      ...q,
      options: Array.isArray(q.options) ? q.options.map(String) : [],
    })),
  };
};

export const submitQuiz = async (
  kidId: string,
  moduleId: string,
  answers: { question_id: string; selected_option: string }[],
  durationSeconds: number,
): Promise<QuizResult> => {
  const { data, error } = await rpc<QuizResult>("submit_kid_quiz", {
    p_kid_id: kidId,
    p_module_id: moduleId,
    p_answers: answers,
    p_duration_seconds: Math.max(0, Math.round(durationSeconds)),
  });
  if (error) throw error;
  if (!data) throw new Error("Could not submit the quiz. Please try again.");
  return { ...data, review: data.review ?? [] };
};
