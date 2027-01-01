import { AppState } from "react-native";
import { activateKeepAwakeAsync, deactivateKeepAwake } from "expo-keep-awake";

import { Notifications } from "./notifications";

/**
 * iPhone version of `voiceService.ts`, with the same functions.
 *
 * Voice only runs while the app is open here, so this keeps the screen on while
 * in a channel. Otherwise the iPhone would lock itself and stop the voice.
 */
const KEEP_AWAKE_TAG = "voice";

export function startVoiceService(_channelName: string): void {
  activateKeepAwakeAsync(KEEP_AWAKE_TAG).catch((err) =>
    console.warn("Could not keep the screen on:", err),
  );
}

export function stopVoiceService(): void {
  deactivateKeepAwake(KEEP_AWAKE_TAG).catch((err) =>
    console.warn("Could not let the screen turn off:", err),
  );
}

/** Android only: there is no voice notification to leave from. */
export function onLeaveRequested(_leave: () => void): void {}

/** Tell someone who isn't looking at the app that they stopped hearing voice. */
export function notifyVoiceLost(channelName: string, reason: string): void {
  if (AppState.currentState === "active") return;

  Notifications?.scheduleNotificationAsync({
    content: {
      title: `You are no longer in ${channelName}`,
      body: `${reason} Open the app to join again.`,
    },
    trigger: null,
  }).catch((err) => console.warn("Voice notification failed:", err));
}

/** Android only: other phones don't allow a button over other apps. */
export type TalkState = "off" | "ready" | "live";
export function onTalkRequested(_talk: (held: boolean) => void): void {}
export function setTalkState(_state: TalkState): void {}
export async function isTalkButtonAllowed(): Promise<boolean | null> {
  return null;
}
export async function openTalkButtonSettings(): Promise<void> {}
