// Sends an alert to everyone it is for who uses the web version.
//
// Called by the database (see docs/sql/20270105_web_alerts.sql), so JWT
// verification must be off. The ID works once and only the database knows it, so
// nobody else can send anything with this.
//
// Needs the secret VAPID_PRIVATE_KEY.

import "jsr:@supabase/functions-js/edge-runtime.d.ts";

import { createClient } from "npm:@supabase/supabase-js@2";
import webpush from "npm:web-push@3.6.7";

// Must match the key in apps/mobile/lib/notifications.web.ts.
const PUBLIC_KEY =
  "BMX3bm1G-EjZNB7xSi9bo1Pw8ZUTwDTsbyZk9SLrrCJcZmdGd_T3ogfnmI4ZfwfJxvZEg9_YJfaRdXhkcd6ik1Q";
const CONTACT = "https://eventops-field.expo.app";

const UUID =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

interface Alert {
  ttl: number;
  message: Record<string, unknown>;
  subscriptions: webpush.PushSubscription[];
}

/** Returns the push service's status code. */
async function send(
  subscription: webpush.PushSubscription,
  alert: Alert,
  privateKey: string,
): Promise<number> {
  const { endpoint, headers, body } = webpush.generateRequestDetails(
    subscription,
    JSON.stringify(alert.message),
    {
      TTL: alert.ttl,
      urgency: "high",
      vapidDetails: { subject: CONTACT, publicKey: PUBLIC_KEY, privateKey },
    },
  );
  const response = await fetch(endpoint, {
    method: "POST",
    headers: headers as Record<string, string>,
    body: new Uint8Array(body),
    // The address was checked when it was saved, so don't be sent elsewhere.
    redirect: "error",
    signal: AbortSignal.timeout(10_000),
  });

  if (!response.ok) {
    console.warn(
      `${new URL(endpoint).host} refused: ${response.status} ${await response.text()}`,
    );
  }
  return response.status;
}

Deno.serve(async (req: Request) => {
  try {
    const { id } = await req.json().catch(() => ({}));
    if (typeof id !== "string" || !UUID.test(id)) {
      return Response.json({ error: "Invalid alert." }, { status: 400 });
    }

    const privateKey = Deno.env.get("VAPID_PRIVATE_KEY")?.trim();
    if (!privateKey) throw new Error("The secret VAPID_PRIVATE_KEY is missing.");

    const supabase = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
      { auth: { persistSession: false, autoRefreshToken: false } },
    );

    const { data, error } = await supabase.rpc("collect_web_alert", {
      p_id: id,
    });
    if (error) throw error;
    if (!data) {
      return Response.json({ error: "Alert not found." }, { status: 404 });
    }

    const alert = data as Alert;
    const results = await Promise.allSettled(
      alert.subscriptions.map((item) => send(item, alert, privateKey)),
    );

    let sent = 0;
    const gone: string[] = [];
    results.forEach((result, index) => {
      if (result.status === "rejected") {
        console.warn("Sending failed:", result.reason);
      } else if (result.value === 404 || result.value === 410) {
        gone.push(alert.subscriptions[index].endpoint);
      } else if (result.value < 300) {
        sent++;
      }
    });

    if (gone.length > 0) {
      const { error: forgetError } = await supabase.rpc(
        "forget_web_subscriptions",
        { p_endpoints: gone },
      );
      if (forgetError) console.warn("Forgetting browsers failed:", forgetError);
    }

    console.log(`Sent to ${sent} of ${alert.subscriptions.length} browsers.`);
    return Response.json({ sent });
  } catch (err) {
    console.error("Sending a web alert failed:", err);
    return Response.json({ error: "Could not send." }, { status: 500 });
  }
});
