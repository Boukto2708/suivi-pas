import type { ActivityGoal, StepEntry, StepGoal } from "./types";

function utcMidnight(year: number, monthIndex: number, day: number): Date {
  return new Date(Date.UTC(year, monthIndex, day));
}

function toIsoDate(date: Date): string {
  return date.toISOString().slice(0, 10);
}

const EARLY_GOAL_YEAR_START = "2026-12-27";
const EARLY_GOAL_YEAR_END = "2026-12-31";
const EARLY_GOAL_YEAR = 2027;

/** L'objectif 2027 démarre en avance (27 décembre 2026, au lieu du 1er janvier) :
 * ce raccourci rattache ces derniers jours de 2026 à 2027 plutôt qu'à 2026. */
export function goalYearForDate(dateIso: string): number {
  if (dateIso >= EARLY_GOAL_YEAR_START && dateIso <= EARLY_GOAL_YEAR_END) {
    return EARLY_GOAL_YEAR;
  }
  return Number(dateIso.slice(0, 4));
}

export function currentYear(): number {
  const now = new Date();
  const todayIso = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(
    now.getDate()
  ).padStart(2, "0")}`;
  return goalYearForDate(todayIso);
}

export function totalStepsWalked(entries: StepEntry[]): number {
  return entries.reduce((sum, e) => sum + e.steps, 0);
}

export function remainingSteps(goal: StepGoal, entries: StepEntry[]): number {
  return Math.max(0, goal.target_steps - totalStepsWalked(entries));
}

export interface DailyPace {
  todaySteps: number;
  dailyTarget: number;
}

/** Pas marchés aujourd'hui vs. l'objectif du jour (pas restants répartis sur les
 * jours restants de l'année), pour rester sur la trajectoire de l'objectif annuel. */
export function computeDailyPace(goal: StepGoal, entries: StepEntry[], now: Date = new Date()): DailyPace {
  const todayIso = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(
    now.getDate()
  ).padStart(2, "0")}`;
  const todaySteps = entries.filter((e) => e.date === todayIso).reduce((sum, e) => sum + e.steps, 0);

  const remaining = remainingSteps(goal, entries);
  const endOfYear = new Date(goal.year, 11, 31);
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const remainingDays = Math.max(1, Math.round((endOfYear.getTime() - today.getTime()) / 86400000) + 1);
  const dailyTarget = remaining > 0 ? Math.ceil(remaining / remainingDays) : 0;

  return { todaySteps, dailyTarget };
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

export const MONTH_NAMES = [
  "janvier", "février", "mars", "avril", "mai", "juin",
  "juillet", "août", "septembre", "octobre", "novembre", "décembre",
];

export interface PeriodTotal {
  key: string;
  label: string;
  steps: number;
}

/** Total de pas par mois de l'année (12 entrées, 0 si aucune donnée). */
export function groupStepsByMonth(entries: StepEntry[], year: number): PeriodTotal[] {
  const totals = new Array(12).fill(0);
  for (const e of entries) {
    const d = new Date(e.date);
    if (d.getUTCFullYear() === year) totals[d.getUTCMonth()] += e.steps;
  }
  return totals.map((steps, i) => ({
    key: `${year}-${String(i + 1).padStart(2, "0")}`,
    label: MONTH_NAMES[i],
    steps,
  }));
}

function startOfWeekUTC(date: Date): Date {
  const day = date.getUTCDay();
  const diff = day === 0 ? -6 : 1 - day;
  return utcMidnight(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate() + diff);
}

export function formatDayLabel(dateIso: string): string {
  return new Date(dateIso).toLocaleDateString("fr-FR", { weekday: "long", day: "numeric", month: "long" });
}

export interface DayTotal {
  date: string;
  day: number;
  steps: number;
}

