"use client";

import { useEffect, useState } from "react";
import { deleteSubscriptionByEndpoint, saveSubscription } from "@/lib/actions/pushSubscriptions";

function urlBase64ToUint8Array(base64String: string): Uint8Array {
  const padding = "=".repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, "+").replace(/_/g, "/");
  const rawData = atob(base64);
  return Uint8Array.from([...rawData].map((c) => c.charCodeAt(0)));
}

type Status = "checking" | "unsupported" | "not-standalone" | "denied" | "off" | "on";

export function NotificationSetup({ profileId }: { profileId: string }) {
  const [status, setStatus] = useState<Status>("checking");
  const [working, setWorking] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    async function check() {
      if (typeof window === "undefined" || !("serviceWorker" in navigator) || !("PushManager" in window)) {
        setStatus("unsupported");
        return;
      }
      const isStandalone =
        window.matchMedia("(display-mode: standalone)").matches ||
        (navigator as Navigator & { standalone?: boolean }).standalone === true;
      if (!isStandalone) {
        setStatus("not-standalone");
        return;
      }
      if (Notification.permission === "denied") {
        setStatus("denied");
        return;
      }
      const registration = await navigator.serviceWorker.register("/sw.js");
      const existing = await registration.pushManager.getSubscription();
      if (existing) {
        // Le téléphone pense être abonné, mais la ligne côté serveur a pu être
        // supprimée (abonnement expiré nettoyé après un échec d'envoi) ou n'a
        // jamais été sauvegardée correctement — on la revalide à chaque ouverture
        // pour que "activé" ici veuille toujours dire "activé" pour le serveur.
        try {
          await saveSubscription(profileId, existing.toJSON() as { endpoint: string; keys: { p256dh: string; auth: string } });
        } catch {
          // Pas bloquant : on affiche quand même "activé" si le téléphone l'est,
          // la prochaine tentative d'envoi retentera la sauvegarde.
        }
      }
      setStatus(existing ? "on" : "off");
    }
    check();
  }, [profileId]);

  async function handleEnable() {
    setWorking(true);
    setError("");
    try {
      const permission = await Notification.requestPermission();
      if (permission !== "granted") {
        setStatus("denied");
        return;
      }
      const registration = await navigator.serviceWorker.register("/sw.js");
      const subscription = await registration.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: urlBase64ToUint8Array(process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY!) as BufferSource,
      });
      await saveSubscription(profileId, subscription.toJSON() as { endpoint: string; keys: { p256dh: string; auth: string } });
      setStatus("on");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Erreur lors de l'activation.");
    } finally {
      setWorking(false);
    }
  }

  async function handleDisable() {
    setWorking(true);
    setError("");
    try {
      const registration = await navigator.serviceWorker.register("/sw.js");
      const subscription = await registration.pushManager.getSubscription();
      if (subscription) {
        await deleteSubscriptionByEndpoint(subscription.endpoint);
        await subscription.unsubscribe();
      }
      setStatus("off");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Erreur lors de la désactivation.");
    } finally {
      setWorking(false);
    }
  }

  if (status === "checking") return null;

  if (status === "unsupported") {
    return (
      <p className="text-base text-muted">
        Les notifications ne sont pas disponibles sur cet appareil/navigateur.
      </p>
    );
  }

  if (status === "not-standalone") {
    return (
      <p className="text-base text-muted">
        Ouvre l&apos;app depuis l&apos;icône sur l&apos;écran d&apos;accueil pour activer les notifications.
      </p>
    );
  }

  if (status === "denied") {
    return (
      <p className="text-base text-muted">
        Notifications bloquées — active-les pour cette app dans Réglages iOS.
      </p>
    );
  }

  return (
    <div className="flex flex-col gap-2">
      {status === "on" ? (
        <button
          onClick={handleDisable}
          disabled={working}
          className="rounded-xl border border-border px-4 py-3 text-lg disabled:opacity-60 self-start"
        >
          ✅ Notifications activées — désactiver
        </button>
      ) : (
        <button
          onClick={handleEnable}
          disabled={working}
          className="rounded-xl bg-accent px-4 py-3 text-lg font-semibold text-accent-foreground disabled:opacity-60 self-start"
        >
          {working ? "Activation..." : "🔔 Activer les notifications"}
        </button>
      )}
      {error && <p className="text-base text-red-600">{error}</p>}
    </div>
  );
}
