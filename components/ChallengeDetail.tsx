"use client";

import { useState } from "react";
import { MONTH_NAMES, formatDayLabel, profileAvatar } from "@/lib/calculations";
import type { Profile, StepEntry } from "@/lib/types";

type View =
  | { level: "people" }
  | { level: "months"; profileId: string }
  | { level: "weeks"; profileId: string; year: number; month: number }
  | { level: "days"; profileId: string; weekStart: string; weekEnd: string };

function formatSteps(n: number): string {
  return n.toLocaleString("fr-FR");
}

function isoUTC(d: Date): string {
  return d.toISOString().slice(0, 10);
}

function mondayOfUTC(d: Date): Date {
  const day = d.getUTCDay();
  const diff = day === 0 ? -6 : 1 - day;
  return new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate() + diff));
}

function formatShortDate(iso: string): string {
  return new Date(`${iso}T00:00:00Z`).toLocaleDateString("fr-FR", { day: "numeric", month: "short", timeZone: "UTC" });
}

function peopleTotals(entries: StepEntry[], profiles: Profile[]) {
  const totals = new Map<string, number>();
  for (const e of entries) totals.set(e.profile_id, (totals.get(e.profile_id) ?? 0) + e.steps);
  return profiles
    .map((p) => ({ profile: p, steps: totals.get(p.id) ?? 0 }))
    .sort((a, b) => b.steps - a.steps);
}

function monthsForProfile(entries: StepEntry[], profileId: string) {
  const totals = new Map<string, { year: number; month: number; steps: number }>();
  for (const e of entries) {
    if (e.profile_id !== profileId) continue;
    const d = new Date(e.date);
    const year = d.getUTCFullYear();
    const month = d.getUTCMonth();
    const key = `${year}-${month}`;
    const existing = totals.get(key);
    if (existing) existing.steps += e.steps;
    else totals.set(key, { year, month, steps: e.steps });
  }
  return [...totals.values()].sort((a, b) => a.year - b.year || a.month - b.month);
}

function weeksForMonth(entries: StepEntry[], profileId: string, year: number, month: number) {
  const totals = new Map<string, { weekStart: string; weekEnd: string; steps: number }>();
  for (const e of entries) {
    if (e.profile_id !== profileId) continue;
    const d = new Date(e.date);
    if (d.getUTCFullYear() !== year || d.getUTCMonth() !== month) continue;
    const monday = mondayOfUTC(d);
    const sunday = new Date(monday.getTime() + 6 * 86400000);
    const key = isoUTC(monday);
    const existing = totals.get(key);
    if (existing) existing.steps += e.steps;
    else totals.set(key, { weekStart: key, weekEnd: isoUTC(sunday), steps: e.steps });
  }
  return [...totals.values()].sort((a, b) => a.weekStart.localeCompare(b.weekStart));
}

