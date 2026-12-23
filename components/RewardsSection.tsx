"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { createReward, deleteReward } from "@/lib/actions/rewards";
import { listActivityGoals } from "@/lib/actions/activityGoals";
import { fireConfetti } from "@/components/Confetti";
import type { ActivityGoal, Profile, Reward } from "@/lib/types";

function rewardProgress(
  reward: Reward,
  goals: ActivityGoal[],
  completedCount: number
): { unlocked: boolean; pct: number; statusText: string } {
  if (reward.activity_goal_id) {
    const goal = goals.find((g) => g.id === reward.activity_goal_id);
    const unlocked = !!goal?.completed_at;
    if (unlocked) return { unlocked: true, pct: 100, statusText: "Débloquée !" };
    if (goal?.program && goal.program.length > 0) {
      const pct = Math.min(100, (goal.program_progress / goal.program.length) * 100);
      return { unlocked: false, pct, statusText: `Liée à : ${goal.label}` };
    }
    return { unlocked: false, pct: 0, statusText: goal ? `Liée à : ${goal.label}` : "Objectif introuvable" };
  }

  const threshold = reward.threshold ?? 0;
  const unlocked = completedCount >= threshold;
  const pct = threshold > 0 ? Math.min(100, (completedCount / threshold) * 100) : 0;
  return {
    unlocked,
    pct,
    statusText: unlocked ? "Débloquée !" : `${completedCount} / ${threshold} objectifs complétés`,
  };
}

function RewardItem({
  reward,
  goals,
  completedCount,
  isPending,
  onDelete,
}: {
  reward: Reward;
  goals: ActivityGoal[];
  completedCount: number;
  isPending: boolean;
  onDelete: () => void;
}) {
  const [open, setOpen] = useState(false);
  const { unlocked, pct, statusText } = rewardProgress(reward, goals, completedCount);

  return (
    <li
      className="rounded-2xl border shadow-sm overflow-hidden"
      style={
        unlocked
          ? { borderColor: "var(--amber)", background: "color-mix(in srgb, var(--amber) 14%, var(--surface))" }
          : { borderColor: "var(--border)", background: "var(--background)" }
      }
    >
      <button
        onClick={() => setOpen((v) => !v)}
        className="w-full flex items-center gap-4 px-5 py-4 text-left"
      >
        <span
          className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-xl"
          style={
            unlocked
              ? { background: "var(--amber)", color: "var(--amber-foreground)" }
              : { background: "color-mix(in srgb, var(--muted) 18%, var(--background))", color: "var(--muted)" }
          }
        >
          {unlocked ? "🏆" : "🎁"}
        </span>
        <p className="flex-1 text-xl font-semibold">
          {reward.label}
          {reward.secret && unlocked && <span className="ml-2" title="Était une surprise">🤫</span>}
        </p>
        <span className="shrink-0 text-muted text-xl">{open ? "▲" : "▼"}</span>
      </button>

      {open && (
        <div className="px-5 pb-4 flex flex-col gap-2">
          <div className="h-3 w-full overflow-hidden rounded-full bg-border">
            <div
              className="h-full rounded-full transition-all"
              style={{ width: `${pct}%`, background: unlocked ? "var(--amber)" : "var(--accent)" }}
            />
          </div>
          <div className="flex items-center justify-between gap-4">
            <p className="text-lg text-muted">{statusText}</p>
            <button
              onClick={onDelete}
              disabled={isPending}
              className="shrink-0 text-lg text-red-600 disabled:opacity-60"
            >
              Suppr.
            </button>
          </div>
        </div>
      )}
    </li>
  );
}

