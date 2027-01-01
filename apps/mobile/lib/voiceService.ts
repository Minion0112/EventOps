import {
  AppRegistry,
  AppState,
  DeviceEventEmitter,
  NativeModules,
} from "react-native";

import { Notifications } from "./notifications";

/**
 * Android service that keeps voice running while the phone is locked. Missing
 * on iOS and in app builds made before it was added, where voice only runs
 * while the app is open.
 */
const native = NativeModules.VoiceService as
  | {
      start: (channelName: string) => Promise<void>;
      stop: () => void;
      // Missing in app builds made before the floating button.
      setTalkState?: (state: TalkState) => void;
      canShowTalkButton?: () => Promise<boolean>;
      openTalkButtonSettings?: () => Promise<void>;
    }
  | undefined;

/** Whether push-to-talk can't be used, can be, or is transmitting. */
export type TalkState = "off" | "ready" | "live";

let talkState: TalkState = "off";

let running = false;
let finishTasks: (() => void)[] = [];

// JavaScript timers keep going while this task is unfinished.
AppRegistry.registerHeadlessTask(
  "VoiceService",
  () => () =>
    new Promise<void>((resolve) => {
      if (running) finishTasks.push(resolve);
      else resolve();
    }),
);

/** Start the service, or show the new channel's name if it is running. */
export function startVoiceService(channelName: string): void {
  if (!native) return;

  running = true;
  native.start(channelName).catch((err) => {
    // Voice still works while the app is open.
    console.warn("Background voice is unavailable:", err);
  });
}

export function stopVoiceService(): void {
  running = false;
  native?.stop();
  finishTasks.forEach((finish) => finish());
  finishTasks = [];
}

/** Called when the user leaves from the notification or swipes the app away. */
export function onLeaveRequested(leave: () => void): void {
  DeviceEventEmitter.addListener("voiceServiceLeave", leave);
}

/** Called when the floating button is pressed (true) and released (false). */
export function onTalkRequested(talk: (held: boolean) => void): void {
  DeviceEventEmitter.addListener("voiceServiceTalk", talk);
}

/** Update the floating button, shown over other apps while in a channel. */
export function setTalkState(state: TalkState): void {
  if (state === talkState) return;

  talkState = state;
  native?.setTalkState?.(state);
}

/** Whether the floating button is allowed, or null if this phone can't have it. */
export async function isTalkButtonAllowed(): Promise<boolean | null> {
  return (await native?.canShowTalkButton?.()) ?? null;
}

export async function openTalkButtonSettings(): Promise<void> {
  await native?.openTalkButtonSettings?.();
}

/** Tell someone who isn't looking at the app that they stopped hearing voice. */
export function notifyVoiceLost(channelName: string, reason: string): void {
  if (AppState.currentState === "active") return;

  Notifications?.scheduleNotificationAsync({
    content: {
      title: `You are no longer in ${channelName}`,
      body: `${reason} Open the app to join again.`,
    },
    trigger: { channelId: "urgent" },
  }).catch((err) => console.warn("Voice notification failed:", err));
}