function daysForWeek(entries: StepEntry[], profileId: string, weekStart: string, weekEnd: string) {
  const totals = new Map<string, number>();
  for (const e of entries) {
    if (e.profile_id !== profileId) continue;
    if (e.date >= weekStart && e.date <= weekEnd) totals.set(e.date, (totals.get(e.date) ?? 0) + e.steps);
  }
  const days: { date: string; steps: number }[] = [];
  let cursor = new Date(`${weekStart}T00:00:00Z`);
  const end = new Date(`${weekEnd}T00:00:00Z`);
  while (cursor.getTime() <= end.getTime()) {
    const iso = isoUTC(cursor);
    days.push({ date: iso, steps: totals.get(iso) ?? 0 });
    cursor = new Date(cursor.getTime() + 86400000);
  }
  return days;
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

function Row({ label, steps, onClick }: { label: string; steps: number; onClick: () => void }) {
  return (
    <button
      onClick={onClick}
      className="w-full flex items-center justify-between rounded-2xl border border-border bg-surface shadow-sm px-5 py-4 text-left"
    >
      <span className="text-xl font-medium capitalize">{label}</span>
      <span className="flex items-center gap-2 text-xl font-semibold text-foreground">
        {formatSteps(steps)}
        <span className="text-muted text-lg">›</span>
      </span>
    </button>
  );
}

export function ChallengeDetail({
  entries,
  profiles,
  onClose,
}: {
  entries: StepEntry[];
  profiles: Profile[];
  onClose: () => void;
}) {
  const [stack, setStack] = useState<View[]>([{ level: "people" }]);
  const view = stack[stack.length - 1];
  const canGoBack = stack.length > 1;

  function back() {
    setStack((s) => (s.length > 1 ? s.slice(0, -1) : s));
  }
  function push(next: View) {
    setStack((s) => [...s, next]);
  }

  if (view.level === "people") {
    const people = peopleTotals(entries, profiles);
    return (
      <div className="fixed inset-0 z-50 bg-background flex flex-col">
        <Header title="Détail par personne" canGoBack={false} onBack={back} onClose={onClose} />
        <div className="flex-1 overflow-y-auto p-4 flex flex-col gap-3">
          {people.length === 0 ? (
            <p className="text-lg text-muted text-center py-2">Aucun pas enregistré sur cette période.</p>
          ) : (
            people.map(({ profile, steps }) => (
              <Row
                key={profile.id}
                label={`${profileAvatar(profile.name)} ${profile.name}`}
                steps={steps}
                onClick={() => push({ level: "months", profileId: profile.id })}
              />
            ))
          )}
        </div>
      </div>
    );
  }

  const profile = profiles.find((p) => p.id === view.profileId);
  const profileName = profile?.name ?? "";

  if (view.level === "months") {
    const months = monthsForProfile(entries, view.profileId);
    return (
      <div className="fixed inset-0 z-50 bg-background flex flex-col">
        <Header title={`${profileAvatar(profileName)} ${profileName}`} canGoBack={canGoBack} onBack={back} onClose={onClose} />
        <div className="flex-1 overflow-y-auto p-4 flex flex-col gap-3">
          {months.length === 0 ? (
            <p className="text-lg text-muted text-center py-2">Aucun pas enregistré sur cette période.</p>
          ) : (
            months.map((m) => (
              <Row
                key={`${m.year}-${m.month}`}
                label={`${MONTH_NAMES[m.month]} ${m.year}`}
                steps={m.steps}
                onClick={() => push({ level: "weeks", profileId: view.profileId, year: m.year, month: m.month })}
              />
            ))
          )}
        </div>
      </div>
    );
  }

  if (view.level === "weeks") {
    const weeks = weeksForMonth(entries, view.profileId, view.year, view.month);
    return (
      <div className="fixed inset-0 z-50 bg-background flex flex-col">
        <Header
          title={`${MONTH_NAMES[view.month]} ${view.year}`}
          canGoBack={canGoBack}
          onBack={back}
          onClose={onClose}
        />
        <div className="flex-1 overflow-y-auto p-4 flex flex-col gap-3">
          {weeks.length === 0 ? (
            <p className="text-lg text-muted text-center py-2">Aucun pas enregistré ce mois-ci.</p>
          ) : (
            weeks.map((w) => (
              <Row
                key={w.weekStart}
                label={`Semaine du ${formatShortDate(w.weekStart)} au ${formatShortDate(w.weekEnd)}`}
                steps={w.steps}
                onClick={() =>
                  push({ level: "days", profileId: view.profileId, weekStart: w.weekStart, weekEnd: w.weekEnd })
                }
              />
            ))
          )}
        </div>
      </div>
    );
  }

  const days = daysForWeek(entries, view.profileId, view.weekStart, view.weekEnd);
  return (
    <div className="fixed inset-0 z-50 bg-background flex flex-col">
      <Header
        title={`Semaine du ${formatShortDate(view.weekStart)} au ${formatShortDate(view.weekEnd)}`}
        canGoBack={canGoBack}
        onBack={back}
        onClose={onClose}
      />
      <div className="flex-1 overflow-y-auto p-4 flex flex-col gap-3">
        {days.map((d) => (
          <div
            key={d.date}
            className="w-full flex items-center justify-between rounded-2xl border border-border bg-surface shadow-sm px-5 py-4"
          >
            <span className="text-xl font-medium capitalize">{formatDayLabel(d.date)}</span>
            <span className="text-xl font-semibold text-foreground">{formatSteps(d.steps)}</span>
          </div>
        ))}
      </div>
    </div>
  );
}
