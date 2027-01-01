/**
 * LiveKit voice service — owns the single active walkie-talkie session.
 *
 * Session state lives here rather than in a screen because tab screens stay
 * mounted while hidden, and the user can keep listening to a channel while
 * using the rest of the app. Screens read it with `useVoiceSession()`.
 */

import { useSyncExternalStore } from "react";
import { AppState, PermissionsAndroid, Platform } from "react-native";
import { AndroidAudioTypePresets, AudioSession } from "@livekit/react-native";
import {
  ConnectionState,
  DisconnectReason,
  Participant,
  RemoteAudioTrack,
  Room,
  RoomEvent,
  Track,
} from "livekit-client";

import { getErrorMessage } from "./errors";
import { supabase } from "./supabase";
import {
  notifyVoiceLost,
  onLeaveRequested,
  onTalkRequested,
  setTalkState,
  startVoiceService,
  stopVoiceService,
} from "./voiceService";

// ─── Types ──────────────────────────────────────────────────────────────────

export type VoiceConnectionState =
  | "disconnected"
  | "connecting"
  | "connected"
  | "reconnecting"
  | "failed";

export interface VoiceParticipant {
  identity: string;
  name: string | null;
  isLocal: boolean;
  isSpeaking: boolean;
}

export interface VoiceChannelRef {
  id: string;
  name: string;
  type: string;
  organisationId: string;
}

export interface VoiceSession {
  channel: VoiceChannelRef | null;
  connectionState: VoiceConnectionState;
  participants: VoiceParticipant[];
  /** True only while the microphone is actually live, not merely requested. */
  isTransmitting: boolean;
  isDeafened: boolean;
  error: string | null;
}

// ─── Store ──────────────────────────────────────────────────────────────────

const IDLE_SESSION: VoiceSession = {
  channel: null,
  connectionState: "disconnected",
  participants: [],
  isTransmitting: false,
  isDeafened: false,
  error: null,
};

let session: VoiceSession = IDLE_SESSION;
const subscribers = new Set<() => void>();

function update(changes: Partial<VoiceSession>): void {
  session = { ...session, ...changes };
  subscribers.forEach((notify) => notify());

  if (session.isTransmitting) setTalkState("live");
  else if (session.connectionState === "connected" && !session.isDeafened) {
    setTalkState("ready");
  } else setTalkState("off");
}

function subscribe(notify: () => void): () => void {
  subscribers.add(notify);
  return () => {
    subscribers.delete(notify);
  };
}

export function getVoiceSession(): VoiceSession {
  return session;
}

export function useVoiceSession(): VoiceSession {
  return useSyncExternalStore(subscribe, getVoiceSession, getVoiceSession);
}

// ─── Connection ─────────────────────────────────────────────────────────────

let room: Room | null = null;

/** Bumped on every join/leave so that superseded async work can bail out. */
let generation = 0;

/** Teardowns run in order, and a join waits for them before starting audio. */
let teardownQueue: Promise<void> = Promise.resolve();

const TOKEN_TIMEOUT_MS = 15000;

/** How long to keep trying after losing the network, such as when moving around a venue. */
const RECONNECT_LIMIT_MS = 5 * 60 * 1000;

const reconnectPolicy = {
  nextRetryDelayInMs: ({
    retryCount,
    elapsedMs,
  }: {
    retryCount: number;
    elapsedMs: number;
  }) => {
    if (elapsedMs > RECONNECT_LIMIT_MS) return null;
    // Quick at first, then about every 5 seconds. The random part stops everyone
    // reconnecting at the same instant after a venue-wide drop.
    return Math.min(300 * retryCount ** 2, 5000) * (0.5 + Math.random());
  },
};

function toParticipant(participant: Participant): VoiceParticipant {
  return {
    identity: participant.identity,
    name: participant.name || null,
    isLocal: participant.isLocal,
    isSpeaking: participant.isSpeaking,
  };
}

function emitParticipants(source: Room): void {
  update({
    participants: [
      source.localParticipant,
      ...source.remoteParticipants.values(),
    ].map(toParticipant),
  });
}

function describeDisconnect(reason?: DisconnectReason): string {
  switch (reason) {
    case DisconnectReason.DUPLICATE_IDENTITY:
      return "This account joined the channel from another device.";
    case DisconnectReason.PARTICIPANT_REMOVED:
      return "You were removed from this channel.";
    case DisconnectReason.ROOM_DELETED:
      return "This channel was closed.";
    default:
      return "The voice connection was lost.";
  }
}

