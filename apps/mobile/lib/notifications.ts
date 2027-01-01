import { AppState, Platform } from "react-native";
import Constants from "expo-constants";
import { requireOptionalNativeModule } from "expo-modules-core";

import { supabase } from "./supabase";

/**
 * Categories people can mute separately in Android's settings. The database
 * sends each notification to one of these IDs.
 */
const CHANNELS = {
  tasks: "Tasks",
  announcements: "Announcements",
  urgent: "Urgent announcements",
  emergency: "Emergencies",
};

/** Null in app builds made before notifications were added. */
export const Notifications: typeof import("expo-notifications") | null =
  requireOptionalNativeModule("ExpoPushTokenManager")
    ? require("expo-notifications")
    : null;

// Show notifications while the app is open too.
Notifications?.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowAlert: true,
    shouldPlaySound: true,
    shouldSetBadge: false,
  }),
});

/** Set once this phone is registered, along with who it is registered to. */
let registered: { token: string; userId: string } | null = null;
let registering = false;
let hasAskedPermission = false;

/**
 * Send this user's notifications to this phone, asking for permission if needed.
 * Does nothing once registered, so call it whenever the app comes to the front:
 * that also picks up permission being turned on later in the phone's settings.
 */
export async function registerForNotifications(userId: string): Promise<void> {
  if (registering || registered?.userId === userId) return;
  // Android cannot show the permission question until the app is in front, which
  // it may not be yet when returning from signing in with the browser.
  if (AppState.currentState !== "active") return;

  const projectId = Constants.expoConfig?.extra?.eas?.projectId;
  if (!Notifications || !projectId) {
    console.warn(
      `Notifications unavailable: ${projectId ? "this app build is too old" : "no Expo project ID"}`,
    );
    return;
  }

  registering = true;
  try {
    // Android only asks for permission once there is a channel.
    if (Platform.OS === "android") {
      for (const [id, name] of Object.entries(CHANNELS)) {
        await Notifications.setNotificationChannelAsync(id, {
          name,
          importance:
            id === "emergency"
              ? Notifications.AndroidImportance.MAX
              : Notifications.AndroidImportance.HIGH,
        });
      }
    }

    let permission = await Notifications.getPermissionsAsync();
    // Ask once per launch. Closing the question brings the app to the front
    // again, which would otherwise ask a second time straight away.
    if (!permission.granted && permission.canAskAgain && !hasAskedPermission) {
      hasAskedPermission = true;
      permission = await Notifications.requestPermissionsAsync();
    }
    if (!permission.granted) {
      console.warn("Notifications are turned off for this app on this phone.");
      return;
    }

    const { data: token } = await Notifications.getExpoPushTokenAsync({
      projectId,
    });
    const { error } = await supabase.rpc("register_push_token", {
      p_token: token,
    });
    if (error) throw error;

    registered = { token, userId };
    console.log("Notifications are on for this phone.");
  } catch (err) {
    // The app works without notifications, and this runs again later.
    console.warn("Registering for notifications failed:", err);
  } finally {
    registering = false;
  }
}

/** Stop sending the current user's notifications here. Call before signing out. */
export async function unregisterFromNotifications(): Promise<void> {
  if (!registered) return;

  const { error } = await supabase.rpc("remove_push_token", {
    p_token: registered.token,
  });
  if (error) console.warn("Removing notifications failed:", error);

  registered = null;
}
