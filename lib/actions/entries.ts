"use server";

import { revalidatePath } from "next/cache";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import type { StepEntry } from "@/lib/types";

export async function listEntriesForYear(profileId: string, year: number): Promise<StepEntry[]> {
  const supabase = createServerSupabaseClient();
  const { data, error } = await supabase
    .from("step_entries")
    .select("*")
    .eq("profile_id", profileId)
    .eq("year", year)
    .order("date", { ascending: false })
    .order("created_at", { ascending: false });
  if (error) throw new Error(error.message);
  return data ?? [];
}

/** Entrées de tous les profils sur une période donnée (incluse) — pour le détail
 * par personne d'un défi famille, qui n'est pas limité à un seul profil. */
export async function listEntriesInRange(startDate: string, endDate: string): Promise<StepEntry[]> {
  const supabase = createServerSupabaseClient();
  const { data, error } = await supabase
    .from("step_entries")
    .select("*")
    .gte("date", startDate)
    .lte("date", endDate)
    .order("date", { ascending: true });
  if (error) throw new Error(error.message);
  return data ?? [];
}

/** Toutes les entrées d'un profil, toutes années confondues (pour les records et
 * comparaisons qui ne doivent pas s'arrêter au 1er janvier). */
export async function listAllEntries(profileId: string): Promise<StepEntry[]> {
  const supabase = createServerSupabaseClient();
  const { data, error } = await supabase
    .from("step_entries")
    .select("*")
    .eq("profile_id", profileId)
    .order("date", { ascending: false });
  if (error) throw new Error(error.message);
  return data ?? [];
}

export async function addStepEntry(
  profileId: string,
  year: number,
  date: string,
  steps: number,
  note: string
) {
  if (!date) throw new Error("La date est requise.");
  if (!Number.isFinite(steps) || steps <= 0) {
    throw new Error("Le nombre de pas doit être un nombre positif.");
  }

  const supabase = createServerSupabaseClient();
  const { error } = await supabase.from("step_entries").insert({
    profile_id: profileId,
    year,
    date,
    steps: Math.round(steps),
    note: note.trim() || null,
  });
  if (error) throw new Error(error.message);

  revalidatePath("/");
}
