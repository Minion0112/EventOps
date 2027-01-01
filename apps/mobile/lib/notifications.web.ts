/** Browser version of `notifications.ts`. `public/sw.js` shows the alerts. */
import { useEffect, useState } from "react";

import { hideAlertsPrompt, showAlertsPrompt } from "../web/alertsPrompt";
import { supabase } from "./supabase";

/** Must match the key in supabase/functions/send-web-alert. */
const PUBLIC_KEY =
  "BMX3bm1G-EjZNB7xSi9bo1Pw8ZUTwDTsbyZk9SLrrCJcZmdGd_T3ogfnmI4ZfwfJxvZEg9_YJfaRdXhkcd6ik1Q";

/** Where `sw.js` leaves the alert that was tapped, for the page to open. */
const TAPPED_CACHE = "tapped-alert";
/** Don't open an alert that was tapped long ago and never reached the page. */
const TAPPED_LIFETIME = 5 * 60 * 1000;

const isSupported =
  "serviceWorker" in navigator &&
  "PushManager" in window &&
  "Notification" in window;

// iPads describe themselves as Macs, which have no touch screen.
const isAppleMobile =
  /iPhone|iPad|iPod/.test(navigator.userAgent) ||
  (navigator.userAgent.includes("Macintosh") && navigator.maxTouchPoints > 1);

if (isSupported) {
  navigator.serviceWorker
    .register("/sw.js")
    .catch((err) => console.warn("Alerts are unavailable:", err));
}

/** The parts of `expo-notifications` used to open a tapped alert. */
export const Notifications = {
  useLastNotificationResponse,
  clearLastNotificationResponseAsync: async () => {},
} as unknown as typeof import("expo-notifications") | null;

function useLastNotificationResponse() {
  const [response, setResponse] = useState<unknown>(null);

  useEffect(() => {
    if (!isSupported) return;

    const check = async () => {
      const tapped = await takeTappedAlert();
      if (!tapped) return;

      setResponse({
        notification: {
          request: { identifier: tapped.id, content: { data: tapped.data } },
        },
      });
    };
    const handle = () => void check().catch(console.warn);

    handle();
    navigator.serviceWorker.addEventListener("message", handle);
    document.addEventListener("visibilitychange", handle);

    return () => {
      navigator.serviceWorker.removeEventListener("message", handle);
      document.removeEventListener("visibilitychange", handle);
    };
  }, []);

  return response;
}

async function takeTappedAlert() {
  const cache = await caches.open(TAPPED_CACHE);
  const saved = await cache.match("/tapped");
  // False if another check got here first.
  if (!saved || !(await cache.delete("/tapped"))) return null;

  const tapped = await saved.json();
  return Date.now() - tapped.at < TAPPED_LIFETIME ? tapped : null;
}

let registered: { endpoint: string; userId: string } | null = null;
let registering = false;
/** Ask once each time the app is opened. */
let hasAsked = false;

/**
 * Send this user's alerts to this browser, or offer to. Browsers only ask for
 * permission after a tap, so there is a button for it.
 */
export async function registerForNotifications(userId: string): Promise<void> {
  if (registering || registered?.userId === userId) return;

  if (isSupported && Notification.permission === "granted") {
    registering = true;
    try {
      await subscribe(userId);
      hideAlertsPrompt();
    } catch (err) {
      // The app works without alerts, and this runs again later.
      console.warn("Registering for alerts failed:", err);
    } finally {
      registering = false;
    }
    return;
  }

  if (hasAsked) return;
  hasAsked = true;

  if (!isSupported) {
    // iPhones only allow alerts for apps on the Home Screen.
    if (isAppleMobile) {
      showAlertsPrompt(
        "Get alerts on this iPhone: in Safari tap Share, then Add to Home Screen. Open EventOps from there. Needs iOS 16.4 or later.",
      );
    }
  } else if (Notification.permission === "denied") {
    showAlertsPrompt(
      isAppleMobile
        ? "Alerts are off. Turn them on in Settings > Notifications > EventOps."
        : "Alerts are off. Allow notifications for this site in your browser's settings.",
    );
  } else {
    showAlertsPrompt(
      "Get alerts for tasks, announcements and emergencies, even when EventOps is closed.",
      () => turnOn(userId),
    );
  }
}

/** Returns a message if alerts could not be turned on. */
async function turnOn(userId: string): Promise<string | null> {
  // Has to come first: it only works directly after a tap.
  if ((await Notification.requestPermission()) !== "granted") {
    return "Alerts are off. You can allow them later in your phone's settings.";
  }

  try {
    await subscribe(userId);
    return null;
  } catch (err) {
    console.warn("Turning on alerts failed:", err);
    return "Alerts couldn't be turned on. Check your connection, then try again.";
  }
}

async function subscribe(userId: string): Promise<void> {
  const { pushManager } = await navigator.serviceWorker.ready;
  const subscription =
    (await pushManager.getSubscription()) ??
    (await pushManager.subscribe({
      userVisibleOnly: true,
      applicationServerKey: PUBLIC_KEY,
    }));
  const { endpoint, keys } = subscription.toJSON();

  const { error } = await supabase.rpc("register_web_subscription", {
    p_endpoint: endpoint,
    p_p256dh: keys?.p256dh,
    p_auth: keys?.auth,
  });
  if (error) throw error;

  registered = { endpoint: subscription.endpoint, userId };
}

/** Stop sending the current user's alerts here. Call before signing out. */
export async function unregisterFromNotifications(): Promise<void> {
  hideAlertsPrompt();
  hasAsked = false;
  if (!registered) return;

  const { error } = await supabase.rpc("remove_web_subscription", {
    p_endpoint: registered.endpoint,
  });
  if (error) console.warn("Removing alerts failed:", error);

  registered = null;
}