function wireRoomEvents(target: Room): void {
  // Events from a room that has been replaced or left must not touch state.
  const ifCurrent = (handler: () => void) => {
    if (room === target) handler();
  };

  const refresh = () => ifCurrent(() => emitParticipants(target));

  target
    .on(RoomEvent.ParticipantConnected, refresh)
    .on(RoomEvent.ParticipantDisconnected, refresh)
    .on(RoomEvent.ParticipantNameChanged, refresh)
    .on(RoomEvent.ActiveSpeakersChanged, refresh)
    .on(RoomEvent.TrackSubscribed, (track) =>
      ifCurrent(() => {
        if (track.kind === Track.Kind.Audio) {
          (track as RemoteAudioTrack).setVolume(session.isDeafened ? 0 : 1);
        }
      }),
    )
    .on(RoomEvent.ConnectionStateChanged, (state) =>
      ifCurrent(() => {
        // Initial connect and final disconnect are handled elsewhere.
        if (
          state === ConnectionState.Reconnecting ||
          state === ConnectionState.SignalReconnecting
        ) {
          update({ connectionState: "reconnecting" });
          setTransmitting(false);
        } else if (
          state === ConnectionState.Connected &&
          session.connectionState === "reconnecting"
        ) {
          update({ connectionState: "connected" });
          emitParticipants(target);
        }
      }),
    )
    .on(RoomEvent.Disconnected, (reason) =>
      ifCurrent(() => {
        // A failed initial connect is reported by joinChannel's catch block.
        if (session.connectionState === "connecting") return;
        failSession(describeDisconnect(reason));
      }),
    );
}

/** Release the current room and audio session, after any earlier teardown. */
function teardown(): Promise<void> {
  const closing = room;

  room = null;
  wantsMic = false;

  if (closing) {
    teardownQueue = teardownQueue.then(async () => {
      // `true` also stops the microphone track.
      await closing.disconnect(true).catch(() => {});
      closing.removeAllListeners();
      await AudioSession.stopAudioSession().catch(() => {});
      await AudioSession.setDefaultRemoteAudioTrackVolume(1).catch(() => {});
    });
  }

  return teardownQueue;
}

function failSession(message: string): void {
  generation += 1;
  void teardown();
  stopVoiceService();
  if (session.channel) notifyVoiceLost(session.channel.name, message);
  update({
    connectionState: "failed",
    participants: [],
    isTransmitting: false,
    isDeafened: false,
    error: message,
  });
}

async function requestAudioPermissions(): Promise<boolean> {
  if (Platform.OS !== "android") return true;

  const { RECORD_AUDIO, BLUETOOTH_CONNECT } = PermissionsAndroid.PERMISSIONS;

  // Bluetooth is only needed for headset routing, so a refusal is not fatal.
  const results = await PermissionsAndroid.requestMultiple(
    Number(Platform.Version) >= 31
      ? [RECORD_AUDIO, BLUETOOTH_CONNECT]
      : [RECORD_AUDIO],
  );

  return results[RECORD_AUDIO] === PermissionsAndroid.RESULTS.GRANTED;
}

async function fetchVoiceToken(
  channelId: string,
): Promise<{ serverUrl: string; token: string }> {
  const { data, error } = await supabase.functions.invoke(
    "generate-voice-token",
    { body: { channelId }, timeout: TOKEN_TIMEOUT_MS },
  );

  if (error) throw error;

  if (!data?.token || !data?.serverUrl) {
    throw new Error("Server returned an incomplete voice token response.");
  }

  return data;
}

/**
 * Join a channel, leaving any other one first. Does nothing if already in it.
 * Failures are reported through the session state, not thrown.
 */
