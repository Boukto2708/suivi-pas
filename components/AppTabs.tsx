"use client";

import { useState, type ReactNode } from "react";

type Tab = "pas" | "defis" | "recompenses";

const TABS: { value: Tab; emoji: string; label: string }[] = [
  { value: "pas", emoji: "👣", label: "Pas" },
  { value: "defis", emoji: "🏃", label: "Défis" },
  { value: "recompenses", emoji: "🎁", label: "Récompenses" },
];

export function AppTabs({
  pas,
  defis,
  recompenses,
}: {
  pas: ReactNode;
  defis: ReactNode;
  recompenses: ReactNode;
}) {
  const [tab, setTab] = useState<Tab>("pas");

  return (
    <>
      <div className="flex flex-col gap-6 pb-28">
        <div className={tab === "pas" ? "flex flex-col gap-6" : "hidden"}>{pas}</div>
        <div className={tab === "defis" ? "flex flex-col gap-6" : "hidden"}>{defis}</div>
        <div className={tab === "recompenses" ? "flex flex-col gap-6" : "hidden"}>{recompenses}</div>
      </div>

      <nav
        className="fixed bottom-0 inset-x-0 z-40 border-t border-border bg-surface flex justify-around"
        style={{ paddingBottom: "env(safe-area-inset-bottom)" }}
      >
        {TABS.map((t) => (
          <button
            key={t.value}
            onClick={() => setTab(t.value)}
            className="flex-1 flex flex-col items-center gap-1 py-3"
            style={{ color: tab === t.value ? "var(--accent)" : "var(--muted)" }}
          >
            <span className="text-2xl">{t.emoji}</span>
            <span className="text-base font-semibold">{t.label}</span>
          </button>
        ))}
      </nav>
    </>
  );
}
