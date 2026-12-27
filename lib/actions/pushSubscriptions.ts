"use server";

import { sendNotification, setVapidDetails } from "web-push";
import { createServerSupabaseClient } from "@/lib/supabase/server";

const vapidPublicKey = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY!;
const vapidPrivateKey = process.env.VAPID_PRIVATE_KEY!;
const vapidSubject = process.env.VAPID_SUBJECT!;

setVapidDetails(vapidSubject, vapidPublicKey, vapidPrivateKey);

export interface PushSubscriptionInput {
  endpoint: string;
  keys: { p256dh: string; auth: string };
}

export async function saveSubscription(profileId: string, subscription: PushSubscriptionInput) {
  const supabase = createServerSupabaseClient();
  const { error } = await supabase.from("push_subscriptions").upsert(
    {
      profile_id: profileId,
      endpoint: subscription.endpoint,
      p256dh: subscription.keys.p256dh,
      auth: subscription.keys.auth,
    },
    { onConflict: "endpoint" }
  );
  if (error) throw new Error(error.message);
}

export async function deleteSubscriptionByEndpoint(endpoint: string) {
  const supabase = createServerSupabaseClient();
  const { error } = await supabase.from("push_subscriptions").delete().eq("endpoint", endpoint);
  if (error) throw new Error(error.message);
}

/** Envoie un rappel/encouragement à toutes les notifications abonnées d'un profil.
 * Les abonnements qui ne répondent plus (410 Gone) sont automatiquement supprimés.
 *
 * Retourne un résultat plutôt que de lever une exception pour les échecs attendus :
 * en production, Next.js remplace le message des erreurs levées par une Server
 * Action par un texte générique côté client (pour éviter de divulguer des
 * détails sensibles), donc un `throw` ici ne serait jamais lisible par l'utilisateur. */
export async function sendReminder(
  toProfileId: string,
  fromName: string,
  message: string
): Promise<{ ok: boolean; error?: string }> {
  const cleanMessage = message.trim();
  if (cleanMessage === "") return { ok: false, error: "Le message est requis." };

  const supabase = createServerSupabaseClient();
  const { data: subscriptions, error } = await supabase
    .from("push_subscriptions")
    .select("*")
    .eq("profile_id", toProfileId);
  if (error) return { ok: false, error: error.message };

  if (!subscriptions || subscriptions.length === 0) {
    return { ok: false, error: "Cette personne n'a pas activé les notifications." };
  }

  const payload = JSON.stringify({
    title: `${fromName} t'encourage 💪`,
    body: cleanMessage,
  });

  const results = await Promise.allSettled(
    subscriptions.map(async (sub) => {
      try {
        await sendNotification(
          { endpoint: sub.endpoint, keys: { p256dh: sub.p256dh, auth: sub.auth } },
          payload
        );
      } catch (err) {
        const statusCode = (err as { statusCode?: number }).statusCode;
        if (statusCode === 404 || statusCode === 410) {
          await supabase.from("push_subscriptions").delete().eq("id", sub.id);
          return;
        }
        throw err;
      }
    })
  );

  if (results.every((r) => r.status === "rejected")) {
    return { ok: false, error: "Échec de l'envoi de la notification." };
  }
  return { ok: true };
}
