import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Platform,
  Pressable,
  SafeAreaView,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import { useOrganisation } from "../../context/OrganisationContext";
import { supabase } from "../../lib/supabase";
import {
  connectToRoom,
  disconnectFromRoom,
  startTransmitting,
  stopTransmitting,
  setDeafened,
  setVoiceStateListener,
} from "../../lib/livekit";
import type { VoiceConnectionState, VoiceParticipant } from "../../lib/livekit";

// Ask for microphone permission on Android via expo (PermissionsAndroid is
// available but we try the React Native built-in first).
import { PermissionsAndroid } from "react-native";

export default function VoiceSessionScreen() {
  const { channelId, channelName, channelType } = useLocalSearchParams<{
    channelId: string;
    channelName: string;
    channelType: string;
  }>();
  const { activeOrganisation } = useOrganisation();

  // ── State ────────────────────────────────────────────────────────────────
  const [connectionState, setConnectionState] =
    useState<VoiceConnectionState>("disconnected");
  const [participants, setParticipants] = useState<VoiceParticipant[]>([]);
  const [isDeafenedLocal, setIsDeafenedLocal] = useState(false);
  const [isPttPressed, setIsPttPressed] = useState(false);
  const [connectingInitial, setConnectingInitial] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const mountedRef = useRef(true);

  // ── Wire up LiveKit listener ─────────────────────────────────────────────
  useEffect(() => {
    setVoiceStateListener({
      onConnectionStateChanged: (state) => {
        if (mountedRef.current) setConnectionState(state);
      },
      onParticipantsChanged: (p) => {
        if (mountedRef.current) setParticipants(p);
      },
      onError: (msg) => {
        if (mountedRef.current) setErrorMessage(msg);
      },
    });

    return () => {
      mountedRef.current = false;
      setVoiceStateListener(null);
      disconnectFromRoom();
    };
  }, []);

  // ── Request microphone permission ────────────────────────────────────────
  const requestMicPermission = useCallback(async (): Promise<boolean> => {
    if (Platform.OS !== "android") return true;

    try {
      const granted = await PermissionsAndroid.request(
        PermissionsAndroid.PERMISSIONS.RECORD_AUDIO,
        {
          title: "Microphone Permission",
          message:
            "Event Ops needs access to your microphone for push-to-talk voice communication.",
          buttonPositive: "Allow",
          buttonNegative: "Deny",
        },
      );

      return granted === PermissionsAndroid.RESULTS.GRANTED;
    } catch {
      return false;
    }
  }, []);

  // ── Connect to room ──────────────────────────────────────────────────────
  const handleConnect = useCallback(async () => {
    if (!channelId) {
      Alert.alert("Error", "Channel ID is missing.");
      return;
    }

    const hasPermission = await requestMicPermission();
    if (!hasPermission) {
      Alert.alert(
        "Permission denied",
        "Microphone access is required for voice communication. Please grant it in Settings.",
      );
      return;
    }

    setConnectingInitial(true);
    setErrorMessage(null);

    try {
      // 1. Get a LiveKit token from the Supabase Edge Function.
      const { data, error } = await supabase.functions.invoke(
        "generate-voice-token",
        { body: { channelId } },
      );

      if (error) throw error;

      if (!data?.token || !data?.serverUrl) {
        throw new Error("Server returned an incomplete voice token response.");
      }

      // 2. Connect to the LiveKit room.
      await connectToRoom(data.serverUrl, data.token);
    } catch (err) {
      console.error("Voice connection failed:", err);

      const msg =
        err instanceof Error ? err.message : "Failed to connect to voice room.";

      if (mountedRef.current) {
        setErrorMessage(msg);
        setConnectionState("failed");
      }
    } finally {
      if (mountedRef.current) setConnectingInitial(false);
    }
  }, [channelId, requestMicPermission]);

  // ── Auto-connect on mount ────────────────────────────────────────────────
  useEffect(() => {
    handleConnect();
  }, [handleConnect]);

  // ── PTT handlers ─────────────────────────────────────────────────────────
  const handlePttPressIn = useCallback(async () => {
    if (connectionState !== "connected" || isDeafenedLocal) return;

    setIsPttPressed(true);
    await startTransmitting();
  }, [connectionState, isDeafenedLocal]);

  const handlePttPressOut = useCallback(async () => {
    setIsPttPressed(false);
    await stopTransmitting();
  }, []);

  // ── Deafen ───────────────────────────────────────────────────────────────
  const handleDeafen = useCallback(() => {
    const newState = !isDeafenedLocal;
    setIsDeafenedLocal(newState);
    setDeafened(newState);

    if (newState) {
      setIsPttPressed(false);
    }
  }, [isDeafenedLocal]);

  // ── Disconnect ───────────────────────────────────────────────────────────
  const handleDisconnect = useCallback(async () => {
    setIsPttPressed(false);
    await disconnectFromRoom();
    router.back();
  }, []);

  // ── Derived display state ────────────────────────────────────────────────
  const isConnected = connectionState === "connected";
  const isConnecting =
    connectionState === "connecting" || connectingInitial;
  const isReconnecting = connectionState === "reconnecting";
  const isFailed = connectionState === "failed";
  const remoteCount = participants.filter(
    (p) => p.identity !== participants[0]?.identity || participants.length === 1,
  ).length;

  // ── Connection status display ────────────────────────────────────────────
  function connectionStatusView() {
    if (isConnecting) {
      return (
        <View style={styles.connectionCard}>
          <ActivityIndicator size="small" color="#22C5A5" />
          <View>
            <Text style={styles.connectionTitle}>Connecting...</Text>
            <Text style={styles.connectionDescription}>
              Establishing secure voice link
            </Text>
          </View>
        </View>
      );
    }

    if (isReconnecting) {
      return (
        <View style={[styles.connectionCard, styles.reconnectingCard]}>
          <ActivityIndicator size="small" color="#F0A34A" />
          <View>
            <Text style={[styles.connectionTitle, { color: "#F0A34A" }]}>
              Reconnecting...
            </Text>
            <Text style={styles.connectionDescription}>
              Network interrupted — restoring connection
            </Text>
          </View>
        </View>
      );
    }

    if (isFailed) {
      return (
        <View style={[styles.connectionCard, styles.failedCard]}>
          <View style={[styles.statusDot, { backgroundColor: "#FF6B6B" }]} />
          <View style={{ flex: 1 }}>
            <Text style={[styles.connectionTitle, { color: "#FF6B6B" }]}>
              Connection failed
            </Text>
            <Text style={styles.connectionDescription}>
              {errorMessage || "Unable to reach voice server"}
            </Text>
          </View>
          <Pressable style={styles.retryButton} onPress={handleConnect}>
            <Text style={styles.retryText}>RETRY</Text>
          </Pressable>
        </View>
      );
    }

    if (isConnected) {
      return (
        <View style={[styles.connectionCard, styles.connectedCard]}>
          <View style={styles.connectedDot} />
          <View>
            <Text style={[styles.connectionTitle, { color: "#63D8B6" }]}>
              Connected
            </Text>
            <Text style={styles.connectionDescription}>
              {participants.length} participant
              {participants.length !== 1 ? "s" : ""} in channel
            </Text>
          </View>
        </View>
      );
    }

    // Disconnected
    return (
      <View style={styles.connectionCard}>
        <View style={[styles.statusDot, { backgroundColor: "#657181" }]} />
        <View>
          <Text style={styles.connectionTitle}>Disconnected</Text>
          <Text style={styles.connectionDescription}>
            Voice session has ended
          </Text>
        </View>
      </View>
    );
  }

  // ── Render ───────────────────────────────────────────────────────────────
  return (
    <SafeAreaView style={styles.container}>
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {/* Header */}
        <View style={styles.header}>
          <Pressable onPress={handleDisconnect} style={styles.backButton}>
            <Text style={styles.backText}>← Back</Text>
          </Pressable>
          <Text style={styles.headerLabel}>VOICE COMMUNICATION</Text>
        </View>

        {/* Channel info */}
        <View style={styles.channelSection}>
          <View style={styles.channelIcon}>
            <Text style={styles.radioIcon}>◉</Text>
          </View>

          <Text style={styles.channelName}>
            {channelName || "Voice Channel"}
          </Text>

          <Text style={styles.organisationName}>
            {activeOrganisation?.name || "Organisation"}
          </Text>

          <View style={styles.typeBadge}>
            <Text style={styles.typeText}>
              {(channelType || "channel").toUpperCase()} CHANNEL
            </Text>
          </View>
        </View>

        {/* Connection status */}
        {connectionStatusView()}

        {/* Participants */}
        {isConnected && participants.length > 0 && (
          <View style={styles.participantsSection}>
            <Text style={styles.participantsLabel}>
              PARTICIPANTS ({participants.length})
            </Text>
            {participants.map((p, i) => (
              <View key={p.identity + i} style={styles.participantRow}>
                <View
                  style={[
                    styles.speakingDot,
                    p.isSpeaking && styles.speakingDotActive,
                  ]}
                />
                <Text style={styles.participantName}>
                  {i === 0 ? `${p.identity} (You)` : p.identity}
                </Text>
                {p.isSpeaking && (
                  <Text style={styles.speakingLabel}>SPEAKING</Text>
                )}
              </View>
            ))}
          </View>
        )}

        {/* PTT Section */}
        <View style={styles.pttSection}>
          <Text style={styles.sectionLabel}>PUSH TO TALK</Text>

          <Pressable
            style={[
              styles.pttButton,
              isPttPressed && styles.pttButtonPressed,
              (isDeafenedLocal || !isConnected) && styles.pttButtonDisabled,
            ]}
            disabled={isDeafenedLocal || !isConnected}
            onPressIn={handlePttPressIn}
            onPressOut={handlePttPressOut}
          >
            <Text style={styles.pttIcon}>
              {isDeafenedLocal ? "⊘" : isPttPressed ? "📡" : "🎙"}
            </Text>
            <Text style={styles.pttText}>
              {!isConnected
                ? "NOT CONNECTED"
                : isDeafenedLocal
                  ? "TRANSMISSION DISABLED"
                  : isPttPressed
                    ? "TRANSMITTING"
                    : "HOLD TO TALK"}
            </Text>
          </Pressable>

          <Text style={styles.pttHint}>
            {!isConnected
              ? "Connect to a voice room to enable transmission."
              : isDeafenedLocal
                ? "Turn off Deafen to enable the microphone."
                : isPttPressed
                  ? "Release to stop transmitting."
                  : "Press and hold to transmit your voice."}
          </Text>
        </View>

        {/* Controls */}
        <View style={styles.controls}>
          <Pressable
            style={[
              styles.controlButton,
              isDeafenedLocal && styles.controlButtonActive,
            ]}
            onPress={handleDeafen}
          >
            <Text style={styles.controlIcon}>
              {isDeafenedLocal ? "🔇" : "🔊"}
            </Text>
            <Text
              style={[
                styles.controlText,
                isDeafenedLocal && styles.controlTextActive,
              ]}
            >
              {isDeafenedLocal ? "Deafened" : "Deafen"}
            </Text>
            <Text style={styles.controlDescription}>
              {isDeafenedLocal ? "Incoming audio off" : "Incoming audio on"}
            </Text>
          </Pressable>
        </View>

        {/* Disconnect */}
        <Pressable style={styles.disconnectButton} onPress={handleDisconnect}>
          <Text style={styles.disconnectText}>Leave channel</Text>
        </Pressable>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#0B1017",
  },
  scrollContent: {
    padding: 20,
    paddingBottom: 40,
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 35,
  },
  backButton: {
    paddingVertical: 8,
  },
  backText: {
    color: "#22C5A5",
    fontSize: 14,
    fontWeight: "700",
  },
  headerLabel: {
    color: "#8994A3",
    fontSize: 10,
    fontWeight: "800",
    letterSpacing: 1.5,
  },
  channelSection: {
    alignItems: "center",
    marginBottom: 28,
  },
  channelIcon: {
    width: 66,
    height: 66,
    borderRadius: 20,
    backgroundColor: "#19332F",
    justifyContent: "center",
    alignItems: "center",
    marginBottom: 16,
  },
  radioIcon: {
    color: "#22C5A5",
    fontSize: 35,
  },
  channelName: {
    color: "#F4F7FA",
    fontSize: 26,
    fontWeight: "800",
    textAlign: "center",
  },
  organisationName: {
    color: "#8994A3",
    fontSize: 13,
    marginTop: 7,
  },
  typeBadge: {
    backgroundColor: "#192630",
    borderRadius: 20,
    paddingHorizontal: 12,
    paddingVertical: 7,
    marginTop: 13,
  },
  typeText: {
    color: "#63D8B6",
    fontSize: 9,
    fontWeight: "800",
    letterSpacing: 1,
  },

  // Connection status
  connectionCard: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    backgroundColor: "#151E29",
    borderWidth: 1,
    borderColor: "#263342",
    borderRadius: 13,
    padding: 15,
    marginBottom: 20,
  },
  connectedCard: {
    borderColor: "#1A4D3E",
  },
  reconnectingCard: {
    borderColor: "#4D3E1A",
  },
  failedCard: {
    borderColor: "#4D1A1A",
  },
  statusDot: {
    width: 9,
    height: 9,
    borderRadius: 5,
  },
  connectedDot: {
    width: 9,
    height: 9,
    borderRadius: 5,
    backgroundColor: "#22C5A5",
  },
  connectionTitle: {
    color: "#F0A34A",
    fontSize: 13,
    fontWeight: "700",
  },
  connectionDescription: {
    color: "#8994A3",
    fontSize: 11,
    marginTop: 4,
  },
  retryButton: {
    backgroundColor: "#2A1C1C",
    borderRadius: 8,
    borderWidth: 1,
    borderColor: "#FF6B6B",
    paddingHorizontal: 14,
    paddingVertical: 8,
  },
  retryText: {
    color: "#FF6B6B",
    fontSize: 10,
    fontWeight: "800",
    letterSpacing: 1,
  },

  // Participants
  participantsSection: {
    backgroundColor: "#151E29",
    borderWidth: 1,
    borderColor: "#263342",
    borderRadius: 13,
    padding: 15,
    marginBottom: 20,
  },
  participantsLabel: {
    color: "#8994A3",
    fontSize: 10,
    fontWeight: "800",
    letterSpacing: 1.5,
    marginBottom: 12,
  },
  participantRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    paddingVertical: 6,
  },
  speakingDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: "#657181",
  },
  speakingDotActive: {
    backgroundColor: "#22C5A5",
  },
  participantName: {
    color: "#F4F7FA",
    fontSize: 13,
    fontWeight: "600",
    flex: 1,
  },
  speakingLabel: {
    color: "#22C5A5",
    fontSize: 9,
    fontWeight: "800",
    letterSpacing: 1,
  },

  // PTT
  pttSection: {
    alignItems: "center",
  },
  sectionLabel: {
    color: "#8994A3",
    fontSize: 10,
    fontWeight: "800",
    letterSpacing: 2,
    marginBottom: 22,
  },
  pttButton: {
    width: 190,
    height: 190,
    borderRadius: 95,
    backgroundColor: "#193C38",
    borderWidth: 5,
    borderColor: "#22C5A5",
    justifyContent: "center",
    alignItems: "center",
  },
  pttButtonPressed: {
    backgroundColor: "#22C5A5",
    transform: [{ scale: 0.96 }],
  },
  pttButtonDisabled: {
    backgroundColor: "#252D36",
    borderColor: "#59616B",
  },
  pttIcon: {
    fontSize: 42,
    marginBottom: 12,
  },
  pttText: {
    color: "#F4F7FA",
    fontSize: 11,
    fontWeight: "900",
    letterSpacing: 1,
    textAlign: "center",
    paddingHorizontal: 10,
  },
  pttHint: {
    color: "#8994A3",
    fontSize: 11,
    textAlign: "center",
    marginTop: 18,
  },

  // Controls
  controls: {
    alignItems: "center",
    marginTop: 35,
  },
  controlButton: {
    width: 150,
    alignItems: "center",
    backgroundColor: "#151E29",
    borderWidth: 1,
    borderColor: "#263342",
    borderRadius: 13,
    padding: 15,
  },
  controlButtonActive: {
    backgroundColor: "#302027",
    borderColor: "#D66B78",
  },
  controlIcon: {
    fontSize: 25,
    marginBottom: 8,
  },
  controlText: {
    color: "#F4F7FA",
    fontSize: 13,
    fontWeight: "700",
  },
  controlTextActive: {
    color: "#FF9B9B",
  },
  controlDescription: {
    color: "#8994A3",
    fontSize: 10,
    marginTop: 5,
  },

  // Disconnect
  disconnectButton: {
    borderWidth: 1,
    borderColor: "#713B43",
    borderRadius: 11,
    padding: 14,
    alignItems: "center",
    marginTop: 25,
  },
  disconnectText: {
    color: "#FF9B9B",
    fontSize: 13,
    fontWeight: "700",
  },
});
