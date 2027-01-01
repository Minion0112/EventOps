import React, { useCallback, useEffect, useState } from "react";
import {
  ActivityIndicator,
  BackHandler,
  Pressable,
  SafeAreaView,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { router, useFocusEffect, useLocalSearchParams } from "expo-router";
import { useOrganisation } from "../../context/OrganisationContext";
import { supabase } from "../../lib/supabase";
import {
  joinChannel,
  leaveChannel,
  setDeafened,
  setTransmitting,
  useVoiceSession,
} from "../../lib/livekit";
import type { VoiceParticipant } from "../../lib/livekit";
import { TalkButtonPrompt } from "../../components/TalkButtonPrompt";

/**
 * Names for participants whose voice token carries only a user ID.
 * Best effort: profiles may not be readable by other members.
 */
function useProfileNames(
  participants: VoiceParticipant[],
): Record<string, string> {
  const [names, setNames] = useState<Record<string, string>>({});

  const unnamedIds = participants
    .filter((p) => !p.name && /^[0-9a-f-]{36}$/i.test(p.identity))
    .map((p) => p.identity)
    .sort()
    .join(",");

  useEffect(() => {
    if (!unnamedIds) return;

    let cancelled = false;

    supabase
      .from("profiles")
      .select("id, full_name")
      .in("id", unnamedIds.split(","))
      .then(({ data }) => {
        if (cancelled || !data) return;

        const found = data
          .filter((profile) => profile.full_name)
          .map((profile) => [profile.id, profile.full_name]);

        setNames((current) => ({ ...current, ...Object.fromEntries(found) }));
      });

    return () => {
      cancelled = true;
    };
  }, [unnamedIds]);

  return names;
}

// Leaves the screen but stays connected, so the user can keep listening.
function backToChannels() {
  router.navigate("/(tabs)/walkie-talkie");
}

export default function VoiceSessionScreen() {
  const { channelId, channelName, channelType } = useLocalSearchParams<{
    channelId: string;
    channelName: string;
    channelType: string;
  }>();
  const { activeOrganisation } = useOrganisation();
  const organisationId = activeOrganisation?.id;

  const {
    connectionState,
    participants,
    isTransmitting,
    isDeafened,
    error: errorMessage,
  } = useVoiceSession();
  const profileNames = useProfileNames(participants);

  const [isPttPressed, setIsPttPressed] = useState(false);

  const isConnected = connectionState === "connected";
  const isConnecting = connectionState === "connecting";
  const isReconnecting = connectionState === "reconnecting";
  const isFailed = connectionState === "failed";
  const canTransmit = isConnected && !isDeafened;

  const handleConnect = useCallback(() => {
    if (!channelId || !organisationId) return;

    void joinChannel({
      id: channelId,
      name: channelName || "Voice Channel",
      type: channelType || "channel",
      organisationId,
    });
  }, [channelId, channelName, channelType, organisationId]);

  const handlePttRelease = useCallback(() => {
    setIsPttPressed(false);
    setTransmitting(false);
  }, []);

  const handlePttPress = () => {
    setIsPttPressed(true);
    setTransmitting(true);
  };

  // This screen stays mounted while hidden, so join on focus, not on mount.
  useFocusEffect(
    useCallback(() => {
      handleConnect();

      const backPress = BackHandler.addEventListener(
        "hardwareBackPress",
        () => {
          backToChannels();
          return true;
        },
      );

      return () => {
        backPress.remove();
        handlePttRelease();
      };
    }, [handleConnect, handlePttRelease]),
  );

  // A disabled button never reports its release.
  useEffect(() => {
    if (!canTransmit) setIsPttPressed(false);
  }, [canTransmit]);

  const handleLeave = () => {
    void leaveChannel();
    backToChannels();
  };

  const participantLabel = (p: VoiceParticipant) => {
    const name = p.name || profileNames[p.identity];

    if (p.isLocal) return name ? `${name} (You)` : "You";
    return name || `Member ${p.identity.slice(0, 8)}`;
  };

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
        <View style={{ flex: 1 }}>
          <Text style={styles.connectionTitle}>Disconnected</Text>
          <Text style={styles.connectionDescription}>
            You are not in this channel
          </Text>
        </View>
        <Pressable
          style={[styles.retryButton, styles.rejoinButton]}
          onPress={handleConnect}
        >
          <Text style={styles.rejoinText}>JOIN</Text>
        </Pressable>
      </View>
    );
  }

  // ── Render ───────────────────────────────────────────────────────────────
  return (
    <SafeAreaView style={styles.container}>
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
        // Scrolling would steal the touch and cut off a transmission.
        scrollEnabled={!isPttPressed}
      >
        {/* Header */}
        <View style={styles.header}>
          <Pressable onPress={backToChannels} style={styles.backButton}>
            <Text style={styles.backText}>← Channels</Text>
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
            {participants.map((p) => (
              <View key={p.identity} style={styles.participantRow}>
                <View
                  style={[
                    styles.speakingDot,
                    p.isSpeaking && styles.speakingDotActive,
                  ]}
                />
                <Text style={styles.participantName}>
                  {participantLabel(p)}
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
              isTransmitting && styles.pttButtonPressed,
              !canTransmit && styles.pttButtonDisabled,
            ]}
            disabled={!canTransmit}
            onPressIn={handlePttPress}
            onPressOut={handlePttRelease}
            // Keep transmitting if the thumb drifts while holding.
            pressRetentionOffset={80}
          >
            <Text style={styles.pttIcon}>
              {isDeafened ? "⊘" : isTransmitting ? "📡" : "🎙"}
            </Text>
            <Text style={styles.pttText}>
              {!isConnected
                ? "NOT CONNECTED"
                : isDeafened
                  ? "TRANSMISSION DISABLED"
                  : isTransmitting
                    ? "TRANSMITTING"
                    : isPttPressed
                      ? "OPENING MIC..."
                      : "HOLD TO TALK"}
            </Text>
          </Pressable>

          <Text style={styles.pttHint}>
            {!isConnected
              ? "Connect to a voice room to enable transmission."
              : isDeafened
                ? "Turn off Deafen to enable the microphone."
                : isTransmitting
                  ? "Release to stop transmitting."
                  : isPttPressed
                    ? "Wait for TRANSMITTING before you speak."
                    : "Press and hold to transmit your voice."}
          </Text>

          {isConnected && errorMessage && (
            <Text style={styles.micError}>{errorMessage}</Text>
          )}
        </View>

        {isConnected && <TalkButtonPrompt />}

        {/* Controls */}
        <View style={styles.controls}>
          <Pressable
            style={[
              styles.controlButton,
              isDeafened && styles.controlButtonActive,
            ]}
            onPress={() => setDeafened(!isDeafened)}
            disabled={!isConnected}
          >
            <Text style={styles.controlIcon}>
              {isDeafened ? "🔇" : "🔊"}
            </Text>
            <Text
              style={[
                styles.controlText,
                isDeafened && styles.controlTextActive,
              ]}
            >
              {isDeafened ? "Deafened" : "Deafen"}
            </Text>
            <Text style={styles.controlDescription}>
              {isDeafened ? "Incoming audio off" : "Incoming audio on"}
            </Text>
          </Pressable>
        </View>

        {/* Disconnect */}
        <Pressable style={styles.disconnectButton} onPress={handleLeave}>
          <Text style={styles.disconnectText}>Leave channel</Text>
        </Pressable>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  rejoinButton: {
    borderColor: "#22C5A5",
  },
  rejoinText: {
    color: "#22C5A5",
    fontSize: 10,
    fontWeight: "800",
  },
  micError: {
    color: "#FF6B6B",
    fontSize: 12,
    marginTop: 10,
    textAlign: "center",
  },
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
