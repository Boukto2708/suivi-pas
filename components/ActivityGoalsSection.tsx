"use client";

import { useEffect, useState, useTransition } from "react";
import {
  completeNextSession,
  createActivityGoal,
  deleteActivityGoal,
  postponeSession,
  setActivityGoalCompleted,
} from "@/lib/actions/activityGoals";
import { activeDaysThisWeek } from "@/lib/calculations";
import { fireConfetti } from "@/components/Confetti";
import { WeeklyRegularity } from "@/components/WeeklyRegularity";
import {
  ACTIVITY_TYPE_LABELS,
  type ActivityGoal,
  type ActivityType,
  type Profile,
  type Reward,
  type StepEntry,
} from "@/lib/types";

type FilterValue = "tous" | ActivityType;

function formatDate(iso: string): string {
  return new Date(iso).toLocaleDateString("fr-FR", { day: "2-digit", month: "long", year: "numeric" });
}

const TYPE_BADGE_STYLE: Record<ActivityType, { bg: string; fg: string; emoji: string }> = {
  course: { bg: "var(--course)", fg: "var(--course-foreground)", emoji: "🏃" },
  marche: { bg: "var(--accent)", fg: "var(--accent-foreground)", emoji: "🚶" },
  velo: { bg: "var(--velo)", fg: "var(--velo-foreground)", emoji: "🚴" },
};

function TypeBadge({ type }: { type: ActivityType }) {
  const { bg, fg, emoji } = TYPE_BADGE_STYLE[type];
  return (
    <span
      className="inline-block rounded-full px-3 py-0.5 text-base font-medium"
      style={{ background: bg, color: fg }}
    >
      {emoji} {ACTIVITY_TYPE_LABELS[type]}
    </span>
  );
}

function TypeAvatar({ type }: { type: ActivityType }) {
  const { bg, fg, emoji } = TYPE_BADGE_STYLE[type];
  return (
    <span
      className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-xl"
      style={{ background: bg, color: fg }}
    >
      {emoji}
    </span>
  );
}

function parseDurationMinutes(duration: string): number | null {
  const match = duration.match(/(\d+)\s*min/i);
  return match ? parseInt(match[1], 10) : null;
}

function SessionTimer({ duration }: { duration: string }) {
  const minutes = parseDurationMinutes(duration);
  const [remaining, setRemaining] = useState((minutes ?? 0) * 60);
  const [running, setRunning] = useState(false);

  useEffect(() => {
    if (!running || remaining <= 0) return;
    const t = setTimeout(() => setRemaining((r) => r - 1), 1000);
    return () => clearTimeout(t);
  }, [running, remaining]);

  if (minutes === null) return null;

  const done = remaining === 0;
  const mm = String(Math.floor(remaining / 60)).padStart(2, "0");
  const ss = String(remaining % 60).padStart(2, "0");

  return (
    <div className="flex items-center justify-between gap-3 rounded-lg bg-background border border-border px-3 py-2">
      <span className={`text-2xl font-mono tabular-nums ${done ? "text-accent font-semibold" : ""}`}>
        {done ? "⏰ Terminé" : `${mm}:${ss}`}
      </span>
      <div className="flex gap-2 shrink-0">
        {!done && (
          <button
            onClick={() => setRunning((r) => !r)}
            className="rounded-lg border border-border px-3 py-1.5 text-base font-medium"
          >
            {running ? "⏸ Pause" : "▶ Démarrer"}
          </button>
        )}
        <button
          onClick={() => {
            setRunning(false);
            setRemaining(minutes * 60);
          }}
          className="rounded-lg border border-border px-3 py-1.5 text-base font-medium"
          aria-label="Réinitialiser le minuteur"
        >
          ↺
        </button>
      </div>
    </div>
  );
}

