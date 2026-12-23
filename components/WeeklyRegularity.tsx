"use client";

import { useState } from "react";
import { setWeeklySessionTarget } from "@/lib/actions/profiles";

export function WeeklyRegularity({
  profileId,
  target,
  activeDays,
}: {
  profileId: string;
  target: number | null;
  activeDays: number;
}) {
  const [editing, setEditing] = useState(false);
  const [value, setValue] = useState(target ? String(target) : "3");
  const [saving, setSaving] = useState(false);

  async function handleSave() {
    const n = Number(value);
    if (!Number.isFinite(n) || n <= 0) return;
    setSaving(true);
    try {
      await setWeeklySessionTarget(profileId, Math.round(n));
      setEditing(false);
    } finally {
      setSaving(false);
    }
  }

  if (!target && !editing) {
    return (
      <button onClick={() => setEditing(true)} className="text-lg text-muted underline underline-offset-4 self-start">
        + Définir un objectif de régularité
      </button>
    );
  }

  if (editing) {
    return (
      <div className="flex flex-wrap items-center gap-2 rounded-xl border border-border bg-background px-4 py-3">
        <span className="text-lg">Jours actifs visés / semaine :</span>
        <input
          type="number"
          inputMode="numeric"
          min={1}
          max={7}
          value={value}
          onChange={(e) => setValue(e.target.value)}
          className="w-16 rounded-lg border border-border bg-surface px-2 py-1 text-lg text-center outline-none focus:border-accent"
        />
        <button
          onClick={handleSave}
          disabled={saving}
          className="rounded-lg bg-accent px-3 py-1.5 text-base font-semibold text-accent-foreground disabled:opacity-60"
        >
          OK
        </button>
        <button onClick={() => setEditing(false)} className="text-base text-muted">
          Annuler
        </button>
      </div>
    );
  }

  const pct = Math.min(100, (activeDays / target!) * 100);
  const reached = activeDays >= target!;

  return (
    <div className="flex flex-col gap-2 rounded-xl border border-border bg-background px-4 py-3">
      <div className="flex items-center justify-between gap-2">
        <p className="text-lg font-semibold">
          {reached ? "🎉" : "📅"} {activeDays}/{target} jours actifs cette semaine
        </p>
        <button onClick={() => setEditing(true)} className="shrink-0 text-base text-muted underline underline-offset-4">
          Modifier
        </button>
      </div>
      <div
        className="h-2 w-full overflow-hidden rounded-full"
        style={{ background: "color-mix(in srgb, var(--course) 18%, var(--background))" }}
      >
        <div className="h-full rounded-full bg-course" style={{ width: `${pct}%` }} />
      </div>
    </div>
  );
}
