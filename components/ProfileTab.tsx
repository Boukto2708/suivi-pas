"use client";

import { useState } from "react";
import { GoalSetup } from "@/components/GoalSetup";
import { StepsBreakdown } from "@/components/StepsBreakdown";
import type { StepEntry, StepGoal } from "@/lib/types";

function formatSteps(n: number): string {
  return n.toLocaleString("fr-FR");
}

export function ProfileTab({
  profileId,
  pastGoals,
  allEntries,
  isPreparingNextYear,
  nextYear,
  nextYearGoal,
}: {
  profileId: string;
  pastGoals: StepGoal[];
  allEntries: StepEntry[];
  isPreparingNextYear: boolean;
  nextYear: number;
  nextYearGoal: StepGoal | null;
}) {
  const [openYear, setOpenYear] = useState<number | null>(null);

  return (
    <div className="flex flex-col gap-6">
      {isPreparingNextYear && (
        <div className="w-full rounded-3xl border border-border bg-surface shadow-sm p-6 flex flex-col gap-4">
          <h2 className="text-2xl font-semibold">🎄 Objectif {nextYear}</h2>
          {!nextYearGoal ? (
            <GoalSetup profileId={profileId} year={nextYear} />
          ) : (
            <GoalSetup profileId={profileId} year={nextYear} currentTarget={nextYearGoal.target_steps} compact />
          )}
        </div>
      )}

      <div className="w-full rounded-3xl border border-border bg-surface shadow-sm p-6 flex flex-col gap-3">
        <h2 className="text-2xl font-semibold">📜 Historique</h2>
        {pastGoals.length === 0 ? (
          <p className="text-lg text-muted text-center py-2">Rien à afficher pour l&apos;instant.</p>
        ) : (
          <ul className="flex flex-col gap-3">
            {pastGoals.map((g) => {
              const yearEntries = allEntries.filter((e) => e.year === g.year);
              const walked = yearEntries.reduce((sum, e) => sum + e.steps, 0);
              const pct = Math.min(100, (walked / g.target_steps) * 100);
              return (
                <button
                  key={g.year}
                  onClick={() => setOpenYear(g.year)}
                  className="w-full flex items-center justify-between rounded-2xl border border-border bg-background px-5 py-4 text-left"
                >
                  <div>
                    <p className="text-xl font-semibold">{g.year}</p>
                    <p className="text-base text-muted">
                      {formatSteps(walked)} / {formatSteps(g.target_steps)} pas ({pct.toFixed(0)}%)
                    </p>
                  </div>
                  <span className="text-muted text-xl shrink-0">›</span>
                </button>
              );
            })}
          </ul>
        )}
      </div>

      {openYear !== null && (
        <StepsBreakdown
          entries={allEntries.filter((e) => e.year === openYear)}
          year={openYear}
          initialView={{ level: "month" }}
          onClose={() => setOpenYear(null)}
        />
      )}
    </div>
  );
}
