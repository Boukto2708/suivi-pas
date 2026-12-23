"use server";

import { revalidatePath } from "next/cache";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import type { StepGoal } from "@/lib/types";

export async function getGoalForYear(profileId: string, year: number): Promise<StepGoal | null> {
  const supabase = createServerSupabaseClient();
  const { data, error } = await supabase
    .from("step_goals")
    .select("*")
    .eq("profile_id", profileId)
    .eq("year", year)
    .maybeSingle();
  if (error) throw new Error(error.message);
  return data;
}

export async function listGoalsForProfile(profileId: string): Promise<StepGoal[]> {
  const supabase = createServerSupabaseClient();
  const { data, error } = await supabase
    .from("step_goals")
    .select("*")
    .eq("profile_id", profileId)
    .order("year", { ascending: false });
  if (error) throw new Error(error.message);
  return data ?? [];
}

export async function setGoalForYear(profileId: string, year: number, targetSteps: number) {
  if (!Number.isFinite(targetSteps) || targetSteps <= 0) {
    throw new Error("L'objectif doit être un nombre positif.");
  }

  const supabase = createServerSupabaseClient();
  const { error } = await supabase
    .from("step_goals")
    .upsert(
      { profile_id: profileId, year, target_steps: Math.round(targetSteps), updated_at: new Date().toISOString() },
      { onConflict: "profile_id,year" }
    );
  if (error) throw new Error(error.message);

  revalidatePath("/");
}