function PendingGoalItem({
  goal,
  hasReward,
  isPending,
  onComplete,
  onCompleteSession,
  onPostponeSession,
}: {
  goal: ActivityGoal;
  hasReward: boolean;
  isPending: boolean;
  onComplete: () => void;
  onCompleteSession: () => void;
  onPostponeSession: () => void;
}) {
  const [open, setOpen] = useState(false);
  const program = goal.program;
  const hasProgram = !!program && program.length > 0;
  const programPct = hasProgram ? (goal.program_progress / program.length) * 100 : 0;

  return (
    <li className="rounded-2xl border border-border bg-background shadow-sm overflow-hidden">
      <button
        onClick={() => setOpen((v) => !v)}
        className="w-full flex items-center gap-4 px-5 py-4 text-left"
      >
        <TypeAvatar type={goal.type} />
        <div className="flex-1 min-w-0">
          <p className="text-xl font-semibold">
            {goal.label}
            {hasReward && <span className="ml-2" title="Débloque une récompense">🎁</span>}
          </p>
          {hasProgram && (
            <div className="flex items-center gap-2 mt-1.5">
              <div
                className="h-1.5 flex-1 rounded-full overflow-hidden"
                style={{ background: "color-mix(in srgb, var(--accent) 18%, var(--background))" }}
              >
                <div
                  className="h-full rounded-full"
                  style={{ width: `${programPct}%`, background: "var(--accent)" }}
                />
              </div>
              <span className="text-base text-muted shrink-0">
                {goal.program_progress}/{program.length} séances
              </span>
            </div>
          )}
        </div>
        <span className="shrink-0 text-muted text-xl">{open ? "▲" : "▼"}</span>
      </button>

      {open && (
        <div className="px-5 pb-5 flex flex-col gap-3">
          {!hasProgram ? (
            <>
              <TypeBadge type={goal.type} />
              <button
                onClick={onComplete}
                disabled={isPending}
                className="w-full rounded-xl bg-accent px-5 py-3 text-xl font-semibold text-accent-foreground disabled:opacity-60"
              >
                ✓ Fait
              </button>
            </>
          ) : (
            <ul className="flex flex-col gap-2">
              {program.map((session, i) => {
                const state = i < goal.program_progress ? "done" : i === goal.program_progress ? "current" : "locked";
                return (
                  <li
                    key={i}
                    className="flex flex-col gap-2 rounded-xl px-4 py-3"
                    style={
                      state === "current"
                        ? { border: "2px solid var(--accent)", background: "var(--surface)" }
                        : { background: "var(--surface)" }
                    }
                  >
                    <div className="flex items-center gap-3">
                      <span
                        className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-base font-semibold"
                        style={
                          state === "done"
                            ? { background: "var(--accent)", color: "var(--accent-foreground)" }
                            : state === "current"
                              ? { border: "2px solid var(--accent)", color: "var(--accent)" }
                              : { background: "color-mix(in srgb, var(--muted) 18%, var(--background))", color: "var(--muted)" }
                        }
                      >
                        {state === "done" ? "✓" : i + 1}
                      </span>
                      <p className={`flex-1 text-lg ${state === "locked" ? "text-muted" : "font-semibold"}`}>
                        {session.title} <span className="text-muted font-normal">({session.duration})</span>
                      </p>
                    </div>
                    {state === "current" && (
                      <>
                        <p className="text-base text-muted pl-11">{session.detail}</p>
                        <SessionTimer duration={session.duration} />
                        <button
                          onClick={onCompleteSession}
                          disabled={isPending}
                          className="w-full rounded-lg bg-accent px-4 py-2.5 text-lg font-semibold text-accent-foreground disabled:opacity-60"
                        >
                          ✓ Séance faite
                        </button>
                        {i < program.length - 1 && (
                          <button
                            onClick={onPostponeSession}
                            disabled={isPending}
                            className="w-full rounded-lg border border-border px-4 py-2 text-base text-muted disabled:opacity-60"
                          >
                            Reporter cette séance
                          </button>
                        )}
                      </>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      )}
    </li>
  );
}

function AddGoalForm({ profileId, profiles }: { profileId: string; profiles: Profile[] }) {
  const [open, setOpen] = useState(false);
  const [label, setLabel] = useState("");
  const [type, setType] = useState<ActivityType>("course");
  const [targetProfileId, setTargetProfileId] = useState(profileId);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (label.trim() === "") {
      setError("Entre un libellé.");
      return;
    }
    setSaving(true);
    setError("");
    try {
      await createActivityGoal(targetProfileId, label, type);
      setLabel("");
      setOpen(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Erreur lors de l'ajout.");
    } finally {
      setSaving(false);
    }
  }

  if (!open) {
    return (
      <button
        onClick={() => setOpen(true)}
        className="text-lg text-muted underline underline-offset-4 self-center"
      >
        + Ajouter un objectif personnalisé
      </button>
    );
  }

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-3 rounded-xl border border-border bg-background p-4">
      {profiles.length > 1 && (
        <div className="flex flex-col gap-2">
          <p className="text-lg text-muted">Pour qui ?</p>
          <div className="flex gap-2 flex-wrap">
            {profiles.map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => setTargetProfileId(p.id)}
                className="rounded-xl px-4 py-2 text-lg font-medium border"
                style={
                  targetProfileId === p.id
                    ? { background: "var(--accent)", color: "var(--accent-foreground)", borderColor: "var(--accent)" }
                    : { borderColor: "var(--border)", color: "var(--muted)" }
                }
              >
                {p.name}
              </button>
            ))}
          </div>
        </div>
      )}

      <input
        type="text"
        placeholder="Ex: Courir 20 minutes"
        value={label}
        onChange={(e) => setLabel(e.target.value)}
        className="w-full rounded-xl border border-border bg-surface px-4 py-3 text-xl outline-none focus:border-accent"
        autoFocus
      />
      <div className="flex gap-2">
        {(["course", "marche", "velo"] as ActivityType[]).map((t) => (
          <button
            key={t}
            type="button"
            onClick={() => setType(t)}
            className="flex-1 rounded-xl px-4 py-3 text-xl font-medium border"
            style={
              type === t
                ? {
                    background: TYPE_BADGE_STYLE[t].bg,
                    color: TYPE_BADGE_STYLE[t].fg,
                    borderColor: TYPE_BADGE_STYLE[t].bg,
                  }
                : { borderColor: "var(--border)", color: "var(--muted)" }
            }
          >
            {ACTIVITY_TYPE_LABELS[t]}
          </button>
        ))}
      </div>
      {error && <p className="text-lg text-red-600">{error}</p>}
      <div className="flex gap-3">
        <button
          type="submit"
          disabled={saving}
          className="flex-1 rounded-xl bg-accent px-6 py-3 text-xl font-semibold text-accent-foreground disabled:opacity-60"
        >
          {saving ? "Ajout..." : "Ajouter"}
        </button>
        <button
          type="button"
          onClick={() => setOpen(false)}
          className="rounded-xl border border-border px-6 py-3 text-xl"
        >
          Annuler
        </button>
      </div>
    </form>
  );
}

const FILTERS: { value: FilterValue; label: string }[] = [
  { value: "tous", label: "Tous" },
  { value: "course", label: "🏃 Course" },
  { value: "marche", label: "🚶 Marche" },
  { value: "velo", label: "🚴 Vélo" },
];

export function ActivityGoalsSection({
  profileId,
  profiles,
  goals,
  rewards,
  streak,
  entries,
  weeklyTarget,
}: {
  profileId: string;
  profiles: Profile[];
  goals: ActivityGoal[];
  rewards: Reward[];
  streak: number;
  entries: StepEntry[];
  weeklyTarget: number | null;
}) {
  const [isPending, startTransition] = useTransition();
  const [filter, setFilter] = useState<FilterValue>("tous");
  const goalsWithReward = new Set(rewards.filter((r) => r.activity_goal_id).map((r) => r.activity_goal_id));

  const totalCount = goals.length;
  const totalCompleted = goals.filter((g) => g.completed_at !== null).length;
  const overallPct = totalCount > 0 ? (totalCompleted / totalCount) * 100 : 0;
  const activeDays = activeDaysThisWeek(entries);

  const filtered = filter === "tous" ? goals : goals.filter((g) => g.type === filter);
  const pending = filtered.filter((g) => g.completed_at === null);
  const completed = filtered.filter((g) => g.completed_at !== null);

  function toggle(id: string, completed: boolean) {
    if (completed) fireConfetti();
    startTransition(async () => {
      await setActivityGoalCompleted(id, completed);
    });
  }

  function completeSession(goal: ActivityGoal) {
    const isLastSession = !!goal.program && goal.program_progress + 1 >= goal.program.length;
    if (isLastSession) fireConfetti();
    startTransition(async () => {
      await completeNextSession(goal.id);
    });
  }

  function postpone(goalId: string) {
    startTransition(async () => {
      await postponeSession(goalId);
    });
  }

  function handleDelete(id: string) {
    if (!confirm("Supprimer cet objectif ?")) return;
    startTransition(async () => {
      await deleteActivityGoal(id);
    });
  }

  return (
    <div className="w-full rounded-3xl border border-border bg-surface shadow-sm p-6 flex flex-col gap-4">
      <div className="flex items-center justify-between">
        <h2 className="text-2xl font-semibold">🏃 Défis courir / marcher</h2>
        {streak > 0 && (
          <span
            className="text-lg font-semibold whitespace-nowrap rounded-full px-3 py-1"
            style={{ background: "var(--amber)", color: "var(--amber-foreground)" }}
          >
            🔥 {streak} {streak > 1 ? "jours" : "jour"}
          </span>
        )}
      </div>

      <div className="flex flex-col gap-2">
        <div className="h-3 w-full overflow-hidden rounded-full bg-background border border-border">
          <div className="h-full rounded-full bg-accent transition-all" style={{ width: `${overallPct}%` }} />
        </div>
        <p className="text-lg text-muted">
          {totalCompleted}/{totalCount} défis complétés
        </p>
      </div>

      <WeeklyRegularity profileId={profileId} target={weeklyTarget} activeDays={activeDays} />

      <div className="flex gap-2 flex-wrap">
        {FILTERS.map((f) => (
          <button
            key={f.value}
            onClick={() => setFilter(f.value)}
            className="rounded-full px-4 py-2 text-lg font-medium border"
            style={
              filter === f.value
                ? { background: "var(--foreground)", color: "var(--background)", borderColor: "var(--foreground)" }
                : { borderColor: "var(--border)", color: "var(--muted)" }
            }
          >
            {f.label}
          </button>
        ))}
      </div>

      {pending.length > 0 && (
        <ul className="flex flex-col gap-3">
          {pending.map((goal) => (
            <PendingGoalItem
              key={goal.id}
              goal={goal}
              hasReward={goalsWithReward.has(goal.id)}
              isPending={isPending}
              onComplete={() => toggle(goal.id, true)}
              onCompleteSession={() => completeSession(goal)}
              onPostponeSession={() => postpone(goal.id)}
            />
          ))}
        </ul>
      )}

      {completed.length > 0 && (
        <details>
          <summary className="cursor-pointer text-lg text-muted">
            {completed.length} objectif{completed.length > 1 ? "s" : ""} complété
            {completed.length > 1 ? "s" : ""}
          </summary>
          <ul className="flex flex-col gap-3 mt-3">
            {completed.map((goal) => (
              <li
                key={goal.id}
                className="flex items-center justify-between gap-4 rounded-xl border border-border px-5 py-4"
              >
                <div>
                  <p className="text-xl line-through text-muted">{goal.label}</p>
                  <p className="text-lg text-muted">
                    {ACTIVITY_TYPE_LABELS[goal.type]} — {formatDate(goal.completed_at!)}
                  </p>
                </div>
                <div className="flex gap-2 shrink-0">
                  <button
                    onClick={() => toggle(goal.id, false)}
                    disabled={isPending}
                    className="rounded-lg border border-border px-4 py-3 text-lg disabled:opacity-60"
                  >
                    Annuler
                  </button>
                  <button
                    onClick={() => handleDelete(goal.id)}
                    disabled={isPending}
                    className="rounded-lg border border-border px-4 py-3 text-lg text-red-600 disabled:opacity-60"
                  >
                    Suppr.
                  </button>
                </div>
              </li>
            ))}
          </ul>
        </details>
      )}

      <AddGoalForm profileId={profileId} profiles={profiles} />
    </div>
  );
}
