"use client";

import { useState, type ReactNode } from "react";

type Tab = "pas" | "defis" | "recompenses" | "profil";

const TABS: { value: Tab; emoji: string; label: string }[] = [
  { value: "pas", emoji: "👣", label: "Pas" },
  { value: "defis", emoji: "🏃", label: "Défis" },
  { value: "recompenses", emoji: "🎁", label: "Récompenses" },
  { value: "profil", emoji: "👤", label: "Profil" },
];

export function AppTabs({
  pas,
  defis,
  recompenses,
  profil,
}: {
  pas: ReactNode;
  defis: ReactNode;
  recompenses: ReactNode;
  profil: ReactNode;
}) {
  const [tab, setTab] = useState<Tab>("pas");

  return (
    <>
      <div className="flex flex-col gap-6 pb-32">
        <div className={tab === "pas" ? "flex flex-col gap-6" : "hidden"}>{pas}</div>
        <div className={tab === "defis" ? "flex flex-col gap-6" : "hidden"}>{defis}</div>
        <div className={tab === "recompenses" ? "flex flex-col gap-6" : "hidden"}>{recompenses}</div>
        <div className={tab === "profil" ? "flex flex-col gap-6" : "hidden"}>{profil}</div>
      </div>

      <nav
        className="fixed inset-x-4 z-40 rounded-3xl border border-border bg-surface shadow-lg flex justify-around"
        style={{ bottom: "calc(1rem + env(safe-area-inset-bottom))" }}
      >
        {TABS.map((t) => (
          <button
            key={t.value}
            onClick={() => setTab(t.value)}
            className="flex-1 flex flex-col items-center gap-1 py-2.5"
          >
            <span
              className="flex h-10 w-10 items-center justify-center rounded-full text-xl transition-colors"
              style={{
                background: tab === t.value ? "var(--accent)" : "transparent",
                color: tab === t.value ? "var(--accent-foreground)" : "var(--muted)",
              }}
            >
              {t.emoji}
            </span>
            <span
              className="text-sm font-semibold"
              style={{ color: tab === t.value ? "var(--accent)" : "var(--muted)" }}
            >
              {t.label}
            </span>
          </button>
        ))}
      </nav>
    </>
  );
}
