"use client";

import { useState, useTransition } from "react";
import { createProfile, setActiveProfile } from "@/lib/actions/profiles";
import { profileAvatar } from "@/lib/calculations";
import type { Profile } from "@/lib/types";

export interface ProfileStat {
  streak: number;
  completed: number;
  total: number;
}

export function ProfileSelector({
  profiles,
  stats,
}: {
  profiles: Profile[];
  stats: Record<string, ProfileStat>;
}) {
  const [creating, setCreating] = useState(false);
  const [name, setName] = useState("");
  const [error, setError] = useState("");
  const [isPending, startTransition] = useTransition();

  function choose(id: string) {
    startTransition(async () => {
      await setActiveProfile(id);
    });
  }

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    if (name.trim() === "") {
      setError("Entre un nom.");
      return;
    }
    setError("");
    startTransition(async () => {
      try {
        const id = await createProfile(name);
        await setActiveProfile(id);
      } catch (err) {
        setError(err instanceof Error ? err.message : "Erreur lors de la création.");
      }
    });
  }

  return (
    <div className="w-full rounded-2xl border border-border bg-surface p-6 flex flex-col gap-4">
      <h2 className="text-2xl font-semibold text-center">Qui es-tu ?</h2>

      <div className="flex flex-col gap-3">
        {profiles.map((profile) => {
          const stat = stats[profile.id];
          return (
            <button
              key={profile.id}
              onClick={() => choose(profile.id)}
              disabled={isPending}
              className="w-full rounded-xl bg-accent px-6 py-4 text-left disabled:opacity-60"
            >
              <p className="text-2xl font-semibold text-accent-foreground">
                {profileAvatar(profile.name)} {profile.name}
              </p>
              {stat && (
                <p className="text-lg text-accent-foreground opacity-90">
                  {stat.completed}/{stat.total} défis
                  {stat.streak > 0 ? ` — 🔥 ${stat.streak} ${stat.streak > 1 ? "jours" : "jour"}` : ""}
                </p>
              )}
            </button>
          );
        })}
      </div>

      {!creating ? (
        <button
          onClick={() => setCreating(true)}
          className="text-lg text-muted underline underline-offset-4 self-center"
        >
          + Nouveau profil
        </button>
      ) : (
        <form onSubmit={handleCreate} className="flex flex-col gap-3 rounded-xl border border-border bg-background p-4">
          <input
            type="text"
            placeholder="Ton prénom"
            value={name}
            onChange={(e) => setName(e.target.value)}
            className="w-full rounded-xl border border-border bg-surface px-4 py-3 text-xl outline-none focus:border-accent"
            autoFocus
          />
          {error && <p className="text-lg text-red-600">{error}</p>}
          <div className="flex gap-3">
            <button
              type="submit"
              disabled={isPending}
              className="flex-1 rounded-xl bg-accent px-6 py-3 text-xl font-semibold text-accent-foreground disabled:opacity-60"
            >
              Créer
            </button>
            <button
              type="button"
              onClick={() => setCreating(false)}
              className="rounded-xl border border-border px-6 py-3 text-xl"
            >
              Annuler
            </button>
          </div>
        </form>
      )}
    </div>
  );
}
