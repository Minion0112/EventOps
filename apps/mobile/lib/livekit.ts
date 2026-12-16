/**
 * LiveKit voice service — manages Room connection, audio tracks, and PTT.
 *
 * This module provides a thin, imperative wrapper around the livekit-client
 * Room object so that the voice-session screen can:
 *   1. Connect to a LiveKit room using a token from the Supabase Edge Function.
 *   2. Publish / unpublish a microphone track (Push-to-Talk).
 *   3. Mute / unmute remote audio tracks (Deafen).
 *   4. Observe participants and connection state changes.
 *   5. Cleanly disconnect and release all resources.
 */

import {
  AudioSession,
  AndroidAudioTypePresets,
} from "@livekit/react-native";
import {
  Room,
  RoomEvent,
  Track,
  ConnectionState,
  RemoteTrackPublication,
  RemoteParticipant,
  Participant,
  LocalTrackPublication,
  createLocalAudioTrack,
  LocalAudioTrack,
  RemoteAudioTrack,
  DisconnectReason,
} from "livekit-client";
import type { AudioCaptureOptions } from "livekit-client";

// ─── Types ──────────────────────────────────────────────────────────────────

export type VoiceConnectionState =
  | "disconnected"
  | "connecting"
  | "connected"
  | "reconnecting"
  | "failed";

export interface VoiceParticipant {
  identity: string;
  isSpeaking: boolean;
}

export interface VoiceStateListener {
  onConnectionStateChanged: (state: VoiceConnectionState) => void;
  onParticipantsChanged: (participants: VoiceParticipant[]) => void;
  onError: (message: string) => void;
}

// ─── Service ────────────────────────────────────────────────────────────────

let room: Room | null = null;
let localAudioTrack: LocalAudioTrack | null = null;
let listener: VoiceStateListener | null = null;
let isDeafened = false;

function mapConnectionState(state: ConnectionState): VoiceConnectionState {
  switch (state) {
    case ConnectionState.Connected:
      return "connected";
    case ConnectionState.Connecting:
      return "connecting";
    case ConnectionState.Reconnecting:
      return "reconnecting";
    case ConnectionState.Disconnected:
      return "disconnected";
    default:
      return "disconnected";
  }
}

function getParticipantList(): VoiceParticipant[] {
  if (!room) return [];

  const participants: VoiceParticipant[] = [];

  // Add local participant.
  if (room.localParticipant) {
    participants.push({
      identity: room.localParticipant.identity || "You",
      isSpeaking: room.localParticipant.isSpeaking,
    });
  }

  // Add remote participants.
  room.remoteParticipants.forEach((p: RemoteParticipant) => {
    participants.push({
      identity: p.identity || "Unknown",
      isSpeaking: p.isSpeaking,
    });
  });

  return participants;
}

function emitParticipants() {
  listener?.onParticipantsChanged(getParticipantList());
}

// ─── Public API ─────────────────────────────────────────────────────────────

export function setVoiceStateListener(l: VoiceStateListener | null) {
  listener = l;
}

/**
 * Connect to a LiveKit room.
 *
 * The microphone track is NOT published on connect — the user must
 * explicitly press PTT to begin transmitting.
 */
