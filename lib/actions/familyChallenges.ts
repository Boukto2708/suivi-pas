"use server";

import { revalidatePath } from "next/cache";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import type { FamilyChallenge } from "@/lib/types";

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

function validateChallengeInput(label: string, targetSteps: number, startDate: string, endDate: string) {
  const cleanLabel = label.trim();
  if (cleanLabel === "") throw new Error("Le libellé est requis.");
  if (!Number.isFinite(targetSteps) || targetSteps <= 0) {
    throw new Error("L'objectif doit être un nombre positif.");
  }
  if (!startDate || !endDate) throw new Error("La période est requise.");
  if (endDate < startDate) throw new Error("La date de fin doit être après la date de début.");
  return cleanLabel;
}

export async function createFamilyChallenge(
  label: string,
  targetSteps: number,
  startDate: string,
  endDate: string
) {
  const cleanLabel = validateChallengeInput(label, targetSteps, startDate, endDate);

  const supabase = createServerSupabaseClient();
  const { error } = await supabase.from("family_challenges").insert({
    label: cleanLabel,
    target_steps: Math.round(targetSteps),
    start_date: startDate,
    end_date: endDate,
  });
  if (error) throw new Error(error.message);

  revalidatePath("/");
}

export async function updateFamilyChallenge(
  id: string,
  label: string,
  targetSteps: number,
  startDate: string,
  endDate: string
) {
  const cleanLabel = validateChallengeInput(label, targetSteps, startDate, endDate);

  const supabase = createServerSupabaseClient();
  const { error } = await supabase
    .from("family_challenges")
    .update({
      label: cleanLabel,
      target_steps: Math.round(targetSteps),
      start_date: startDate,
      end_date: endDate,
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
