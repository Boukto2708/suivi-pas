import { NextRequest, NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { findMatchingGoalForWorkout } from "@/lib/calculations";
import type { ActivityType } from "@/lib/types";

const VALID_TYPES: ActivityType[] = ["course", "marche", "velo"];

function isAuthorized(request: NextRequest): boolean {
  const secret = process.env.STEPS_SYNC_SECRET;
  if (!secret) return true;
  const provided =
    request.headers.get("x-sync-secret") ?? new URL(request.url).searchParams.get("secret");
  return provided === secret;
}

export async function POST(request: NextRequest) {
  if (!isAuthorized(request)) {
    return NextResponse.json({ error: "Non autorisé." }, { status: 401 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "JSON invalide." }, { status: 400 });
  }

  const { profile: rawProfile, type: rawType, distanceKm: rawDistanceKm } = body as {
    profile?: unknown;
    type?: unknown;
    distanceKm?: unknown;
  };

  if (typeof rawProfile !== "string" || rawProfile.trim() === "") {
    return NextResponse.json(
      { error: "Le champ \"profile\" est requis (le prénom exact du profil)." },
      { status: 400 }
    );
  }
  const profileName = rawProfile.trim();

  if (typeof rawType !== "string" || !VALID_TYPES.includes(rawType as ActivityType)) {
    return NextResponse.json(
      { error: "Le champ \"type\" doit être \"course\", \"marche\" ou \"velo\".", received: rawType ?? null },
      { status: 400 }
    );
  }
  const type = rawType as ActivityType;

  const distanceKm = Number(rawDistanceKm);
  if (!Number.isFinite(distanceKm) || distanceKm <= 0) {
    return NextResponse.json(
      { error: "Le champ \"distanceKm\" doit être un nombre positif.", received: rawDistanceKm ?? null },
      { status: 400 }
    );
  }

  const supabase = createServerSupabaseClient();

  const { data: profile, error: profileError } = await supabase
    .from("profiles")
    .select("id")
    .eq("name", profileName)
    .maybeSingle();
  if (profileError) return NextResponse.json({ error: profileError.message }, { status: 500 });
  if (!profile) {
    return NextResponse.json({ error: `Profil "${profileName}" introuvable.` }, { status: 404 });
  }

  const { data: goals, error: goalsError } = await supabase
    .from("activity_goals")
    .select("*")
    .eq("profile_id", profile.id);
  if (goalsError) return NextResponse.json({ error: goalsError.message }, { status: 500 });

  const match = findMatchingGoalForWorkout(goals ?? [], type, distanceKm);
  if (!match) {
    return NextResponse.json({ ok: true, matched: false });
  }

  const { error: updateError } = await supabase
    .from("profiles")
    .update({ pending_suggestion_goal_id: match.id })
    .eq("id", profile.id);
  if (updateError) return NextResponse.json({ error: updateError.message }, { status: 500 });

  revalidatePath("/");
  return NextResponse.json({ ok: true, matched: true, goal: match.label });
}