export async function joinChannel(channel: VoiceChannelRef): Promise<void> {
  const isActive =
    session.connectionState !== "disconnected" &&
    session.connectionState !== "failed";

  if (isActive && session.channel?.id === channel.id) return;

  generation += 1;
  const attempt = generation;
  const isStale = () => attempt !== generation;

  const previousClosed = teardown();
  update({ ...IDLE_SESSION, channel, connectionState: "connecting" });

  try {
    await previousClosed;
    if (isStale()) return;

    const permitted = await requestAudioPermissions();
    if (isStale()) return;
    if (!permitted) {
      throw new Error(
        "Microphone access is required. Please allow it in your phone's Settings.",
      );
    }

    // Android only allows this while the app is open, so don't wait to connect.
    startVoiceService(channel.name);

    const { serverUrl, token } = await fetchVoiceToken(channel.id);
    if (isStale()) return;

    const nextRoom = new Room({
      adaptiveStream: false,
      dynacast: false,
      reconnectPolicy,
    });
    room = nextRoom;
    wireRoomEvents(nextRoom);

    await AudioSession.configureAudio({
      android: {
        preferredOutputList: ["bluetooth", "headset", "speaker", "earpiece"],
        audioTypeOptions: AndroidAudioTypePresets.communication,
      },
    });
    if (isStale()) return;

    await AudioSession.startAudioSession();
    if (isStale()) return;

    await nextRoom.connect(serverUrl, token, { autoSubscribe: true });
    if (isStale()) return;

    update({ connectionState: "connected" });
    emitParticipants(nextRoom);
  } catch (error) {
    if (isStale()) return;

    console.warn("Voice connection failed:", error);
    const message = await getErrorMessage(
      error,
      "Failed to connect to the voice channel.",
    );

    if (!isStale()) failSession(message);
  }
}

/** Leave the current channel and release the microphone and audio session. */
export async function leaveChannel(): Promise<void> {
  generation += 1;
  const closed = teardown();
  stopVoiceService();
  update(IDLE_SESSION);
  await closed;
}

onLeaveRequested(() => void leaveChannel());

// ─── Push-to-talk ───────────────────────────────────────────────────────────

/** Whether the button is held. `syncMicrophone` makes the mic match this. */
let wantsMic = false;
let syncingMic = false;

/**
 * Press (true) or release (false) push-to-talk.
 *
 * Opening the mic is asynchronous, so a release can arrive before it is live.
 * Only the wanted state is recorded here; one loop applies it, which means the
 * last call always wins and a quick tap cannot leave the mic open.
 */
export function setTransmitting(transmitting: boolean): void {
  if (transmitting) {
    if (session.connectionState !== "connected" || session.isDeafened) return;
    if (session.error) update({ error: null });
  }

  wantsMic = transmitting;
  void syncMicrophone();
}

async function syncMicrophone(): Promise<void> {
  if (syncingMic) return;
  syncingMic = true;

  try {
    while (room) {
      const target = room;
      const microphone = target.localParticipant;
      const wanted = wantsMic;

      if (microphone.isMicrophoneEnabled === wanted) {
        if (session.isTransmitting !== wanted) {
          update({ isTransmitting: wanted });
        }
        return;
      }

      try {
        // The first press publishes the mic; later ones just mute and unmute.
        await microphone.setMicrophoneEnabled(wanted, {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
        });

        if (
          room === target &&
          wantsMic === wanted &&
          microphone.isMicrophoneEnabled !== wanted
        ) {
          throw new Error("The microphone did not respond.");
        }
      } catch (error) {
        console.warn("Push-to-talk failed:", error);
        if (room !== target) continue;

        wantsMic = false;

        if (!wanted) {
          // Never leave a microphone open that the user has released.
          failSession("The microphone could not be turned off, so you were disconnected.");
          return;
        }

        update({
          error: await getErrorMessage(error, "Unable to use the microphone."),
        });
      }
    }
  } finally {
    syncingMic = false;
  }
}

// The floating button, shown over other apps.
onTalkRequested(setTransmitting);

// A press on this app's own buttons is never released if the app is backgrounded
// mid-hold.
AppState.addEventListener("change", (state) => {
  if (state !== "active") setTransmitting(false);
});

// ─── Deafen ─────────────────────────────────────────────────────────────────

/** Silence all incoming audio. Also blocks push-to-talk while active. */
export function setDeafened(deafened: boolean): void {
  if (!room) return;

  const volume = deafened ? 0 : 1;

  update({ isDeafened: deafened });
  if (deafened) setTransmitting(false);

  void AudioSession.setDefaultRemoteAudioTrackVolume(volume).catch(() => {});

  room.remoteParticipants.forEach((participant) => {
    participant.audioTrackPublications.forEach((publication) => {
      (publication.track as RemoteAudioTrack | undefined)?.setVolume(volume);
    });
  });
}
