"use client";

import { useState } from "react";
import { MONTH_NAMES, bestDay, bestMonth, formatDayLabel, longestStreakEver } from "@/lib/calculations";
import type { ActivityGoal, StepEntry } from "@/lib/types";

function formatSteps(n: number): string {
  return n.toLocaleString("fr-FR");
}

function RecordRow({ label, value, detail }: { label: string; value: string; detail: string }) {
  return (
    <div className="flex items-center justify-between gap-4 rounded-xl bg-background border border-border px-4 py-3">
      <div>
        <p className="text-lg font-semibold">{label}</p>
        <p className="text-base text-muted">{detail}</p>
      </div>
      <p className="text-xl font-bold text-foreground shrink-0">{value}</p>
    </div>
  );
}

export function PersonalRecords({ allEntries, goals }: { allEntries: StepEntry[]; goals: ActivityGoal[] }) {
  const [open, setOpen] = useState(false);
  const day = bestDay(allEntries);
  const month = bestMonth(allEntries);
  const streak = longestStreakEver(goals);

  return (
    <div className="rounded-2xl border border-border bg-background shadow-sm overflow-hidden">
      <button onClick={() => setOpen((v) => !v)} className="w-full flex items-center gap-3 px-5 py-4 text-left">
        <span className="text-xl">🏆</span>
        <p className="flex-1 text-lg font-semibold">Mes records</p>
        <span className="shrink-0 text-muted text-xl">{open ? "▲" : "▼"}</span>
      </button>

      {open && (
        <div className="px-5 pb-5 flex flex-col gap-2">
          {day && <RecordRow label="Meilleur jour" value={`${formatSteps(day.steps)} pas`} detail={formatDayLabel(day.date)} />}
          {month && (
            <RecordRow
              label="Meilleur mois"
              value={`${formatSteps(month.steps)} pas`}
              detail={`${MONTH_NAMES[month.month]} ${month.year}`}
            />
          )}
          <RecordRow
            label="Plus longue série"
            value={`${streak} ${streak > 1 ? "jours" : "jour"}`}
            detail="défis cochés d'affilée"
          />
          {!day && !month && streak === 0 && (
            <p className="text-base text-muted text-center py-2">Pas encore de records — à toi de jouer !</p>
          )}
        </div>
      )}
    </div>
  );
}
