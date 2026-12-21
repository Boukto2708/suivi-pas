"use client";

import { useTransition } from "react";
import { acceptSuggestion, dismissSuggestion } from "@/lib/actions/profiles";
import { fireConfetti } from "@/components/Confetti";

export function SuggestionBanner({
  profileId,
  goalId,
  goalLabel,
}: {
  profileId: string;
  goalId: string;
  goalLabel: string;
}) {
  const [isPending, startTransition] = useTransition();

  function handleAccept() {
    fireConfetti();
    startTransition(async () => {
      await acceptSuggestion(profileId, goalId);
    });
  }

  function handleDismiss() {
    startTransition(async () => {
      await dismissSuggestion(profileId);
    });
  }

  return (
    <div
      className="w-full rounded-2xl border p-6 flex flex-col gap-3"
      style={{
        borderColor: "var(--course)",
        background: "linear-gradient(135deg, color-mix(in srgb, var(--course) 14%, transparent), color-mix(in srgb, var(--accent-soft) 14%, transparent))",
      }}
    >
      <p className="text-xl font-semibold">
        🎉 Santé a détecté une sortie qui correspond à « {goalLabel} »
      </p>
      <p className="text-lg text-muted">La marquer comme faite ?</p>
      <div className="flex gap-3">
        <button
          onClick={handleAccept}
          disabled={isPending}
          className="flex-1 rounded-xl bg-accent px-6 py-3 text-xl font-semibold text-accent-foreground disabled:opacity-60"
        >
          ✓ Oui, c&apos;est fait !
        </button>
        <button
          onClick={handleDismiss}
          disabled={isPending}
          className="rounded-xl border border-border px-6 py-3 text-xl"
        >
          Ignorer
        </button>
      </div>
    </div>
  );
}
