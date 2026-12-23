"use server";

import { revalidatePath } from "next/cache";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import type { FamilyChallenge, FamilyChallengeMilestone } from "@/lib/types";

/** Un seul défi famille actif à la fois : le plus récent créé. */
export async function getActiveFamilyChallenge(): Promise<FamilyChallenge | null> {
  const supabase = createServerSupabaseClient();
  const { data, error } = await supabase
    .from("family_challenges")
    .select("*")
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  if (error) throw new Error(error.message);
  return data;
}

function validateChallengeInput(
  label: string,
  targetSteps: number,
  startDate: string,
  endDate: string,
  milestones: FamilyChallengeMilestone[]
) {
  const cleanLabel = label.trim();
  if (cleanLabel === "") throw new Error("Le libellé est requis.");
  if (!Number.isFinite(targetSteps) || targetSteps <= 0) {
    throw new Error("L'objectif doit être un nombre positif.");
  }
  if (!startDate || !endDate) throw new Error("La période est requise.");
  if (endDate < startDate) throw new Error("La date de fin doit être après la date de début.");
  for (const m of milestones) {
    if (!Number.isFinite(m.steps) || m.steps <= 0 || m.steps >= targetSteps) {
      throw new Error("Chaque étape doit être un nombre de pas positif, inférieur à l'objectif final.");
    }
    if (m.reward.trim() === "") throw new Error("Chaque étape doit avoir une récompense.");
  }
  return cleanLabel;
}

export async function createFamilyChallenge(
  label: string,
  targetSteps: number,
  startDate: string,
  endDate: string,
  milestones: FamilyChallengeMilestone[] = []
) {
  const cleanLabel = validateChallengeInput(label, targetSteps, startDate, endDate, milestones);

  const supabase = createServerSupabaseClient();
  const { error } = await supabase.from("family_challenges").insert({
    label: cleanLabel,
    target_steps: Math.round(targetSteps),
    start_date: startDate,
    end_date: endDate,
    milestones: [...milestones].sort((a, b) => a.steps - b.steps),
  });
  if (error) throw new Error(error.message);

  revalidatePath("/");
}

export async function updateFamilyChallenge(
  id: string,
  label: string,
  targetSteps: number,
  startDate: string,
  endDate: string,
  milestones: FamilyChallengeMilestone[] = []
) {
  const cleanLabel = validateChallengeInput(label, targetSteps, startDate, endDate, milestones);

  const supabase = createServerSupabaseClient();
  const { error } = await supabase
    .from("family_challenges")
    .update({
      label: cleanLabel,
      target_steps: Math.round(targetSteps),
      start_date: startDate,
      end_date: endDate,
      milestones: [...milestones].sort((a, b) => a.steps - b.steps),
    })
    .eq("id", id);
  if (error) throw new Error(error.message);

  revalidatePath("/");
}

export async function deleteFamilyChallenge(id: string) {
  const supabase = createServerSupabaseClient();
  const { error } = await supabase.from("family_challenges").delete().eq("id", id);
  if (error) throw new Error(error.message);

  revalidatePath("/");
}

/** Somme des pas de tous les profils sur la période [startDate, endDate] (incluse). */
export async function sumStepsInRange(startDate: string, endDate: string): Promise<number> {
  const supabase = createServerSupabaseClient();
  const { data, error } = await supabase
    .from("step_entries")
    .select("steps")
    .gte("date", startDate)
    .lte("date", endDate);
  if (error) throw new Error(error.message);
  return (data ?? []).reduce((sum, row) => sum + row.steps, 0);
}
