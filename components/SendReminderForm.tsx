"use client";

import { useState } from "react";
import { sendReminder } from "@/lib/actions/pushSubscriptions";
import type { Profile } from "@/lib/types";

const PRESETS = [
  "Allez, va faire du sport aujourd'hui ! 💪",
  "On pense à toi, bouge un peu ! 🏃",
  "Tu peux le faire, courage ! 🔥",
];

export function SendReminderForm({ fromName, profiles }: { fromName: string; profiles: Profile[] }) {
  const others = profiles.filter((p) => p.name !== fromName);
  const [targetId, setTargetId] = useState(others[0]?.id ?? "");
  const [message, setMessage] = useState("");
  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");
  const [sent, setSent] = useState(false);

  if (others.length === 0) return null;

  async function handleSend() {
    if (message.trim() === "") {
      setError("Écris ou choisis un message.");
      return;
    }
    setSending(true);
    setError("");
    setSent(false);
    try {
      const result = await sendReminder(targetId, fromName, message);
      if (!result.ok) {
        setError(result.error ?? "Erreur lors de l'envoi.");
        return;
      }
      setMessage("");
      setSent(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Erreur lors de l'envoi.");
    } finally {
      setSending(false);
    }
  }

  return (
    <div className="flex flex-col gap-3">
      {others.length > 1 && (
        <div className="flex gap-2 flex-wrap">
          {others.map((p) => (
            <button
              key={p.id}
              onClick={() => setTargetId(p.id)}
              className="rounded-xl px-4 py-2 text-lg font-medium border"
              style={
                targetId === p.id
                  ? { background: "var(--accent)", color: "var(--accent-foreground)", borderColor: "var(--accent)" }
                  : { borderColor: "var(--border)", color: "var(--muted)" }
              }
            >
              {p.name}
            </button>
          ))}
        </div>
      )}

      <div className="flex flex-col gap-2">
        {PRESETS.map((p) => (
          <button
            key={p}
            onClick={() => setMessage(p)}
            className="text-left rounded-xl border border-border bg-background px-4 py-3 text-lg"
          >
            {p}
          </button>
        ))}
      </div>

      <input
        type="text"
        placeholder="Ou écris ton propre message"
        value={message}
        onChange={(e) => setMessage(e.target.value)}
        className="w-full rounded-xl border border-border bg-surface px-4 py-3 text-xl outline-none focus:border-accent"
      />

      {error && <p className="text-lg text-red-600">{error}</p>}
      {sent && <p className="text-lg text-accent">Envoyé !</p>}

      <button
        onClick={handleSend}
        disabled={sending}
        className="rounded-xl bg-accent px-6 py-3 text-xl font-semibold text-accent-foreground disabled:opacity-60 self-start"
      >
        {sending ? "Envoi..." : `Envoyer à ${others.find((p) => p.id === targetId)?.name ?? ""}`}
      </button>
    </div>
  );
}