/** Pas par jour pour un mois donné (tous les jours du mois, 0 si aucune donnée ce jour-là). */
export function groupStepsByDayForMonth(entries: StepEntry[], year: number, month: number): DayTotal[] {
  const daysInMonth = new Date(Date.UTC(year, month + 1, 0)).getUTCDate();
  const totals = new Map<string, number>();
  for (const e of entries) {
    const d = new Date(e.date);
    if (d.getUTCFullYear() === year && d.getUTCMonth() === month) {
      totals.set(e.date, (totals.get(e.date) ?? 0) + e.steps);
    }
  }
  return Array.from({ length: daysInMonth }, (_, i) => {
    const day = i + 1;
    const date = `${year}-${String(month + 1).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
    return { date, day, steps: totals.get(date) ?? 0 };
  });
}

/** Indice (0=lundi..6=dimanche) du 1er jour du mois, pour aligner la grille du calendrier. */
export function firstWeekdayOfMonth(year: number, month: number): number {
  const day = new Date(Date.UTC(year, month, 1)).getUTCDay();
  return day === 0 ? 6 : day - 1;
}

/** Entrées d'un jour précis. */
export function entriesForDay(entries: StepEntry[], dateIso: string): StepEntry[] {
  return entries.filter((e) => e.date === dateIso);
}

export interface DayRecord {
  date: string;
  steps: number;
}

/** Jour avec le plus de pas, toutes dates confondues (null si aucune entrée). */
export function bestDay(entries: StepEntry[]): DayRecord | null {
  if (entries.length === 0) return null;
  return entries.reduce<DayRecord>(
    (best, e) => (e.steps > best.steps ? { date: e.date, steps: e.steps } : best),
    { date: entries[0].date, steps: entries[0].steps }
  );
}

export interface MonthRecord {
  year: number;
  month: number;
  steps: number;
}

/** Mois (toutes années confondues) avec le plus de pas cumulés (null si aucune entrée). */
export function bestMonth(entries: StepEntry[]): MonthRecord | null {
  const totals = new Map<string, MonthRecord>();
  for (const e of entries) {
    const d = new Date(e.date);
    const year = d.getUTCFullYear();
    const month = d.getUTCMonth();
    const key = `${year}-${month}`;
    const existing = totals.get(key);
    if (existing) existing.steps += e.steps;
    else totals.set(key, { year, month, steps: e.steps });
  }
  let best: MonthRecord | null = null;
  for (const m of totals.values()) {
    if (!best || m.steps > best.steps) best = m;
  }
  return best;
}

/** Plus longue série historique (pas seulement la série en cours) de jours consécutifs
 * avec au moins un objectif coché. */
export function longestStreakEver(goals: ActivityGoal[]): number {
  const dates = [
    ...new Set(goals.filter((g) => g.completed_at !== null).map((g) => toIsoDate(new Date(g.completed_at!)))),
  ].sort();
  if (dates.length === 0) return 0;

  let longest = 1;
  let current = 1;
  for (let i = 1; i < dates.length; i++) {
    const prev = new Date(dates[i - 1]).getTime();
    const curr = new Date(dates[i]).getTime();
    if (curr - prev === 86400000) {
      current++;
      longest = Math.max(longest, current);
    } else {
      current = 1;
    }
  }
  return longest;
}

export interface MonthComparison {
  current: number;
  previous: number;
  deltaPct: number | null;
}

/** Compare les pas du mois en cours à ceux du mois précédent (gère le changement d'année). */
export function monthOverMonthDelta(entries: StepEntry[], now: Date = new Date()): MonthComparison {
  const year = now.getFullYear();
  const month = now.getMonth();
  const prevMonth = month === 0 ? 11 : month - 1;
  const prevYear = month === 0 ? year - 1 : year;

  let current = 0;
  let previous = 0;
  for (const e of entries) {
    const d = new Date(e.date);
    const y = d.getUTCFullYear();
    const m = d.getUTCMonth();
    if (y === year && m === month) current += e.steps;
    else if (y === prevYear && m === prevMonth) previous += e.steps;
  }

  const deltaPct = previous > 0 ? ((current - previous) / previous) * 100 : null;
  return { current, previous, deltaPct };
}

/** Nombre de jours distincts avec au moins un pas loggé, sur la semaine (lundi-dimanche) en cours. */
export function activeDaysThisWeek(entries: StepEntry[], now: Date = new Date()): number {
  const today = utcMidnight(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate());
  const weekStart = startOfWeekUTC(today).getTime();
  const weekEnd = weekStart + 7 * 86400000;
  const days = new Set<string>();
  for (const e of entries) {
    const t = new Date(e.date).getTime();
    if (t >= weekStart && t < weekEnd) days.add(e.date);
  }
  return days.size;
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
