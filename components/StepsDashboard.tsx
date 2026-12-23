"use client";

import { useState } from "react";
import {
  computeDailyPace,
  monthOverMonthDelta,
  progressPercent,
  remainingSteps,
  totalStepsWalked,
  type MonthlyRecap,
} from "@/lib/calculations";
import { CompletedGoalsThisMonth } from "@/components/CompletedGoalsThisMonth";
import { GoalSetup } from "@/components/GoalSetup";
import { PersonalRecords } from "@/components/PersonalRecords";
import { ShareCard } from "@/components/ShareCard";
import { StepsBreakdown } from "@/components/StepsBreakdown";
import type { ActivityGoal, StepEntry, StepGoal } from "@/lib/types";

function formatSteps(n: number): string {
  return n.toLocaleString("fr-FR");
}

function ProgressRing({ pct, size = 208, strokeWidth = 16 }: { pct: number; size?: number; strokeWidth?: number }) {
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference * (1 - pct / 100);
  return (
    <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className="-rotate-90">
      <circle
        cx={size / 2}
        cy={size / 2}
        r={radius}
        fill="none"
        stroke="color-mix(in srgb, var(--accent) 16%, var(--background))"
        strokeWidth={strokeWidth}
      />
      <circle
        cx={size / 2}
        cy={size / 2}
        r={radius}
        fill="none"
        stroke="var(--accent)"
        strokeWidth={strokeWidth}
        strokeLinecap="round"
        strokeDasharray={circumference}
        strokeDashoffset={offset}
        style={{ transition: "stroke-dashoffset 0.6s ease" }}
      />
    </svg>
  );
}

function StatTile({
  label,
  value,
  onClick,
  children,
}: {
  label: string;
  value: string;
  onClick?: () => void;
  children?: React.ReactNode;
}) {
  return (
    <button
      onClick={onClick}
      disabled={!onClick}
      className="flex flex-col items-center gap-1 rounded-2xl bg-background border border-border py-4 px-2 disabled:opacity-100"
    >
      <p className="text-2xl font-semibold">{value}</p>
      <p className="text-base text-muted text-center leading-tight">{label}</p>
      {children}
    </button>
  );
}

export function StepsDashboard({
  profileId,
  profileName,
  goal,
  entries,
  allEntries,
  goals,
  monthlyRecap,
  streak,
  goalsCompleted,
  goalsTotal,
}: {
  profileId: string;
  profileName: string;
  goal: StepGoal;
  entries: StepEntry[];
  allEntries: StepEntry[];
  goals: ActivityGoal[];
  monthlyRecap: MonthlyRecap;
  streak: number;
  goalsCompleted: number;
  goalsTotal: number;
}) {
  const [breakdown, setBreakdown] = useState<"year" | "month" | null>(null);
  const [showCompletedGoals, setShowCompletedGoals] = useState(false);
  const remaining = remainingSteps(goal, entries);
  const walked = totalStepsWalked(entries);
  const pct = progressPercent(goal, entries);
  const reached = remaining <= 0;
  const currentMonth = new Date().getMonth();
  const comparison = monthOverMonthDelta(allEntries);
  const dailyPace = computeDailyPace(goal, entries);
  const dailyPct = dailyPace.dailyTarget > 0 ? Math.min(100, (dailyPace.todaySteps / dailyPace.dailyTarget) * 100) : 100;

  return (
    <div className="w-full rounded-3xl border border-border bg-surface shadow-sm p-6 flex flex-col gap-5 relative overflow-hidden">
      <div className="absolute inset-x-0 top-0 h-1.5 bg-accent" />

      <div className="flex flex-col items-center gap-1 pt-1">
        <p className="text-xl text-muted text-center">
          {reached ? `🎉 Objectif ${goal.year} atteint !` : `👣 Pas restants pour ${goal.year}`}
        </p>
        <button onClick={() => setBreakdown("year")} className="relative mt-2" aria-label="Voir le détail de l'année">
          <ProgressRing pct={pct} />
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-0.5 px-6">
            <span className="text-4xl font-bold text-foreground leading-none">{formatSteps(remaining)}</span>
            <span className="text-base text-muted">pas restants</span>
          </div>
        </button>
        <button onClick={() => setBreakdown("year")} className="mt-1">
          <p className="text-lg text-muted underline underline-offset-4">
            {formatSteps(walked)} / {formatSteps(goal.target_steps)} ({pct.toFixed(1)} %) — voir le détail
          </p>
        </button>
      </div>

      {!reached && (
        <div className="rounded-2xl border border-border bg-background px-4 py-3 flex flex-col gap-2">
          <div className="flex items-center justify-between gap-2">
            <p className="text-lg font-semibold">🎯 Aujourd&apos;hui</p>
            <p className="text-lg text-muted">
              {formatSteps(dailyPace.todaySteps)} / {formatSteps(dailyPace.dailyTarget)} pas
            </p>
          </div>
          <div
            className="h-2 w-full overflow-hidden rounded-full"
            style={{ background: "color-mix(in srgb, var(--accent) 18%, var(--background))" }}
          >
            <div className="h-full rounded-full bg-accent transition-all" style={{ width: `${dailyPct}%` }} />
          </div>
          <p className="text-base text-muted">Objectif du jour pour rester sur ta trajectoire {goal.year}.</p>
        </div>
      )}

      <div className="grid grid-cols-3 gap-3">
        <StatTile
          label="pas ce mois-ci"
          value={formatSteps(monthlyRecap.stepsWalked)}
          onClick={() => setBreakdown("month")}
        >
          {comparison.deltaPct !== null && (
            <span className="text-sm text-muted">
              {comparison.deltaPct >= 0 ? "▲" : "▼"} {Math.abs(comparison.deltaPct).toFixed(0)}% vs mois dernier
            </span>
          )}
        </StatTile>
        <StatTile
          label="défis ce mois-ci"
          value={String(monthlyRecap.goalsCompleted)}
          onClick={() => setShowCompletedGoals(true)}
        />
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

      <PersonalRecords allEntries={allEntries} goals={goals} />

      {breakdown === "year" && (
        <StepsBreakdown
          entries={entries}
          year={goal.year}
          initialView={{ level: "month" }}
          onClose={() => setBreakdown(null)}
        />
      )}
      {breakdown === "month" && (
        <StepsBreakdown
          entries={entries}
          year={goal.year}
          initialView={{ level: "calendar", month: currentMonth }}
          onClose={() => setBreakdown(null)}
        />
      )}
      {showCompletedGoals && (
        <CompletedGoalsThisMonth goals={goals} onClose={() => setShowCompletedGoals(false)} />
      )}
    </div>
  );
}
