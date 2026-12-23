"use client";

import { ACTIVITY_TYPE_LABELS, type ActivityGoal, type ActivityType } from "@/lib/types";

const TYPE_STYLE: Record<ActivityType, { bg: string; fg: string; emoji: string }> = {
  course: { bg: "var(--course)", fg: "var(--course-foreground)", emoji: "🏃" },
  marche: { bg: "var(--accent)", fg: "var(--accent-foreground)", emoji: "🚶" },
  velo: { bg: "var(--velo)", fg: "var(--velo-foreground)", emoji: "🚴" },
};

function formatDate(iso: string): string {
  return new Date(iso).toLocaleDateString("fr-FR", { day: "2-digit", month: "long" });
}

export function CompletedGoalsThisMonth({ goals, onClose }: { goals: ActivityGoal[]; onClose: () => void }) {
  const now = new Date();
  const completed = goals
    .filter((g) => {
      if (!g.completed_at) return false;
      const d = new Date(g.completed_at);
      return d.getFullYear() === now.getFullYear() && d.getMonth() === now.getMonth();
    })
    .sort((a, b) => new Date(b.completed_at!).getTime() - new Date(a.completed_at!).getTime());

  return (
    <div className="fixed inset-0 z-50 bg-background flex flex-col">
      <div className="flex items-center justify-between px-4 py-4 border-b border-border shrink-0">
        <span className="w-16" />
        <h2 className="text-xl font-semibold">Défis complétés ce mois-ci</h2>
        <button onClick={onClose} className="text-2xl text-muted" aria-label="Fermer">
          ✕
        </button>
      </div>

      <div className="flex-1 overflow-y-auto p-4 flex flex-col gap-3">
        {completed.length === 0 ? (
          <p className="text-lg text-muted text-center py-6">Aucun défi complété ce mois-ci pour l&apos;instant.</p>
        ) : (
          completed.map((g) => {
            const { bg, fg, emoji } = TYPE_STYLE[g.type];
            return (
              <div
                key={g.id}
                className="flex items-center gap-4 rounded-2xl border border-border bg-surface shadow-sm px-5 py-4"
              >
                <span
                  className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-xl"
                  style={{ background: bg, color: fg }}
                >
                  {emoji}
                </span>
                <div className="flex-1 min-w-0">
                  <p className="text-xl font-semibold">{g.label}</p>
                  <p className="text-base text-muted">
                    {ACTIVITY_TYPE_LABELS[g.type]} — {formatDate(g.completed_at!)}
                  </p>
                </div>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}
