"use client";

import { useState } from "react";
import {
  MONTH_NAMES,
  entriesForDay,
  firstWeekdayOfMonth,
  formatDayLabel,
  groupStepsByDayForMonth,
  groupStepsByMonth,
} from "@/lib/calculations";
import type { StepEntry } from "@/lib/types";

type View = { level: "month" } | { level: "calendar"; month: number } | { level: "day"; date: string };

function formatSteps(n: number): string {
  return n.toLocaleString("fr-FR");
}

const WEEKDAY_LABELS = ["L", "M", "M", "J", "V", "S", "D"];

function MonthBarChart({
  months,
  onSelect,
}: {
  months: { key: string; label: string; steps: number }[];
  onSelect: (i: number) => void;
}) {
  const max = Math.max(...months.map((m) => m.steps), 1);
  return (
    <div className="flex items-stretch gap-1.5 h-20 px-1 shrink-0">
      {months.map((m, i) => (
        <button
          key={m.key}
          onClick={() => onSelect(i)}
          className="flex-1 flex flex-col items-center justify-end gap-1"
          aria-label={m.label}
        >
          <div
            className="w-full flex-1 rounded-md overflow-hidden flex flex-col justify-end"
            style={{ background: "color-mix(in srgb, var(--accent) 15%, var(--background))" }}
          >
            {m.steps > 0 && (
              <div className="w-full bg-accent" style={{ height: `${Math.max(6, (m.steps / max) * 100)}%` }} />
            )}
          </div>
          <span className="text-xs text-muted">{m.label.charAt(0).toUpperCase()}</span>
        </button>
      ))}
    </div>
  );
}

function Header({
  title,
  canGoBack,
  onBack,
  onClose,
}: {
  title: string;
  canGoBack: boolean;
  onBack: () => void;
  onClose: () => void;
}) {
  return (
    <div className="flex items-center justify-between px-4 py-4 border-b border-border shrink-0">
      {canGoBack ? (
        <button onClick={onBack} className="text-xl text-muted">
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
  );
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
  function push(next: View) {
    setStack((s) => [...s, next]);
  }

  if (view.level === "month") {
    const months = groupStepsByMonth(entries, year);
    return (
      <div className="fixed inset-0 z-50 bg-background flex flex-col">
        <Header title={`Détail ${year}`} canGoBack={canGoBack} onBack={back} onClose={onClose} />
        <div className="flex-1 overflow-y-auto p-4 flex flex-col gap-4">
          <MonthBarChart months={months} onSelect={(i) => push({ level: "calendar", month: i })} />
          <div className="flex flex-col gap-3">
            {months.map((m, i) => (
              <button
                key={m.key}
                onClick={() => push({ level: "calendar", month: i })}
                className="w-full flex items-center justify-between rounded-2xl border border-border bg-surface shadow-sm px-5 py-4 text-left"
              >
                <span className="text-xl font-medium capitalize">{m.label}</span>
                <span className="text-xl font-semibold text-foreground">{formatSteps(m.steps)}</span>
              </button>
            ))}
          </div>
        </div>
      </div>
    );
  }

  if (view.level === "calendar") {
    const days = groupStepsByDayForMonth(entries, year, view.month);
    const max = Math.max(...days.map((d) => d.steps), 1);
    const leadingBlanks = firstWeekdayOfMonth(year, view.month);

    return (
      <div className="fixed inset-0 z-50 bg-background flex flex-col">
        <Header title={`${MONTH_NAMES[view.month]} ${year}`} canGoBack={canGoBack} onBack={back} onClose={onClose} />
        <div className="flex-1 overflow-y-auto p-4 flex flex-col gap-4">
          <div className="grid grid-cols-7 gap-1.5">
            {WEEKDAY_LABELS.map((w, i) => (
              <p key={i} className="text-center text-sm text-muted font-medium">
                {w}
              </p>
            ))}
            {Array.from({ length: leadingBlanks }).map((_, i) => (
              <div key={`blank-${i}`} />
            ))}
            {days.map((d) => {
              const intensity = d.steps > 0 ? Math.min(1, d.steps / max) : 0;
              return (
                <button
                  key={d.date}
                  onClick={() => push({ level: "day", date: d.date })}
                  className="aspect-square rounded-lg flex items-center justify-center border border-border"
                  style={{
                    background:
                      d.steps > 0
                        ? `color-mix(in srgb, var(--accent) ${Math.round(20 + intensity * 60)}%, var(--background))`
                        : "var(--background)",
                  }}
                >
                  <span className="text-sm font-semibold">{d.day}</span>
                </button>
              );
            })}
          </div>
          <p className="text-base text-muted text-center">Touche un jour pour voir le détail.</p>
        </div>
      </div>
    );
  }

  const dayEntries = entriesForDay(entries, view.date);
  const total = dayEntries.reduce((sum, e) => sum + e.steps, 0);
  return (
    <div className="fixed inset-0 z-50 bg-background flex flex-col">
      <Header title={formatDayLabel(view.date)} canGoBack={canGoBack} onBack={back} onClose={onClose} />
      <div className="flex-1 overflow-y-auto p-4 flex flex-col gap-3">
        {dayEntries.length === 0 ? (
          <p className="text-lg text-muted text-center py-6">Aucune entrée ce jour-là.</p>
        ) : (
          <>
            <div className="rounded-2xl border border-border bg-surface shadow-sm px-5 py-6 text-center">
              <p className="text-4xl font-bold text-foreground">{formatSteps(total)}</p>
              <p className="text-lg text-muted mt-1">pas</p>
            </div>
            {dayEntries
              .filter((e) => e.note)
              .map((e) => (
                <div key={e.id} className="rounded-2xl border border-border bg-surface shadow-sm px-5 py-4">
                  <p className="text-lg text-muted">📝 {e.note}</p>
                </div>
              ))}
          </>
        )}
      </div>
    </div>
  );
}
