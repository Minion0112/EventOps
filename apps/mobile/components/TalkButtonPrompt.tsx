import React, { useCallback, useEffect, useState } from "react";
import { Alert, AppState, StyleSheet, Text, TouchableOpacity } from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { colors, radius, spacing } from "@event-ops/config";

import { showError } from "../lib/errors";
import {
  isTalkButtonAllowed,
  openTalkButtonSettings,
} from "../lib/voiceService";

const ASKED_KEY = "eventops_asked_talk_button";

/**
 * Asks to show the floating push-to-talk button, once. After that, a link stays
 * here until it is allowed. Shows nothing on phones that can't have the button.
 */
export function TalkButtonPrompt() {
  const [allowed, setAllowed] = useState<boolean | null>(null);

  const openSettings = useCallback(() => {
    openTalkButtonSettings().catch((err) =>
      showError("Unable to open settings", err),
    );
  }, []);

  useEffect(() => {
    const check = async () => {
      const isAllowed = await isTalkButtonAllowed();
      setAllowed(isAllowed);
      if (isAllowed !== false || (await AsyncStorage.getItem(ASKED_KEY))) return;

      await AsyncStorage.setItem(ASKED_KEY, "yes");
      Alert.alert(
        "Talk while using other apps?",
        "While you're in a channel, a push-to-talk button can float over other apps. On the next page, allow EventOps to display over other apps.",
        [
          { text: "Not now", style: "cancel" },
          { text: "Continue", onPress: openSettings },
        ],
      );
    };
    const run = () => void check().catch(console.warn);

    run();
    const subscription = AppState.addEventListener("change", (state) => {
      if (state === "active") run();
    });
    return () => subscription.remove();
  }, [openSettings]);

  if (allowed !== false) return null;

  return (
    <TouchableOpacity style={styles.button} onPress={openSettings}>
      <Text style={styles.title}>Turn on the floating talk button</Text>
      <Text style={styles.text}>Talk while using other apps.</Text>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  button: {
    marginTop: spacing[4],
    padding: spacing[4],
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.accent.cyan,
  },
  title: { color: colors.accent.cyan, fontWeight: "700" },
  text: { marginTop: spacing[1], color: colors.text.secondary },
});
