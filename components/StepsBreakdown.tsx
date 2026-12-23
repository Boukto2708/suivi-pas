"use client";

import { useState } from "react";
import {
  MONTH_NAMES,
  entriesForWeek,
  formatDayLabel,
  groupStepsByMonth,
  groupStepsByWeek,
} from "@/lib/calculations";
import type { StepEntry } from "@/lib/types";

type View = { level: "month" } | { level: "week"; month: number } | { level: "day"; month: number; weekKey: string };

function formatSteps(n: number): string {
  return n.toLocaleString("fr-FR");
}

export function StepsBreakdown({
  entries,
  year,
  initialView,
  onClose,
}: {
  entries: StepEntry[];
  year: number;
  initialView: View;
  onClose: () => void;
}) {
  const [stack, setStack] = useState<View[]>([initialView]);
  const view = stack[stack.length - 1];
  const canGoBack = stack.length > 1;

  function back() {
    setStack((s) => (s.length > 1 ? s.slice(0, -1) : s));
  }

  let title: string;
  let rows: { key: string; label: string; steps: number; onClick?: () => void }[];

  if (view.level === "month") {
    title = `Détail ${year}`;
    rows = groupStepsByMonth(entries, year).map((m, i) => ({
      key: m.key,
      label: m.label,
      steps: m.steps,
      onClick: () => setStack((s) => [...s, { level: "week", month: i }]),
    }));
  } else if (view.level === "week") {
    title = `${MONTH_NAMES[view.month]} ${year}`;
    rows = groupStepsByWeek(entries, year, view.month).map((w) => ({
      key: w.key,
      label: `Semaine du ${w.label}`,
      steps: w.steps,
      onClick: () => setStack((s) => [...s, { level: "day", month: view.month, weekKey: w.key }]),
    }));
  } else {
    title = "Détail par jour";
    rows = entriesForWeek(entries, view.weekKey).map((e) => ({
      key: e.id,
      label: formatDayLabel(e.date),
      steps: e.steps,
    }));
  }

  return (
    <div className="fixed inset-0 z-50 bg-background flex flex-col">
      <div className="flex items-center justify-between px-4 py-4 border-b border-border shrink-0">
        {canGoBack ? (
          <button onClick={back} className="text-xl text-muted">
            ← Retour
          </button>
        ) : (
          <span className="w-16" />
        )}
        <h2 className="text-xl font-semibold capitalize">{title}</h2>
        <button onClick={onClose} className="text-2xl text-muted" aria-label="Fermer">
          ✕
        </button>
      </div>

      <div className="flex-1 overflow-y-auto p-4 flex flex-col gap-3">
        {rows.every((r) => r.steps === 0) && rows.length > 0 && view.level !== "day" ? (
          <p className="text-lg text-muted text-center py-6">Aucune donnée pour cette période.</p>
        ) : null}
        {rows.length === 0 && (
          <p className="text-lg text-muted text-center py-6">Aucune entrée pour cette semaine.</p>
        )}
        {rows.map((r) => (
          <button
            key={r.key}
            onClick={r.onClick}
            disabled={!r.onClick}
            className="w-full flex items-center justify-between rounded-2xl border border-border bg-surface shadow-sm px-5 py-4 text-left disabled:opacity-100"
          >
            <span className="text-xl font-medium capitalize">{r.label}</span>
            <span className="text-xl font-semibold text-foreground">{formatSteps(r.steps)}</span>
          </button>
        ))}
      </div>
    </div>
  );
}
