import React, { useEffect, useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { useSegments } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { colors, radius, spacing } from "@event-ops/config";

import { setTransmitting, useVoiceSession } from "../lib/livekit";

/**
 * Push-to-talk along the bottom of every screen while in a channel. The channel's
 * own screen has a bigger button instead.
 */
export function TalkBar() {
  const segments = useSegments() as string[];
  const { connectionState } = useVoiceSession();

  const inChannel =
    connectionState === "connected" || connectionState === "reconnecting";
  if (!inChannel || segments.includes("voice-session")) return null;

  return <HoldToTalk />;
}

function HoldToTalk() {
  const { bottom } = useSafeAreaInsets();
  const { channel, connectionState, isTransmitting, isDeafened, error } =
    useVoiceSession();
  const [isPressed, setIsPressed] = useState(false);
  const canTransmit = connectionState === "connected" && !isDeafened;

  const release = () => {
    setIsPressed(false);
    setTransmitting(false);
  };

  // A disabled or removed button never reports its release.
  useEffect(() => {
    if (!canTransmit) setIsPressed(false);
  }, [canTransmit]);
  useEffect(() => () => setTransmitting(false), []);

  let label = "Hold to talk";
  if (connectionState === "reconnecting") label = "Reconnecting...";
  else if (isDeafened) label = "Deafened";
  else if (isTransmitting) label = "Talking. Release to stop.";
  else if (isPressed) label = "Wait...";
  else if (error) label = "Microphone problem. Hold to try again.";

  return (
    <View style={[styles.bar, { paddingBottom: spacing[2] + bottom }]}>
      <Pressable
        style={[
          styles.button,
          isPressed && styles.opening,
          isTransmitting && styles.live,
          !canTransmit && styles.disabled,
        ]}
        disabled={!canTransmit}
        onPressIn={() => {
          setIsPressed(true);
          setTransmitting(true);
        }}
        onPressOut={release}
        // Keep transmitting if the thumb drifts while holding.
        pressRetentionOffset={80}
        accessibilityRole="button"
        accessibilityLabel={`${label} ${channel?.name ?? ""}`}>
        <Ionicons name="mic" size={22} color="#fff" />
        <Text style={styles.label} numberOfLines={1}>
          {label}
        </Text>
        <Text style={styles.channel} numberOfLines={1}>
          {channel?.name}
        </Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  bar: {
    paddingTop: spacing[2],
    paddingHorizontal: spacing[3],
    backgroundColor: colors.surface.subtle,
  },
  button: {
    minHeight: 56,
    flexDirection: "row",
    alignItems: "center",
    gap: spacing[3],
    paddingHorizontal: spacing[4],
    borderRadius: radius.lg,
    // The same colours as the floating button.
    backgroundColor: "#0E7490",
  },
  opening: { backgroundColor: "#B45309" },
  live: { backgroundColor: "#E11D48" },
  disabled: { backgroundColor: "#475569", opacity: 0.6 },
  label: { flex: 1, color: "#fff", fontSize: 16, fontWeight: "700" },
  channel: { maxWidth: "40%", color: "#fff", opacity: 0.85 },
});
