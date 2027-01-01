import React, { useEffect, useRef } from "react";
import {
  ActivityIndicator,
  Animated,
  Easing,
  Pressable,
  StyleSheet,
  Text,
  Vibration,
} from "react-native";
import { colors, radius, spacing, typography } from "@event-ops/config";

const HOLD_DURATION = 2000;

interface HoldButtonProps {
  label: string;
  /** What is still missing, shown instead of the label. Blocks the button. */
  blockedLabel: string | null;
  busy: boolean;
  onHold: () => void;
}

/** A button that fills up while held and only acts after two seconds. */
export function HoldButton({
  label,
  blockedLabel,
  busy,
  onHold,
}: HoldButtonProps) {
  const progress = useRef(new Animated.Value(0)).current;
  const disabled = busy || blockedLabel !== null;

  useEffect(() => () => progress.stopAnimation(), [progress]);

  const start = () => {
    Animated.timing(progress, {
      toValue: 1,
      duration: HOLD_DURATION,
      easing: Easing.linear,
      useNativeDriver: false,
    }).start(({ finished }) => {
      if (!finished) return;

      progress.setValue(0);
      Vibration.vibrate(200);
      onHold();
    });
  };

  const cancel = () => {
    progress.stopAnimation();
    progress.setValue(0);
  };

  return (
    <Pressable
      style={[styles.button, disabled && styles.disabled]}
      disabled={disabled}
      onPressIn={start}
      onPressOut={cancel}
      accessibilityHint="Hold for two seconds">
      <Animated.View
        style={[
          styles.fill,
          {
            width: progress.interpolate({
              inputRange: [0, 1],
              outputRange: ["0%", "100%"],
            }),
          },
        ]}
      />
      {busy ? (
        <ActivityIndicator color={colors.text.primary} />
      ) : (
        <Text style={styles.label}>{blockedLabel ?? label}</Text>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: {
    marginTop: spacing[6],
    height: 84,
    alignItems: "center",
    justifyContent: "center",
    overflow: "hidden",
    borderRadius: radius.md,
    borderWidth: 2,
    borderColor: colors.accent.rose,
    backgroundColor: "rgba(244, 63, 94, 0.15)",
  },
  disabled: { opacity: 0.5 },
  fill: {
    position: "absolute",
    left: 0,
    top: 0,
    bottom: 0,
    backgroundColor: colors.accent.rose,
  },
  label: {
    color: colors.text.primary,
    fontSize: typography.fontSize.base,
    fontWeight: "800",
  },
});