export async function connectToRoom(
  serverUrl: string,
  token: string,
): Promise<void> {
  // Disconnect any existing session first.
  await disconnectFromRoom();

  room = new Room({
    // Optimize for voice-only use; disable video adaptive streaming.
    adaptiveStream: false,
    dynacast: false,
  });

  // Wire up events.
  room.on(RoomEvent.ConnectionStateChanged, (state: ConnectionState) => {
    listener?.onConnectionStateChanged(mapConnectionState(state));
  });

  room.on(
    RoomEvent.ParticipantConnected,
    (_participant: RemoteParticipant) => {
      emitParticipants();
    },
  );

  room.on(
    RoomEvent.ParticipantDisconnected,
    (_participant: RemoteParticipant) => {
      emitParticipants();
    },
  );

  room.on(
    RoomEvent.ActiveSpeakersChanged,
    (_speakers: Participant[]) => {
      emitParticipants();
    },
  );

  room.on(
    RoomEvent.TrackSubscribed,
    (
      track: any,
      _pub: RemoteTrackPublication,
      _participant: RemoteParticipant,
    ) => {
      // Apply current deafen volume to newly subscribed remote audio tracks.
      if (
        track &&
        track.kind === Track.Kind.Audio &&
        typeof track.setVolume === "function"
      ) {
        track.setVolume(isDeafened ? 0 : 1);
      }
      emitParticipants();
    },
  );

  room.on(
    RoomEvent.Disconnected,
    (_reason?: DisconnectReason) => {
      cleanupLocalTrack();
      void AudioSession.stopAudioSession().catch(() => {});
      listener?.onConnectionStateChanged("disconnected");
      emitParticipants();
    },
  );

  try {
    listener?.onConnectionStateChanged("connecting");

    await AudioSession.configureAudio({
      android: {
        preferredOutputList: ["bluetooth", "headset", "speaker", "earpiece"],
        audioTypeOptions: AndroidAudioTypePresets.communication,
      },
    });
    await AudioSession.startAudioSession();

    await room.connect(serverUrl, token, {
      autoSubscribe: true,
    });

    listener?.onConnectionStateChanged("connected");
    emitParticipants();
  } catch (error) {
    const message =
      error instanceof Error
        ? error.message
        : "Failed to connect to voice room.";

    listener?.onConnectionStateChanged("failed");
    listener?.onError(message);

    cleanupLocalTrack();
    await AudioSession.stopAudioSession().catch(() => {});
    room = null;

    throw error;
  }
}

/**
 * Start transmitting — creates and publishes a microphone track.
 */
export async function startTransmitting(): Promise<void> {
  if (!room || room.state !== ConnectionState.Connected) return;
  if (isDeafened) return;

  try {
    if (!localAudioTrack) {
      localAudioTrack = await createLocalAudioTrack({
        echoCancellation: true,
        noiseSuppression: true,
        autoGainControl: true,
      } as AudioCaptureOptions);
    }

    await room.localParticipant.publishTrack(localAudioTrack, {
      name: "microphone",
      source: Track.Source.Microphone,
    });
  } catch (error) {
    console.error("LIVEKIT PTT — start transmitting failed:", error);
    listener?.onError(
      error instanceof Error ? error.message : "Microphone publish failed.",
    );
  }
}

/**
 * Stop transmitting — unpublishes the microphone track.
 * The track is kept alive so it can be re-published quickly on next PTT press.
 */
export async function stopTransmitting(): Promise<void> {
  if (!room || !localAudioTrack) return;

  try {
    const publications = room.localParticipant.trackPublications;

    publications.forEach((pub: LocalTrackPublication) => {
      if (pub.track === localAudioTrack) {
        room!.localParticipant.unpublishTrack(localAudioTrack!);
      }
    });
  } catch (error) {
    console.error("LIVEKIT PTT — stop transmitting failed:", error);
  }
}

/**
 * Toggle deafen — mutes/unmutes all remote audio tracks and prevents PTT.
 */
export function setDeafened(deafened: boolean): void {
  isDeafened = deafened;

  void AudioSession.setDefaultRemoteAudioTrackVolume(deafened ? 0 : 1).catch(
    () => {},
  );

  if (!room) return;

  room.remoteParticipants.forEach((p: RemoteParticipant) => {
    p.trackPublications.forEach((pub: RemoteTrackPublication) => {
      if (pub.track && pub.track.kind === Track.Kind.Audio) {
        (pub.track as RemoteAudioTrack).setVolume(deafened ? 0 : 1);
      }
    });
  });

  // If deafening, also stop any active transmission.
  if (deafened) {
    void stopTransmitting();
  }
}

/**
 * Returns whether the service is currently deafened.
 */
export function getIsDeafened(): boolean {
  return isDeafened;
}

function cleanupLocalTrack(): void {
  if (localAudioTrack) {
    localAudioTrack.stop();
    localAudioTrack = null;
  }
}

/**
 * Disconnect from the room and release all resources.
 */
export async function disconnectFromRoom(): Promise<void> {
  isDeafened = false;

  if (localAudioTrack) {
    cleanupLocalTrack();
  }

  if (room) {
    try {
      await room.disconnect(true);
    } catch {
      // Ignore disconnect errors during cleanup.
    }
    room.removeAllListeners();
    room = null;
  }

  await AudioSession.stopAudioSession().catch(() => {});
  void AudioSession.setDefaultRemoteAudioTrackVolume(1).catch(() => {});
}

/**
 * Returns whether we are currently connected.
 */
export function isConnected(): boolean {
  return room?.state === ConnectionState.Connected;
}
