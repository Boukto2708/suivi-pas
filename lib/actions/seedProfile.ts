"use server";

import { revalidatePath } from "next/cache";
import { createServerSupabaseClient } from "@/lib/supabase/server";

/** Copie les défis et récompenses de Papa (profil de référence) vers un autre
 * profil pour qu'il démarre avec la même base. Idempotent : un défi ou une
 * récompense déjà présent (même libellé) n'est jamais dupliqué. */
export async function seedProfileFromPapa(targetProfileId: string) {
  const supabase = createServerSupabaseClient();

  const { data: papa, error: papaError } = await supabase
    .from("profiles")
    .select("id")
    .eq("name", "Papa")
    .maybeSingle();
  if (papaError) throw new Error(papaError.message);
  if (!papa || papa.id === targetProfileId) return;

  const [papaGoalsRes, papaRewardsRes, targetGoalsRes] = await Promise.all([
    supabase.from("activity_goals").select("*").eq("profile_id", papa.id),
    supabase.from("rewards").select("*").eq("profile_id", papa.id),
    supabase.from("activity_goals").select("id, label").eq("profile_id", targetProfileId),
  ]);
  if (papaGoalsRes.error) throw new Error(papaGoalsRes.error.message);
  if (papaRewardsRes.error) throw new Error(papaRewardsRes.error.message);
  if (targetGoalsRes.error) throw new Error(targetGoalsRes.error.message);

  const papaGoals = papaGoalsRes.data ?? [];
  const papaRewards = papaRewardsRes.data ?? [];
  const existingGoalLabels = new Set((targetGoalsRes.data ?? []).map((g) => g.label));

  const goalsToInsert = papaGoals
    .filter((g) => !existingGoalLabels.has(g.label))
    .map((g) => ({
      profile_id: targetProfileId,
      label: g.label,
      type: g.type,
      program: g.program,
    }));

  if (goalsToInsert.length > 0) {
    const { error } = await supabase.from("activity_goals").insert(goalsToInsert);
    if (error) throw new Error(error.message);
  }

  const { data: refreshedTargetGoals, error: refreshError } = await supabase
    .from("activity_goals")
    .select("id, label")
    .eq("profile_id", targetProfileId);
  if (refreshError) throw new Error(refreshError.message);
  const labelToTargetGoalId = new Map((refreshedTargetGoals ?? []).map((g) => [g.label, g.id]));
  const papaGoalIdToLabel = new Map(papaGoals.map((g) => [g.id, g.label]));

  const { data: targetRewards, error: targetRewardsError } = await supabase
    .from("rewards")
    .select("label")
    .eq("profile_id", targetProfileId);
  if (targetRewardsError) throw new Error(targetRewardsError.message);
  const existingRewardLabels = new Set((targetRewards ?? []).map((r) => r.label));

  const rewardsToInsert: {
    profile_id: string;
    label: string;
    threshold: number | null;
    activity_goal_id: string | null;
    secret: boolean;
  }[] = [];

  for (const r of papaRewards) {
    if (existingRewardLabels.has(r.label)) continue;

    if (r.activity_goal_id) {
      const papaLabel = papaGoalIdToLabel.get(r.activity_goal_id);
      const targetGoalId = papaLabel ? labelToTargetGoalId.get(papaLabel) : undefined;
      if (!targetGoalId) continue;
      rewardsToInsert.push({
        profile_id: targetProfileId,
        label: r.label,
        threshold: null,
        activity_goal_id: targetGoalId,
        secret: r.secret,
      });
    } else {
      rewardsToInsert.push({
        profile_id: targetProfileId,
        label: r.label,
        threshold: r.threshold,
        activity_goal_id: null,
        secret: r.secret,
      });
    }
  }

  if (rewardsToInsert.length > 0) {
    const { error } = await supabase.from("rewards").insert(rewardsToInsert);
    if (error) throw new Error(error.message);
  }

  revalidatePath("/");
}
