"use server";

import { revalidatePath } from "next/cache";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import type { Reward } from "@/lib/types";

export async function listRewards(profileId: string): Promise<Reward[]> {
  const supabase = createServerSupabaseClient();
  const { data, error } = await supabase
    .from("rewards")
    .select("*")
    .eq("profile_id", profileId)
    .order("created_at", { ascending: true });
  if (error) throw new Error(error.message);
  return data ?? [];
}

export type RewardTrigger = { threshold: number } | { activityGoalId: string };

export async function createReward(
  profileId: string,
  label: string,
  trigger: RewardTrigger,
  secret: boolean = false
) {
  const cleanLabel = label.trim();
  if (cleanLabel === "") throw new Error("Le libellé est requis.");

  const supabase = createServerSupabaseClient();

  if ("threshold" in trigger) {
    if (!Number.isFinite(trigger.threshold) || trigger.threshold <= 0) {
      throw new Error("Le seuil doit être un nombre positif.");
    }
    const { error } = await supabase
      .from("rewards")
      .insert({ profile_id: profileId, label: cleanLabel, threshold: Math.round(trigger.threshold), secret });
    if (error) throw new Error(error.message);
  } else {
    if (!trigger.activityGoalId) throw new Error("Choisis un objectif.");
    const { error } = await supabase
      .from("rewards")
      .insert({ profile_id: profileId, label: cleanLabel, activity_goal_id: trigger.activityGoalId, secret });
    if (error) throw new Error(error.message);
  }

  revalidatePath("/");
}

export async function deleteReward(id: string) {
  const supabase = createServerSupabaseClient();
  const { error } = await supabase.from("rewards").delete().eq("id", id);
  if (error) throw new Error(error.message);

  revalidatePath("/");
}
