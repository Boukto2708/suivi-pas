"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { createFamilyChallenge, deleteFamilyChallenge, updateFamilyChallenge } from "@/lib/actions/familyChallenges";
import { fireConfetti } from "@/components/Confetti";
import { ChallengeDetail } from "@/components/ChallengeDetail";
import type { FamilyChallenge, FamilyChallengeMilestone, Profile, StepEntry } from "@/lib/types";

function formatSteps(n: number): string {
  return n.toLocaleString("fr-FR");
}

function toIso(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

function currentWeekRange(): [string, string] {
  const now = new Date();
  const day = now.getDay();
  const diffToMonday = day === 0 ? -6 : 1 - day;
  const monday = new Date(now);
  monday.setDate(now.getDate() + diffToMonday);
  const sunday = new Date(monday);
  sunday.setDate(monday.getDate() + 6);
  return [toIso(monday), toIso(sunday)];
}

function currentMonthRange(): [string, string] {
  const now = new Date();
  const first = new Date(now.getFullYear(), now.getMonth(), 1);
  const last = new Date(now.getFullYear(), now.getMonth() + 1, 0);
  return [toIso(first), toIso(last)];
}

function formatRange(startIso: string, endIso: string): string {
  const fmt = (iso: string) => new Date(iso).toLocaleDateString("fr-FR", { day: "numeric", month: "short" });
  return `Du ${fmt(startIso)} au ${fmt(endIso)}`;
}

type MilestoneDraft = { steps: string; reward: string };

function ChallengeForm({
  initialLabel = "",
  initialTarget = "",
  initialStartDate,
  initialEndDate,
  initialMilestones = [],
  submitLabel,
  onSubmit,
  onCancel,
}: {
  initialLabel?: string;
  initialTarget?: string;
  initialStartDate?: string;
  initialEndDate?: string;
  initialMilestones?: FamilyChallengeMilestone[];
  submitLabel: string;
  onSubmit: (
    label: string,
    target: number,
    startDate: string,
    endDate: string,
    milestones: FamilyChallengeMilestone[]
  ) => Promise<void>;
  onCancel: () => void;
}) {
  const defaultWeek = currentWeekRange();
  const [label, setLabel] = useState(initialLabel);
  const [target, setTarget] = useState(initialTarget);
  const [startDate, setStartDate] = useState(initialStartDate ?? defaultWeek[0]);
  const [endDate, setEndDate] = useState(initialEndDate ?? defaultWeek[1]);
  const [milestones, setMilestones] = useState<MilestoneDraft[]>(
    initialMilestones.map((m) => ({ steps: String(m.steps), reward: m.reward }))
  );
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  function applyPreset(preset: "week" | "month") {
    const [s, e] = preset === "week" ? currentWeekRange() : currentMonthRange();
    setStartDate(s);
    setEndDate(e);
  }

  function addMilestone() {
    setMilestones((prev) => [...prev, { steps: "", reward: "" }]);
  }
  function updateMilestone(i: number, field: keyof MilestoneDraft, value: string) {
    setMilestones((prev) => prev.map((m, idx) => (idx === i ? { ...m, [field]: value } : m)));
  }
  function removeMilestone(i: number) {
    setMilestones((prev) => prev.filter((_, idx) => idx !== i));
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const t = Number(target);
    if (label.trim() === "") {
      setError("Entre un libellé.");
      return;
    }
    if (!Number.isFinite(t) || t <= 0) {
      setError("Entre un nombre de pas valide.");
      return;
    }
    if (!startDate || !endDate) {
      setError("Choisis une période.");
      return;
    }
    if (endDate < startDate) {
      setError("La date de fin doit être après la date de début.");
      return;
    }

    const parsedMilestones: FamilyChallengeMilestone[] = [];
    for (const m of milestones) {
      if (m.steps.trim() === "" && m.reward.trim() === "") continue;
      const steps = Number(m.steps);
      if (!Number.isFinite(steps) || steps <= 0 || steps >= t) {
        setError("Chaque étape doit être un nombre de pas positif, inférieur à l'objectif final.");
        return;
      }
      if (m.reward.trim() === "") {
        setError("Chaque étape doit avoir une récompense.");
        return;
      }
      parsedMilestones.push({ steps, reward: m.reward.trim() });
    }

    setSaving(true);
    setError("");
    try {
      await onSubmit(label, t, startDate, endDate, parsedMilestones);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Erreur lors de l'enregistrement.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-3 rounded-xl border border-border bg-background p-4">
      <input
        type="text"
        placeholder="Ex: 50 000 pas cumulés cette semaine"
        value={label}
        onChange={(e) => setLabel(e.target.value)}
        className="w-full rounded-xl border border-border bg-surface px-4 py-3 text-xl outline-none focus:border-accent"
        autoFocus
      />
      <input
        type="number"
        inputMode="numeric"
        min={1}
        placeholder="Objectif en nombre de pas"
        value={target}
        onChange={(e) => setTarget(e.target.value)}
        className="w-full rounded-xl border border-border bg-surface px-4 py-3 text-xl outline-none focus:border-accent"
      />

      <div className="flex flex-col gap-2">
        <p className="text-lg text-muted">Période</p>
        <div className="flex gap-2 flex-wrap">
          <button
            type="button"
            onClick={() => applyPreset("week")}
            className="rounded-xl px-4 py-2 text-lg font-medium border"
            style={{ borderColor: "var(--border)", color: "var(--muted)" }}
          >
            Cette semaine
          </button>
          <button
            type="button"
            onClick={() => applyPreset("month")}
            className="rounded-xl px-4 py-2 text-lg font-medium border"
            style={{ borderColor: "var(--border)", color: "var(--muted)" }}
          >
            Ce mois-ci
          </button>
        </div>
        <div className="flex gap-2">
          <input
            type="date"
            value={startDate}
            onChange={(e) => setStartDate(e.target.value)}
            className="flex-1 rounded-xl border border-border bg-surface px-3 py-3 text-lg outline-none focus:border-accent"
          />
          <input
            type="date"
            value={endDate}
            onChange={(e) => setEndDate(e.target.value)}
            className="flex-1 rounded-xl border border-border bg-surface px-3 py-3 text-lg outline-none focus:border-accent"
          />
        </div>
      </div>

      <div className="flex flex-col gap-2">
        <p className="text-lg text-muted">Étapes intermédiaires (facultatif)</p>
        {milestones.map((m, i) => (
          <div key={i} className="flex gap-2 items-center">
            <input
              type="number"
              inputMode="numeric"
              placeholder="Pas"
              value={m.steps}
              onChange={(e) => updateMilestone(i, "steps", e.target.value)}
              className="w-28 rounded-xl border border-border bg-surface px-3 py-2 text-lg outline-none focus:border-accent"
            />
            <input
              type="text"
              placeholder="Récompense"
              value={m.reward}
              onChange={(e) => updateMilestone(i, "reward", e.target.value)}
              className="flex-1 rounded-xl border border-border bg-surface px-3 py-2 text-lg outline-none focus:border-accent"
            />
            <button
              type="button"
              onClick={() => removeMilestone(i)}
              className="text-muted text-xl px-2 shrink-0"
              aria-label="Supprimer cette étape"
            >
              ✕
            </button>
          </div>
        ))}
        <button type="button" onClick={addMilestone} className="text-lg text-muted underline underline-offset-4 self-start">
          + Ajouter une étape
        </button>
      </div>

      {error && <p className="text-lg text-red-600">{error}</p>}
      <div className="flex gap-3">
        <button
          type="submit"
          disabled={saving}
          className="flex-1 rounded-xl bg-accent px-6 py-3 text-xl font-semibold text-accent-foreground disabled:opacity-60"
        >
          {saving ? "Enregistrement..." : submitLabel}
        </button>
        <button type="button" onClick={onCancel} className="rounded-xl border border-border px-6 py-3 text-xl">
          Annuler
        </button>
      </div>
    </form>
  );
}

function CreateForm() {
  const [open, setOpen] = useState(false);

  if (!open) {
    return (
      <button onClick={() => setOpen(true)} className="text-lg text-muted underline underline-offset-4 self-center">
        + Lancer un défi famille
      </button>
    );
  }

  return (
    <ChallengeForm
      submitLabel="Lancer"
      onCancel={() => setOpen(false)}
      onSubmit={async (label, target, startDate, endDate, milestones) => {
        await createFamilyChallenge(label, target, startDate, endDate, milestones);
        setOpen(false);
      }}
    />
  );
}

export function FamilyChallengeCard({
  challenge,
  currentSteps,
  profiles,
  entries,
}: {
  challenge: FamilyChallenge | null;
  currentSteps: number;
  profiles: Profile[];
  entries: StepEntry[];
}) {
  const [isPending, startTransition] = useTransition();
  const [editing, setEditing] = useState(false);
  const [showDetail, setShowDetail] = useState(false);
  const reached = !!challenge && currentSteps >= challenge.target_steps;
  const prevSteps = useRef<number | null>(null);

  useEffect(() => {
    if (!challenge) return;
    if (prevSteps.current !== null && currentSteps > prevSteps.current) {
      const crossedFinal = prevSteps.current < challenge.target_steps && currentSteps >= challenge.target_steps;
      const crossedMilestone = challenge.milestones.some(
        (m) => prevSteps.current! < m.steps && currentSteps >= m.steps
      );
      if (crossedFinal || crossedMilestone) fireConfetti();
    }
    prevSteps.current = currentSteps;
  }, [currentSteps, challenge]);

  if (!challenge) {
    return (
      <div className="w-full rounded-3xl border border-border bg-surface shadow-sm p-6 flex flex-col gap-3">
        <h2 className="text-2xl font-semibold">👨‍👩‍👧 Défi famille</h2>
        <p className="text-lg text-muted text-center py-2">Aucun défi famille en cours.</p>
        <CreateForm />
      </div>
    );
  }

  const pct = Math.min(100, (currentSteps / challenge.target_steps) * 100);

  function handleDelete() {
    if (!confirm("Terminer ce défi famille ?")) return;
    startTransition(async () => {
      await deleteFamilyChallenge(challenge!.id);
    });
  }

  if (editing) {
    return (
      <div className="w-full rounded-3xl border border-border bg-surface shadow-sm p-6 flex flex-col gap-3">
        <h2 className="text-2xl font-semibold">👨‍👩‍👧 Défi famille</h2>
        <ChallengeForm
          submitLabel="Enregistrer"
          initialLabel={challenge.label}
          initialTarget={String(challenge.target_steps)}
          initialStartDate={challenge.start_date}
          initialEndDate={challenge.end_date}
          initialMilestones={challenge.milestones}
          onCancel={() => setEditing(false)}
          onSubmit={async (label, target, startDate, endDate, milestones) => {
            await updateFamilyChallenge(challenge.id, label, target, startDate, endDate, milestones);
            setEditing(false);
          }}
        />
      </div>
    );
  }

  return (
    <div
      onClick={() => setShowDetail(true)}
      role="button"
      tabIndex={0}
      onKeyDown={(e) => {
        if (e.key === "Enter" || e.key === " ") setShowDetail(true);
      }}
      className="w-full rounded-3xl border border-border bg-surface shadow-sm p-6 flex flex-col gap-3 text-left cursor-pointer"
    >
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-2xl font-semibold">👨‍👩‍👧 Défi famille</h2>
        <div className="flex gap-3 shrink-0">
          <button
            onClick={(e) => {
              e.stopPropagation();
              setEditing(true);
            }}
            className="text-base text-muted underline underline-offset-4"
          >
            Modifier
          </button>
          <button
            onClick={(e) => {
              e.stopPropagation();
              handleDelete();
            }}
            disabled={isPending}
            className="text-base text-muted underline underline-offset-4"
          >
            Terminer
          </button>
        </div>
      </div>
      <p className="text-lg font-medium">{reached ? "🎉 " : ""}{challenge.label}</p>
      <p className="text-base text-muted">{formatRange(challenge.start_date, challenge.end_date)}</p>

      <div className="relative h-3 w-full mt-1 mb-1">
        <div
          className="absolute inset-0 overflow-hidden rounded-full"
          style={{ background: "color-mix(in srgb, var(--accent) 18%, var(--background))" }}
        >
          <div className="h-full rounded-full bg-accent transition-all" style={{ width: `${pct}%` }} />
        </div>
        {challenge.milestones.map((m, i) => {
          const leftPct = Math.min(100, (m.steps / challenge.target_steps) * 100);
          const milestoneReached = currentSteps >= m.steps;
          return (
            <div
              key={i}
              className="absolute top-1/2 h-4 w-4 rounded-full border-2"
              style={{
                left: `${leftPct}%`,
                transform: "translate(-50%, -50%)",
                background: milestoneReached ? "var(--amber)" : "var(--surface)",
                borderColor: "var(--amber)",
              }}
              title={`${formatSteps(m.steps)} pas — ${m.reward}`}
            />
          );
        })}
      </div>

      <p className="text-lg text-muted">
        {formatSteps(currentSteps)} / {formatSteps(challenge.target_steps)} pas ({pct.toFixed(0)}%)
      </p>

      {showDetail && (
        <div onClick={(e) => e.stopPropagation()}>
          <ChallengeDetail entries={entries} profiles={profiles} onClose={() => setShowDetail(false)} />
        </div>
      )}

      {challenge.milestones.length > 0 && (
        <div className="flex flex-col gap-1">
          {challenge.milestones.map((m, i) => {
            const milestoneReached = currentSteps >= m.steps;
            return (
              <p key={i} className="text-base text-muted flex items-center gap-2">
                <span>{milestoneReached ? "✅" : "⬜"}</span>
                <span>
                  {formatSteps(m.steps)} pas — {m.reward}
                </span>
              </p>
            );
          })}
        </div>
      )}
    </div>
  );
}
