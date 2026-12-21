import type { ActivityGoal, ActivityType, StepEntry, StepGoal } from "./types";

function utcMidnight(year: number, monthIndex: number, day: number): Date {
  return new Date(Date.UTC(year, monthIndex, day));
}

function toIsoDate(date: Date): string {
  return date.toISOString().slice(0, 10);
}

export function currentYear(): number {
  return new Date().getFullYear();
}

export function totalStepsWalked(entries: StepEntry[]): number {
  return entries.reduce((sum, e) => sum + e.steps, 0);
}

export function remainingSteps(goal: StepGoal, entries: StepEntry[]): number {
  return Math.max(0, goal.target_steps - totalStepsWalked(entries));
}

export function progressPercent(goal: StepGoal, entries: StepEntry[]): number {
  if (goal.target_steps <= 0) return 0;
  const pct = (totalStepsWalked(entries) / goal.target_steps) * 100;
  return Math.min(100, Math.max(0, pct));
}

export function completedGoalsCount(goals: ActivityGoal[]): number {
  return goals.filter((g) => g.completed_at !== null).length;
}

export interface MonthlyRecap {
  stepsWalked: number;
  goalsCompleted: number;
}

/** Bilan du mois en cours : pas marchés et défis complétés depuis le 1er du mois. */
export function computeMonthlyRecap(
  entries: StepEntry[],
  goals: ActivityGoal[],
  now: Date = new Date()
): MonthlyRecap {
  const year = now.getFullYear();
  const month = now.getMonth();

  const stepsWalked = entries
    .filter((e) => {
      const d = new Date(e.date);
      return d.getUTCFullYear() === year && d.getUTCMonth() === month;
    })
    .reduce((sum, e) => sum + e.steps, 0);

  const goalsCompleted = goals.filter((g) => {
    if (!g.completed_at) return false;
    const d = new Date(g.completed_at);
    return d.getFullYear() === year && d.getMonth() === month;
  }).length;

  return { stepsWalked, goalsCompleted };
}

function extractKmFromLabel(label: string): number | null {
  const match = label.match(/(\d+(?:[.,]\d+)?)\s*km/i);
  if (!match) return null;
  return parseFloat(match[1].replace(",", "."));
}

/** Associe une sortie Santé (type + distance) à l'objectif en attente le plus proche,
 * dans une tolérance de 15 % (minimum 500 m) — pour suggérer de le cocher automatiquement
 * plutôt que de le faire sans confirmation. */
export function findMatchingGoalForWorkout(
  goals: ActivityGoal[],
  type: ActivityType,
  distanceKm: number
): ActivityGoal | null {
  let best: { goal: ActivityGoal; diff: number } | null = null;

  for (const goal of goals) {
    if (goal.type !== type || goal.completed_at !== null) continue;
    const km = extractKmFromLabel(goal.label);
    if (km === null) continue;

    const diff = Math.abs(km - distanceKm);
    const tolerance = Math.max(0.5, km * 0.15);
    if (diff <= tolerance && (!best || diff < best.diff)) {
      best = { goal, diff };
    }
  }

  return best?.goal ?? null;
}

const AVATAR_POOL = ["🏃", "🚶", "🚴", "⭐", "🔥", "💪", "🏆", "🎯", "🌟", "⚡"];

/** Emoji stable par nom (même profil = même avatar à chaque fois), sans colonne dédiée. */
export function profileAvatar(name: string): string {
  const sum = [...name].reduce((acc, ch) => acc + ch.charCodeAt(0), 0);
  return AVATAR_POOL[sum % AVATAR_POOL.length];
}

/** Jours consécutifs (jusqu'à aujourd'hui inclus) avec au moins un objectif coché.
 * Aujourd'hui ne casse pas la série tant qu'il n'est pas terminé : si rien n'est
 * encore coché aujourd'hui mais que hier l'était, la série reste affichée. */
export function computeStreak(goals: ActivityGoal[], now: Date = new Date()): number {
  const completedDates = new Set(
    goals.filter((g) => g.completed_at !== null).map((g) => toIsoDate(new Date(g.completed_at!)))
  );
  if (completedDates.size === 0) return 0;

  let cursor = utcMidnight(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate());
  if (!completedDates.has(toIsoDate(cursor))) {
    cursor = utcMidnight(cursor.getUTCFullYear(), cursor.getUTCMonth(), cursor.getUTCDate() - 1);
    if (!completedDates.has(toIsoDate(cursor))) return 0;
  }

  let streak = 0;
  while (completedDates.has(toIsoDate(cursor))) {
    streak++;
    cursor = utcMidnight(cursor.getUTCFullYear(), cursor.getUTCMonth(), cursor.getUTCDate() - 1);
  }
  return streak;
}