function AddRewardForm({
  profileId,
  profiles,
  goals,
}: {
  profileId: string;
  profiles: Profile[];
  goals: ActivityGoal[];
}) {
  const [open, setOpen] = useState(false);
  const [label, setLabel] = useState("");
  const [mode, setMode] = useState<"threshold" | "goal">("threshold");
  const [threshold, setThreshold] = useState("");
  const [targetProfileId, setTargetProfileId] = useState(profileId);
  const [targetGoals, setTargetGoals] = useState<ActivityGoal[]>(goals);
  const [activityGoalId, setActivityGoalId] = useState("");
  const [secret, setSecret] = useState(false);
  const [loadingGoals, setLoadingGoals] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!open) return;
    if (targetProfileId === profileId) {
      setTargetGoals(goals);
      return;
    }
    setLoadingGoals(true);
    listActivityGoals(targetProfileId)
      .then((g) => setTargetGoals(g))
      .finally(() => setLoadingGoals(false));
  }, [open, targetProfileId, profileId, goals]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (label.trim() === "") {
      setError("Entre un libellé.");
      return;
    }
    if (mode === "threshold") {
      const t = Number(threshold);
      if (!Number.isFinite(t) || t <= 0) {
        setError("Entre un nombre d'objectifs valide.");
        return;
      }
    } else if (!activityGoalId) {
      setError("Choisis un objectif.");
      return;
    }

    setSaving(true);
    setError("");
    try {
      await createReward(
        targetProfileId,
        label,
        mode === "threshold" ? { threshold: Number(threshold) } : { activityGoalId },
        secret
      );
      setLabel("");
      setThreshold("");
      setActivityGoalId("");
      setSecret(false);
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
        + Ajouter une récompense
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
                onClick={() => {
                  setTargetProfileId(p.id);
                  setActivityGoalId("");
                }}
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
        placeholder="Ex: Un bon resto"
        value={label}
        onChange={(e) => setLabel(e.target.value)}
        className="w-full rounded-xl border border-border bg-surface px-4 py-3 text-xl outline-none focus:border-accent"
        autoFocus
      />

      <div className="flex gap-2">
        {(["threshold", "goal"] as const).map((m) => (
          <button
            key={m}
            type="button"
            onClick={() => setMode(m)}
            className="flex-1 rounded-xl px-4 py-3 text-lg font-medium border"
            style={
              mode === m
                ? { background: "var(--accent)", color: "var(--accent-foreground)", borderColor: "var(--accent)" }
                : { borderColor: "var(--border)", color: "var(--muted)" }
            }
          >
            {m === "threshold" ? "Nombre d'objectifs" : "Objectif précis"}
          </button>
        ))}
      </div>

      {mode === "threshold" ? (
        <input
          type="number"
          inputMode="numeric"
          min={1}
          placeholder="Nombre d'objectifs complétés pour l'obtenir"
          value={threshold}
          onChange={(e) => setThreshold(e.target.value)}
          className="w-full rounded-xl border border-border bg-surface px-4 py-3 text-xl outline-none focus:border-accent"
        />
      ) : (
        <select
          value={activityGoalId}
          onChange={(e) => setActivityGoalId(e.target.value)}
          disabled={loadingGoals}
          className="w-full rounded-xl border border-border bg-surface px-4 py-3 text-xl outline-none focus:border-accent disabled:opacity-60"
        >
          <option value="">{loadingGoals ? "Chargement..." : "Choisis un objectif"}</option>
          {targetGoals.map((g) => (
            <option key={g.id} value={g.id}>
              {g.label}
            </option>
          ))}
        </select>
      )}

      <button
        type="button"
        onClick={() => setSecret((v) => !v)}
        className="flex items-center gap-3 rounded-xl border border-border px-4 py-3 text-left"
      >
        <span
          className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md text-base"
          style={
            secret
              ? { background: "var(--accent)", color: "var(--accent-foreground)" }
              : { border: "2px solid var(--border)" }
          }
        >
          {secret ? "✓" : ""}
        </span>
        <span className="text-lg">🤫 Secrète — cachée jusqu&apos;au déblocage</span>
      </button>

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

export function RewardsSection({
  profileId,
  profiles,
  goals,
  rewards,
  completedCount,
}: {
  profileId: string;
  profiles: Profile[];
  goals: ActivityGoal[];
  rewards: Reward[];
  completedCount: number;
}) {
  const [isPending, startTransition] = useTransition();
  const prevUnlockedIds = useRef<Set<string> | null>(null);

  useEffect(() => {
    const nowUnlocked = new Set(
      rewards.filter((r) => rewardProgress(r, goals, completedCount).unlocked).map((r) => r.id)
    );
    if (prevUnlockedIds.current !== null) {
      const newlyUnlocked = [...nowUnlocked].some((id) => !prevUnlockedIds.current!.has(id));
      if (newlyUnlocked) fireConfetti();
    }
    prevUnlockedIds.current = nowUnlocked;
  }, [rewards, goals, completedCount]);

  function handleDelete(id: string) {
    if (!confirm("Supprimer cette récompense ?")) return;
    startTransition(async () => {
      await deleteReward(id);
    });
  }

  const visibleRewards = rewards.filter(
    (r) => !r.secret || rewardProgress(r, goals, completedCount).unlocked
  );

  return (
    <div className="w-full rounded-3xl border border-border bg-surface shadow-sm p-6 flex flex-col gap-4">
      <h2 className="text-2xl font-semibold">🎁 Récompenses</h2>

      {visibleRewards.length === 0 ? (
        <p className="text-lg text-muted text-center py-2">Aucune récompense définie pour l&apos;instant.</p>
      ) : (
        <ul className="flex flex-col gap-3">
          {visibleRewards.map((reward) => (
            <RewardItem
              key={reward.id}
              reward={reward}
              goals={goals}
              completedCount={completedCount}
              isPending={isPending}
              onDelete={() => handleDelete(reward.id)}
            />
          ))}
        </ul>
      )}

      <AddRewardForm profileId={profileId} profiles={profiles} goals={goals} />
    </div>
  );
}
