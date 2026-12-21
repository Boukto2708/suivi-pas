import { progressPercent, remainingSteps, totalStepsWalked, type MonthlyRecap } from "@/lib/calculations";
import { GoalSetup } from "@/components/GoalSetup";
import { ShareCard } from "@/components/ShareCard";
import type { StepEntry, StepGoal } from "@/lib/types";

function formatSteps(n: number): string {
  return n.toLocaleString("fr-FR");
}

function StatTile({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex flex-col items-center gap-1 rounded-xl bg-background border border-border py-4 px-2">
      <p className="text-2xl font-semibold">{value}</p>
      <p className="text-base text-muted text-center leading-tight">{label}</p>
    </div>
  );
}

export function StepsDashboard({
  profileId,
  profileName,
  goal,
  entries,
  monthlyRecap,
  streak,
  goalsCompleted,
  goalsTotal,
}: {
  profileId: string;
  profileName: string;
  goal: StepGoal;
  entries: StepEntry[];
  monthlyRecap: MonthlyRecap;
  streak: number;
  goalsCompleted: number;
  goalsTotal: number;
}) {
  const remaining = remainingSteps(goal, entries);
  const walked = totalStepsWalked(entries);
  const pct = progressPercent(goal, entries);
  const reached = remaining <= 0;

  return (
    <div className="w-full rounded-2xl border border-border bg-surface p-6 flex flex-col gap-5 relative overflow-hidden">
      <div
        className="absolute inset-x-0 top-0 h-1.5"
        style={{ background: "linear-gradient(90deg, var(--accent), var(--course), var(--amber))" }}
      />

      <div>
        <p className="text-xl text-muted">
          {reached ? `🎉 Objectif ${goal.year} atteint !` : `👣 Pas restants pour ${goal.year}`}
        </p>
        <p className="text-6xl font-bold text-accent">{formatSteps(remaining)}</p>
      </div>

      <div className="flex flex-col gap-2">
        <div
          className="h-4 w-full overflow-hidden rounded-full"
          style={{ background: "color-mix(in srgb, var(--accent) 18%, var(--background))" }}
        >
          <div
            className="h-full rounded-full transition-all"
            style={{ width: `${pct}%`, background: "linear-gradient(90deg, var(--accent), var(--accent-soft))" }}
          />
        </div>
        <p className="text-lg text-muted">
          {formatSteps(walked)} pas sur {formatSteps(goal.target_steps)} ({pct.toFixed(1)} %)
        </p>
      </div>

      <div className="grid grid-cols-3 gap-3">
        <StatTile label="pas ce mois-ci" value={formatSteps(monthlyRecap.stepsWalked)} />
        <StatTile label="défis ce mois-ci" value={String(monthlyRecap.goalsCompleted)} />
        <StatTile label={streak > 1 ? "jours d'affilée" : "jour d'affilée"} value={`🔥 ${streak}`} />
      </div>

      <div className="flex flex-wrap items-center justify-center gap-4 pt-1">
        <ShareCard
          profileName={profileName}
          year={goal.year}
          walked={walked}
          target={goal.target_steps}
          pct={pct}
          goalsCompleted={goalsCompleted}
          goalsTotal={goalsTotal}
          streak={streak}
        />
        <GoalSetup profileId={profileId} year={goal.year} currentTarget={goal.target_steps} compact />
      </div>
    </div>
  );
}
