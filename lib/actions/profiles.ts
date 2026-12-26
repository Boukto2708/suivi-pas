"use server";

import { cookies } from "next/headers";
import { revalidatePath } from "next/cache";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { seedProfileFromPapa } from "@/lib/actions/seedProfile";
import type { Profile } from "@/lib/types";

const COOKIE_NAME = "profile_id";

export async function listProfiles(): Promise<Profile[]> {
  const supabase = createServerSupabaseClient();
  const { data, error } = await supabase
    .from("profiles")
    .select("*")
    .order("created_at", { ascending: true });
  if (error) throw new Error(error.message);
  return data ?? [];
}

export async function createProfile(name: string): Promise<string> {
  const cleanName = name.trim();
  if (cleanName === "") throw new Error("Le nom est requis.");

  const supabase = createServerSupabaseClient();
  const { data, error } = await supabase
    .from("profiles")
    .insert({ name: cleanName })
    .select("id")
    .single();
  if (error) throw new Error(error.message);

  await seedProfileFromPapa(data.id);

  return data.id;
}

export async function setWeeklySessionTarget(profileId: string, target: number | null) {
  if (target !== null && (!Number.isFinite(target) || target <= 0)) {
    throw new Error("L'objectif doit être un nombre positif.");
  }

  const supabase = createServerSupabaseClient();
  const { error } = await supabase
    .from("profiles")
    .update({ weekly_session_target: target === null ? null : Math.round(target) })
    .eq("id", profileId);
  if (error) throw new Error(error.message);

  revalidatePath("/");
}

export async function getActiveProfileId(): Promise<string | null> {
  const cookieStore = await cookies();
  return cookieStore.get(COOKIE_NAME)?.value ?? null;
}

export async function setActiveProfile(profileId: string) {
  const cookieStore = await cookies();
  cookieStore.set(COOKIE_NAME, profileId, { maxAge: 60 * 60 * 24 * 365, path: "/" });
  revalidatePath("/");
}

export async function clearActiveProfile() {
  const cookieStore = await cookies();
  cookieStore.delete(COOKIE_NAME);
  revalidatePath("/");
}
