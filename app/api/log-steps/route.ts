import { NextRequest, NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { goalYearForDate } from "@/lib/calculations";

const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;
const EMBEDDED_DATE_PATTERN = /(\d{4}-\d{2}-\d{2})/;

function isAuthorized(request: NextRequest): boolean {
  const secret = process.env.STEPS_SYNC_SECRET;
  if (!secret) return true;
  const provided =
    request.headers.get("x-sync-secret") ?? new URL(request.url).searchParams.get("secret");
  return provided === secret;
}

/** Les raccourcis iOS envoient parfois une date mal formatée (locale, heure
 * incluse...) malgré l'action "Formater" — on essaie de récupérer un YYYY-MM-DD
 * exploitable avant d'abandonner, plutôt que de rejeter une entrée par ailleurs valide. */
function normalizeDate(raw: unknown): string | null {
  if (typeof raw !== "string") return null;
  if (DATE_PATTERN.test(raw)) return raw;

  const embedded = raw.match(EMBEDDED_DATE_PATTERN);
  if (embedded) return embedded[1];

  const parsed = new Date(raw);
  if (!Number.isNaN(parsed.getTime())) {
    return parsed.toISOString().slice(0, 10);
  }
  return null;
}

const DEFAULT_DAYS_SINCE_SYNC = 13; // aucune entrée encore : on part sur 2 semaines de rattrapage
const MAX_DAYS_SINCE_SYNC = 60; // garde-fou contre une boucle démesurée côté raccourci

/** Combien de jours se sont écoulés depuis la dernière entrée connue pour ce
 * profil — pour que le raccourci sache sur combien de jours boucler au lieu
 * d'un nombre fixe de jours à chaque fois. */
export async function GET(request: NextRequest) {
  if (!isAuthorized(request)) {
    return NextResponse.json({ error: "Non autorisé." }, { status: 401 });
  }

  const profileName = new URL(request.url).searchParams.get("profile")?.trim();
  if (!profileName) {
    return NextResponse.json(
      { error: "Le paramètre \"profile\" est requis (le prénom exact du profil)." },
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

  const { data: lastEntry, error: lastEntryError } = await supabase
    .from("step_entries")
    .select("date")
    .eq("profile_id", profile.id)
    .order("date", { ascending: false })
    .limit(1)
    .maybeSingle();
  if (lastEntryError) return NextResponse.json({ error: lastEntryError.message }, { status: 500 });

  if (!lastEntry) {
    return NextResponse.json({ daysSinceSync: DEFAULT_DAYS_SINCE_SYNC, lastDate: null });
  }

  const todayUtc = Date.UTC(
    new Date().getUTCFullYear(),
    new Date().getUTCMonth(),
    new Date().getUTCDate()
  );
  const lastDateUtc = Date.UTC(
    Number(lastEntry.date.slice(0, 4)),
    Number(lastEntry.date.slice(5, 7)) - 1,
    Number(lastEntry.date.slice(8, 10))
  );
  const daysSinceSync = Math.max(
    0,
    Math.min(MAX_DAYS_SINCE_SYNC, Math.round((todayUtc - lastDateUtc) / 86400000))
  );

  return NextResponse.json({ daysSinceSync, lastDate: lastEntry.date });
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

  const {
    date: rawDate,
    steps: rawSteps,
    profile: rawProfile,
  } = body as { date?: unknown; steps?: unknown; profile?: unknown };

  const date = normalizeDate(rawDate);
  if (!date) {
    return NextResponse.json(
      { error: "Date invalide (attendu YYYY-MM-DD).", received: rawDate ?? null },
      { status: 400 }
    );
  }
  const stepsValue = Number(rawSteps);
  if (!Number.isFinite(stepsValue) || stepsValue <= 0) {
    return NextResponse.json(
      { error: "Nombre de pas invalide.", received: rawSteps ?? null },
      { status: 400 }
    );
  }

  if (typeof rawProfile !== "string" || rawProfile.trim() === "") {
    return NextResponse.json(
      {
        error: "Le champ \"profile\" est requis (le prénom exact du profil).",
        received: rawProfile ?? null,
        bodyKeys: Object.keys(body as Record<string, unknown>),
      },
      { status: 400 }
    );
  }
  const profileName = rawProfile.trim();

  const year = goalYearForDate(date);
  const roundedSteps = Math.round(stepsValue);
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

  const { data: existing, error: findError } = await supabase
    .from("step_entries")
    .select("id")
    .eq("profile_id", profile.id)
    .eq("year", year)
    .eq("date", date)
    .eq("source", "healthkit")
    .maybeSingle();
  if (findError) return NextResponse.json({ error: findError.message }, { status: 500 });

  if (existing) {
    const { error } = await supabase
      .from("step_entries")
      .update({ steps: roundedSteps })
      .eq("id", existing.id);
    if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  } else {
    const { error } = await supabase.from("step_entries").insert({
      profile_id: profile.id,
      year,
      date,
      steps: roundedSteps,
      note: "Santé iPhone",
      source: "healthkit",
    });
    if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  }

  revalidatePath("/");
  return NextResponse.json({ ok: true, profile: profileName, year, date, steps: roundedSteps });
}
