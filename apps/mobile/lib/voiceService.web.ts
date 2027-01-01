/**
 * Browser version of `voiceService.ts`. Voice only runs while the page is open,
 * so this keeps the screen on while in a channel.
 */
let wanted = false;
let lock: WakeLockSentinel | null = null;

async function keepScreenOn(): Promise<void> {
  if (!wanted || document.visibilityState !== "visible") return;

  try {
    const next = await navigator.wakeLock.request("screen");
    // The user may have left the channel, or joined another, in the meantime.
    if (!wanted || (lock && !lock.released)) await next.release();
    else lock = next;
  } catch (err) {
    // Older browsers, or low power mode.
    console.warn("Could not keep the screen on:", err);
  }
}

// Browsers drop the lock whenever the page is hidden.
document.addEventListener("visibilitychange", () => void keepScreenOn());

export function startVoiceService(_channelName: string): void {
  wanted = true;
  void keepScreenOn();
}

export function stopVoiceService(): void {
  wanted = false;
  void lock?.release();
  lock = null;
}

/** Android only: there is no voice notification to leave from. */
export function onLeaveRequested(_leave: () => void): void {}

/** A hidden page can't show this. The channel shows it was lost on return. */
export function notifyVoiceLost(_channelName: string, _reason: string): void {}

/** Android only: other phones don't allow a button over other apps. */
export type TalkState = "off" | "ready" | "live";
export function onTalkRequested(_talk: (held: boolean) => void): void {}
export function setTalkState(_state: TalkState): void {}
export async function isTalkButtonAllowed(): Promise<boolean | null> {
  return null;
}
export async function openTalkButtonSettings(): Promise<void> {}
