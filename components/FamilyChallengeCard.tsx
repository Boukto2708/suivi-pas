"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { createFamilyChallenge, deleteFamilyChallenge } from "@/lib/actions/familyChallenges";
import { fireConfetti } from "@/components/Confetti";
import type { FamilyChallenge } from "@/lib/types";

function formatSteps(n: number): string {
  return n.toLocaleString("fr-FR");
}

function CreateForm() {
  const [open, setOpen] = useState(false);
  const [label, setLabel] = useState("");
  const [target, setTarget] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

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
    setSaving(true);
    setError("");
    try {
      await createFamilyChallenge(label, t);
      setLabel("");
      setTarget("");
      setOpen(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Erreur lors de la création.");
    } finally {
      setSaving(false);
    }
  }

  if (!open) {
    return (
      <button onClick={() => setOpen(true)} className="text-lg text-muted underline underline-offset-4 self-center">
        + Lancer un défi famille
      </button>
    );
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
      {error && <p className="text-lg text-red-600">{error}</p>}
      <div className="flex gap-3">
        <button
          type="submit"
          disabled={saving}
          className="flex-1 rounded-xl bg-accent px-6 py-3 text-xl font-semibold text-accent-foreground disabled:opacity-60"
        >
          {saving ? "Création..." : "Lancer"}
        </button>
        <button type="button" onClick={() => setOpen(false)} className="rounded-xl border border-border px-6 py-3 text-xl">
          Annuler
        </button>
      </div>
    </form>
  );
}

export function FamilyChallengeCard({
  challenge,
  currentSteps,
}: {
  challenge: FamilyChallenge | null;
  currentSteps: number;
}) {
  const [isPending, startTransition] = useTransition();
  const reached = !!challenge && currentSteps >= challenge.target_steps;
  const wasReached = useRef<boolean | null>(null);

  useEffect(() => {
    if (wasReached.current === false && reached) fireConfetti();
    wasReached.current = reached;
  }, [reached]);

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

  return (
    <div className="w-full rounded-3xl border border-border bg-surface shadow-sm p-6 flex flex-col gap-3">
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-2xl font-semibold">👨‍👩‍👧 Défi famille</h2>
        <button onClick={handleDelete} disabled={isPending} className="text-base text-muted underline underline-offset-4 shrink-0">
          Terminer
        </button>
      </div>
      <p className="text-lg font-medium">{reached ? "🎉 " : ""}{challenge.label}</p>
      <div
        className="h-3 w-full overflow-hidden rounded-full"
        style={{ background: "color-mix(in srgb, var(--accent) 18%, var(--background))" }}
      >
        <div className="h-full rounded-full bg-accent transition-all" style={{ width: `${pct}%` }} />
      </div>
      <p className="text-lg text-muted">
        {formatSteps(currentSteps)} / {formatSteps(challenge.target_steps)} pas cette semaine ({pct.toFixed(0)}%)
      </p>
    </div>
  );
}
