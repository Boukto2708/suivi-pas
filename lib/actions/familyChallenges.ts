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

export async function createFamilyChallenge(label: string, targetSteps: number) {
  const cleanLabel = label.trim();
  if (cleanLabel === "") throw new Error("Le libellé est requis.");
  if (!Number.isFinite(targetSteps) || targetSteps <= 0) {
    throw new Error("L'objectif doit être un nombre positif.");
  }

  const supabase = createServerSupabaseClient();
  const { error } = await supabase.from("family_challenges").insert({
    label: cleanLabel,
    target_steps: Math.round(targetSteps),
  });
  if (error) throw new Error(error.message);

  revalidatePath("/");
}

export async function deleteFamilyChallenge(id: string) {
  const supabase = createServerSupabaseClient();
  const { error } = await supabase.from("family_challenges").delete().eq("id", id);
  if (error) throw new Error(error.message);

  revalidatePath("/");
}

/** Somme des pas de tous les profils sur la semaine (lundi-dimanche) en cours. */
export async function sumStepsThisWeekAllProfiles(now: Date = new Date()): Promise<number> {
  const day = now.getUTCDay();
  const diff = day === 0 ? -6 : 1 - day;
  const weekStart = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() + diff));
  const weekStartIso = weekStart.toISOString().slice(0, 10);
  const weekEndIso = new Date(weekStart.getTime() + 6 * 86400000).toISOString().slice(0, 10);

  const supabase = createServerSupabaseClient();
  const { data, error } = await supabase
    .from("step_entries")
    .select("steps")
    .gte("date", weekStartIso)
    .lte("date", weekEndIso);
  if (error) throw new Error(error.message);
  return (data ?? []).reduce((sum, row) => sum + row.steps, 0);
}
